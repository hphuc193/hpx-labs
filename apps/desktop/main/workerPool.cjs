/**
 * WorkerPool — quản lý các tiến trình Python worker bền vững.
 *
 * - Mỗi worker xử lý tuần tự một tác vụ tại một thời điểm qua giao thức JSON-lines.
 * - Số worker tối đa = maxParallel (đọc lại mỗi lần cần tạo worker mới).
 * - Tác vụ chờ trong hàng đợi FIFO khi tất cả worker đều bận.
 * - Hủy tác vụ: bỏ khỏi hàng đợi, hoặc kết thúc cả cây tiến trình của worker đang chạy nó.
 * - Worker nhàn rỗi quá idleMs sẽ được tắt để giải phóng RAM (mô hình AI, OpenCV...).
 */
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');

const MAX_STDERR = 16 * 1024;

class WorkerPool extends EventEmitter {
  /**
   * @param {object} opts
   * @param {() => {cmd: string, args: string[], env: object, cwd?: string}} opts.resolveCommand
   * @param {() => number} opts.getMaxParallel
   * @param {number} [opts.idleMs]
   */
  constructor({ resolveCommand, getMaxParallel, idleMs = 180000 }) {
    super();
    this.resolveCommand = resolveCommand;
    this.getMaxParallel = getMaxParallel;
    this.idleMs = idleMs;
    this.workers = new Set();
    this.queue = [];
    this.tasks = new Map(); // id -> task
    this.disposed = false;
  }

  /** Gửi tác vụ vào hàng đợi; trả về Promise kết quả { success, data?, error? }. */
  submit(id, action, params) {
    return new Promise((resolve) => {
      const task = {
        id,
        action,
        params,
        resolve,
        status: 'queued',
        cancelled: false,
        progress: 0,
        message: '',
        worker: null
      };
      this.tasks.set(id, task);
      this.queue.push(task);
      this.emit('queued', task);
      this._pump();
    });
  }

  cancel(id) {
    const task = this.tasks.get(id);
    if (!task) return false;
    task.cancelled = true;
    if (task.status === 'queued') {
      this.queue = this.queue.filter((t) => t !== task);
      this._finish(task, { success: false, cancelled: true, error: 'Tác vụ đã bị hủy.' });
      return true;
    }
    if (task.worker) {
      // Kết thúc cả cây tiến trình (FFmpeg, ONNX...) chứ không chỉ python
      this._killWorker(task.worker);
      return true;
    }
    return false;
  }

  cancelAll() {
    for (const id of Array.from(this.tasks.keys())) this.cancel(id);
  }

  stats() {
    let busy = 0;
    for (const w of this.workers) if (w.task) busy++;
    return { workers: this.workers.size, busy, queued: this.queue.length };
  }

  dispose() {
    this.disposed = true;
    this.cancelAll();
    for (const w of Array.from(this.workers)) this._killWorker(w);
  }

  // ---------------------------------------------------------------------------

  _pump() {
    if (this.disposed) return;
    while (this.queue.length > 0) {
      let worker = null;
      for (const w of this.workers) {
        if (!w.task && !w.dead) {
          worker = w;
          break;
        }
      }
      if (!worker) {
        const max = Math.max(1, Math.min(8, Number(this.getMaxParallel()) || 1));
        if (this.workers.size >= max) return;
        worker = this._spawnWorker();
        if (!worker) return;
      }
      const task = this.queue.shift();
      this._assign(worker, task);
    }
  }

  _spawnWorker() {
    const { cmd, args, env, cwd } = this.resolveCommand();
    let proc;
    try {
      proc = spawn(cmd, args, { windowsHide: true, env, cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    } catch (err) {
      this._failQueue(`Không thể khởi động Python worker: ${err.message}`);
      return null;
    }
    const worker = { proc, task: null, buffer: '', stderr: '', idleTimer: null, dead: false };
    this.workers.add(worker);

    proc.stdout.setEncoding('utf-8');
    proc.stderr.setEncoding('utf-8');
    proc.stdout.on('data', (chunk) => this._onStdout(worker, chunk));
    proc.stderr.on('data', (chunk) => {
      worker.stderr = (worker.stderr + chunk).slice(-MAX_STDERR);
    });
    proc.stdin.on('error', () => {});
    proc.on('error', (err) => {
      worker.spawnError = err;
    });
    proc.on('close', (code) => this._onExit(worker, code));
    return worker;
  }

  _assign(worker, task) {
    clearTimeout(worker.idleTimer);
    worker.task = task;
    worker.stderr = '';
    task.worker = worker;
    task.status = 'running';
    task.startedAt = Date.now();
    this.emit('started', task);
    try {
      worker.proc.stdin.write(JSON.stringify({ id: task.id, action: task.action, params: task.params }) + '\n', 'utf-8');
    } catch (err) {
      this._killWorker(worker);
    }
  }

  _onStdout(worker, chunk) {
    worker.buffer += chunk;
    let idx;
    while ((idx = worker.buffer.indexOf('\n')) >= 0) {
      const line = worker.buffer.slice(0, idx).trim();
      worker.buffer = worker.buffer.slice(idx + 1);
      if (!line) continue;
      if (line.startsWith('PROGRESS:')) {
        const task = worker.task;
        if (!task) continue;
        try {
          const prog = JSON.parse(line.slice(9));
          task.progress = Number(prog.progress) || 0;
          task.message = String(prog.message || '');
          this.emit('progress', task);
        } catch (e) {}
        continue;
      }
      let msg;
      try {
        msg = JSON.parse(line);
      } catch (e) {
        continue; // dòng rác từ thư viện bên thứ ba
      }
      if (msg.type === 'ready') continue;
      if (msg.type === 'result' && worker.task && (msg.id === worker.task.id || msg.id === 'unknown')) {
        const task = worker.task;
        worker.task = null;
        this._finish(task, msg);
        this._scheduleIdle(worker);
        this._pump();
      }
    }
  }

  _onExit(worker, code) {
    worker.dead = true;
    clearTimeout(worker.idleTimer);
    this.workers.delete(worker);
    const task = worker.task;
    worker.task = null;
    if (task) {
      if (task.cancelled) {
        this._finish(task, { success: false, cancelled: true, error: 'Tác vụ đã bị hủy.' });
      } else {
        const reason = worker.spawnError
          ? `Không thể khởi động Python worker (${worker.spawnError.message}). Hãy kiểm tra Python đã được cài đặt và có trong PATH.`
          : `Worker dừng bất thường (mã ${code}).`;
        const tail = worker.stderr.trim().split('\n').slice(-6).join('\n');
        this._finish(task, { success: false, error: tail ? `${reason}\n${tail}` : reason });
      }
    } else if (worker.spawnError && this.queue.length > 0 && this.workers.size === 0) {
      this._failQueue(`Không thể khởi động Python worker (${worker.spawnError.message}).`);
      return;
    }
    this._pump();
  }

  _scheduleIdle(worker) {
    clearTimeout(worker.idleTimer);
    worker.idleTimer = setTimeout(() => {
      if (!worker.task) {
        try {
          worker.proc.stdin.end();
        } catch (e) {}
        setTimeout(() => {
          if (!worker.dead) this._killWorker(worker);
        }, 3000);
      }
    }, this.idleMs);
  }

  _killWorker(worker) {
    if (worker.dead) return;
    const pid = worker.proc.pid;
    if (process.platform === 'win32' && pid) {
      execFile('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }, () => {});
    } else {
      try {
        worker.proc.kill('SIGKILL');
      } catch (e) {}
    }
  }

  _failQueue(error) {
    const pending = this.queue.splice(0);
    for (const t of pending) this._finish(t, { success: false, error });
  }

  _finish(task, result) {
    if (task.status === 'done') return;
    task.status = 'done';
    task.worker = null;
    task.endedAt = Date.now();
    this.tasks.delete(task.id);
    const res = {
      success: !!result.success,
      data: result.data,
      error: result.error,
      details: result.details,
      cancelled: !!result.cancelled || (task.cancelled && !result.success),
      id: task.id
    };
    this.emit('finished', task, res);
    task.resolve(res);
  }
}

module.exports = { WorkerPool };
