import React from 'react';
import {
  Clock,
  Trash2,
  CheckCircle2,
  XCircle,
  FolderOpen
} from 'lucide-react';
import { TaskRecord } from '../types';
import { useI18n } from '../contexts/I18nContext';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

interface TaskHistoryScreenProps {
  tasks: TaskRecord[];
  onClear: () => void;
  onReveal: (path: string) => void;
}

export const TaskHistoryScreen: React.FC<TaskHistoryScreenProps> = ({
  tasks,
  onClear,
  onReveal
}) => {
  const { t } = useI18n();

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 animate-fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-primary flex items-center gap-2">
            <Clock className="w-5 h-5 text-accent" />
            <span>{t('history.title')}</span>
          </h1>
          <p className="text-secondary text-xs mt-1">
            {t('history.subtitle')}
          </p>
        </div>

        {tasks.length > 0 && (
          <Button variant="danger" onClick={onClear}>
            <Trash2 className="w-3.5 h-3.5 mr-1.5" />
            <span>{t('history.clear_all')}</span>
          </Button>
        )}
      </div>

      {tasks.length === 0 ? (
        <div className="p-16 text-center rounded-lg bg-surface border border-default space-y-3">
          <Clock className="w-10 h-10 text-muted mx-auto" />
          <h3 className="text-sm font-medium text-primary">{t('history.empty')}</h3>
          <p className="text-xs text-muted">
            Các thao tác chuyển đổi ảnh, PDF, media và mã băm sẽ tự động được ghi lại an toàn tại đây.
          </p>
        </div>
      ) : (
        <div className="bg-surface rounded-lg border border-default divide-y divide-default overflow-hidden">
          {tasks.map((task) => (
            <div key={task.id} className="p-3.5 flex items-center justify-between gap-4 text-xs hover:bg-subtle transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                {task.status === 'succeeded' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : task.status === 'failed' ? (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                ) : (
                  <div className="w-4 h-4 rounded-full border-2 border-accent border-t-transparent animate-spin shrink-0" />
                )}
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-primary">{task.action}</span>
                    {task.status === 'succeeded' ? (
                      <Badge variant="success">Hoàn thành</Badge>
                    ) : task.status === 'failed' ? (
                      <Badge variant="error">Lỗi</Badge>
                    ) : (
                      <Badge variant="outline">Đang chạy</Badge>
                    )}
                  </div>
                  <p className="text-muted text-[11px]">
                    {new Date(task.startTime).toLocaleTimeString()} • Thời gian: {task.durationMs ? `${task.durationMs}ms` : '...'}
                  </p>
                  {task.error && <p className="text-red-400 font-mono text-[11px] truncate">{task.error}</p>}
                </div>
              </div>

              {task.outputFiles && task.outputFiles.length > 0 && (
                <Button
                  variant="secondary"
                  onClick={() => onReveal(task.outputFiles![0])}
                  className="shrink-0"
                >
                  <FolderOpen className="w-3.5 h-3.5 mr-1" />
                  <span>{t('result.reveal_folder')}</span>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
