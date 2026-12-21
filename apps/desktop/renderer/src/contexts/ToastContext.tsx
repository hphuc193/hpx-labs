import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  message?: string;
  actions?: ToastAction[];
  duration: number;
}

interface ToastContextType {
  toast: (t: Omit<Toast, 'id' | 'duration'> & { duration?: number }) => number;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextType>({ toast: () => 0, dismiss: () => {} });

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  warning: AlertTriangle,
  info: Info
};

const TONES: Record<ToastKind, string> = {
  success: 'text-[var(--success)]',
  error: 'text-[var(--danger)]',
  warning: 'text-[var(--warning)]',
  info: 'text-secondary'
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const tm = timers.current.get(id);
    if (tm) clearTimeout(tm);
    timers.current.delete(id);
  }, []);

  const toast = useCallback<ToastContextType['toast']>(
    (t) => {
      const id = ++counter.current;
      const duration = t.duration ?? (t.kind === 'error' ? 8000 : 4500);
      setToasts((prev) => [...prev.slice(-4), { ...t, id, duration }]);
      if (duration > 0) timers.current.set(id, setTimeout(() => dismiss(id), duration));
      return id;
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 w-[360px] max-w-[calc(100vw-2rem)] pointer-events-none"
        role="region"
        aria-live="polite"
        aria-label="Notifications"
      >
        {toasts.map((t) => {
          const Icon = ICONS[t.kind];
          return (
            <div
              key={t.id}
              role={t.kind === 'error' ? 'alert' : 'status'}
              className="pointer-events-auto bg-surface border border-default rounded-xl shadow-2xl p-3 pr-2 flex gap-2.5 animate-slide-up"
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${TONES[t.kind]}`} />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-primary">{t.title}</p>
                {t.message && <p className="text-[11px] text-muted mt-0.5 break-words line-clamp-3">{t.message}</p>}
                {t.actions && t.actions.length > 0 && (
                  <div className="flex gap-1.5 mt-2">
                    {t.actions.map((a) => (
                      <button
                        key={a.label}
                        onClick={() => {
                          a.onClick();
                          dismiss(t.id);
                        }}
                        className="px-2 py-1 rounded-md text-[11px] font-medium btn-secondary cursor-pointer"
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                aria-label="Close"
                className="p-1 h-fit rounded text-muted hover:text-primary hover:bg-surface-hover cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
