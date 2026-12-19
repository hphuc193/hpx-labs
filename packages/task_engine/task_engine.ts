import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import { TaskRecord, TaskStatus, AppSettings } from '../shared_models/types';

export class TaskEngine extends EventEmitter {
  private queue: TaskRecord[] = [];
  private runningTasks: Map<string, { record: TaskRecord; process?: ChildProcess }> = new Map();
  private history: TaskRecord[] = [];
  private historyFilePath: string;
  private maxConcurrency: number = 3;
  private pythonPath: string = 'python';

  constructor(appDataDir: string, settings?: Partial<AppSettings>) {
    super();
    this.historyFilePath = path.join(appDataDir, 'task_history.json');
    if (settings?.maxParallelTasks) {
      this.maxConcurrency = settings.maxParallelTasks;
    }
    this.loadHistory();
  }

  public setMaxConcurrency(val: number) {
    this.maxConcurrency = Math.max(1, Math.min(10, val));
    this.processNext();
  }

  public getHistory(): TaskRecord[] {
    return [...this.history];
  }

  public clearHistory(): void {
    this.history = [];
    this.saveHistory();
    this.emit('history:cleared');
  }

  public enqueueTask(
    toolCategory: string,
    toolName: string,
    inputFiles: string[],
    options: Record<string, any>
  ): TaskRecord {
    const task: TaskRecord = {
      id: 'task_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      toolCategory,
      toolName,
      status: 'queued',
      inputFiles,
      outputFiles: [],
      options,
      progress: 0,
      startTime: Date.now()
    };

    this.queue.push(task);
    this.emit('task:enqueued', task);
    this.processNext();
    return task;
  }

  public cancelTask(taskId: string): boolean {
    // Check queue first
    const qIndex = this.queue.findIndex(t => t.id === taskId);
    if (qIndex !== -1) {
      const task = this.queue.splice(qIndex, 1)[0];
      task.status = 'cancelled';
      task.endTime = Date.now();
      task.durationMs = task.endTime - task.startTime;
      this.history.unshift(task);
      this.saveHistory();
      this.emit('task:cancelled', task);
      return true;
    }

    // Check running
    const running = this.runningTasks.get(taskId);
    if (running) {
      if (running.process) {
        try {
          running.process.kill();
        } catch (e) {
          // ignore
        }
      }
      running.record.status = 'cancelled';
      running.record.endTime = Date.now();
      running.record.durationMs = running.record.endTime - running.record.startTime;
      this.runningTasks.delete(taskId);
      this.history.unshift(running.record);
      this.saveHistory();
      this.emit('task:cancelled', running.record);
      this.processNext();
      return true;
    }

    return false;
  }

  private processNext() {
    if (this.runningTasks.size >= this.maxConcurrency || this.queue.length === 0) {
      return;
    }

    const task = this.queue.shift();
    if (!task) return;

    task.status = 'running';
    task.startTime = Date.now();
    this.runningTasks.set(task.id, { record: task });
    this.emit('task:started', task);

    this.executeTask(task)
      .then(result => {
        task.status = 'succeeded';
        task.progress = 100;
        task.endTime = Date.now();
        task.durationMs = task.endTime - task.startTime;
        if (result && result.outputFiles) {
          task.outputFiles = result.outputFiles;
        } else if (result && result.output_path) {
          task.outputFiles = [result.output_path];
        }
        this.runningTasks.delete(task.id);
        this.history.unshift(task);
        if (this.history.length > 500) this.history.pop();
        this.saveHistory();
        this.emit('task:succeeded', task, result);
        this.processNext();
      })
      .catch(err => {
        task.status = 'failed';
        task.endTime = Date.now();
        task.durationMs = task.endTime - task.startTime;
        task.error = err.message || 'Lỗi không xác định';
        task.details = err.stack;
        this.runningTasks.delete(task.id);
        this.history.unshift(task);
        if (this.history.length > 500) this.history.pop();
        this.saveHistory();
        this.emit('task:failed', task, err);
        this.processNext();
      });
  }

  private async executeTask(task: TaskRecord): Promise<any> {
    const action = task.options.action;
    const params = task.options.params || {};

    return new Promise((resolve, reject) => {
      const scriptPath = path.resolve(__dirname, '../../services/python_worker/worker.py');
      const payload = JSON.stringify({
        id: task.id,
        action,
        params
      });

      const proc = spawn(this.pythonPath, [scriptPath, '--stdin'], {
        windowsHide: true
      });
      try {
        proc.stdin.write(payload + '\n', 'utf-8');
        proc.stdin.end();
      } catch {}

      const runningEntry = this.runningTasks.get(task.id);
      if (runningEntry) {
        runningEntry.process = proc;
      }

      let stdoutData = '';
      let stderrData = '';

      proc.stdout.on('data', data => {
        stdoutData += data.toString();
      });

      proc.stderr.on('data', data => {
        stderrData += data.toString();
      });

      proc.on('close', code => {
        if (code !== 0) {
          return reject(new Error(stderrData || `Tiến trình kết thúc với mã lỗi ${code}`));
        }
        try {
          // Parse stdout (may have newlines, get last JSON line)
          const lines = stdoutData.trim().split('\n');
          const lastLine = lines[lines.length - 1];
          const parsed = JSON.parse(lastLine);
          if (parsed.success) {
            resolve(parsed.data);
          } else {
            reject(new Error(parsed.error || 'Thao tác không thành công'));
          }
        } catch (e: any) {
          reject(new Error(`Lỗi phân tích kết quả JSON: ${e.message}. Raw: ${stdoutData}`));
        }
      });

      proc.on('error', err => {
        reject(err);
      });
    });
  }

  private loadHistory() {
    try {
      if (fs.existsSync(this.historyFilePath)) {
        const raw = fs.readFileSync(this.historyFilePath, 'utf-8');
        this.history = JSON.parse(raw);
      }
    } catch (e) {
      this.history = [];
    }
  }

  private saveHistory() {
    try {
      const dir = path.dirname(this.historyFilePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.historyFilePath, JSON.stringify(this.history, null, 2), 'utf-8');
    } catch (e) {
      // ignore
    }
  }
}
