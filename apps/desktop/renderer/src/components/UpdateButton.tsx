import React, { useEffect, useRef, useState } from 'react';
import { Download, RotateCw } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useToast } from '../contexts/ToastContext';
import { api, UpdateState } from '../lib/api';

export function useUpdate(): UpdateState | null {
  const [state, setState] = useState<UpdateState | null>(null);
  useEffect(() => {
    api?.getUpdate?.().then(setState).catch(() => {});
    return api?.onUpdate?.(setState);
  }, []);
  return state;
}

/** Title-bar button: hidden until a new version exists, then "Restart to Update". */
export const UpdateButton: React.FC = () => {
  const { language } = useI18n();
  const { toast } = useToast();
  const vi = language === 'vi';
  const u = useUpdate();
  const [restarting, setRestarting] = useState(false);
  const greeted = useRef(false);

  // First start after an update: confirm that it worked
  useEffect(() => {
    if (!u?.currentVersion || greeted.current) return;
    greeted.current = true;
    const last = localStorage.getItem('hpx_last_version');
    localStorage.setItem('hpx_last_version', u.currentVersion);
    if (last && last !== u.currentVersion) toast({ kind: 'success', title: vi ? `Đã cập nhật lên phiên bản ${u.currentVersion}` : `Updated to version ${u.currentVersion}` });
  }, [u?.currentVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!u) return null;
  if (u.status === 'ready')
    return (
      <button
        disabled={restarting}
        onClick={async () => {
          setRestarting(true);
          if (!(await api?.restartToUpdate())) setRestarting(false);
        }}
        title={vi ? `Phiên bản ${u.version} đã tải xong` : `Version ${u.version} is ready`}
        className="btn-update animate-pop-in"
      >
        <RotateCw className={`w-3.5 h-3.5 ${restarting ? 'animate-spin' : ''}`} />
        {restarting ? (vi ? 'Đang khởi động lại...' : 'Restarting...') : vi ? 'Khởi động lại để cập nhật' : 'Restart to Update'}
      </button>
    );
  if (u.status === 'downloading')
    return (
      <span role="status" title={vi ? `Đang tải phiên bản ${u.version}` : `Downloading version ${u.version}`} className="h-7 px-2.5 rounded-md border border-default text-[11px] text-secondary flex items-center gap-2">
        <span className="w-12 h-1 rounded-full bg-surface-active overflow-hidden">
          <span className="block h-full bg-[var(--success)] transition-[width]" style={{ width: `${u.percent || 0}%` }} />
        </span>
        <span className="tabular-nums">{u.percent || 0}%</span>
      </span>
    );
  if (u.status === 'available')
    return (
      <button onClick={() => api?.downloadUpdate()} className="btn-update">
        <Download className="w-3.5 h-3.5" />
        {vi ? `Tải bản ${u.version}` : `Get ${u.version}`}
      </button>
    );
  return null;
};

/** Settings block with the current state and a manual check. */
export const UpdatePanel: React.FC = () => {
  const { language } = useI18n();
  const vi = language === 'vi';
  const u = useUpdate();
  if (!u) return null;
  const text: Record<UpdateState['status'], string> = {
    disabled: vi ? 'Bản chạy từ mã nguồn không tự cập nhật.' : 'Development builds do not update themselves.',
    idle: vi ? 'Chưa kiểm tra trong phiên này.' : 'Not checked in this session yet.',
    checking: vi ? 'Đang kiểm tra...' : 'Checking...',
    latest: vi ? 'Bạn đang dùng phiên bản mới nhất.' : 'You are on the latest version.',
    available: vi ? `Có phiên bản ${u.version}.` : `Version ${u.version} is available.`,
    downloading: vi ? `Đang tải phiên bản ${u.version}: ${u.percent || 0}%` : `Downloading version ${u.version}: ${u.percent || 0}%`,
    ready: vi ? `Phiên bản ${u.version} đã sẵn sàng cài.` : `Version ${u.version} is ready to install.`,
    error: vi ? 'Không kiểm tra được. Hãy xem lại kết nối mạng.' : 'Could not check. Please verify your connection.'
  };
  return (
    <div className="p-3 bg-subtle rounded-lg border border-default space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-primary">
            {vi ? 'Đang dùng' : 'Installed'} {u.currentVersion}
          </p>
          <p className="text-[11px] text-muted">{text[u.status]}</p>
          {u.status === 'error' && u.error && <p className="text-[11px] text-muted break-all selectable">{u.error}</p>}
          {u.portable && u.status !== 'disabled' && <p className="text-[11px] text-muted">{vi ? 'Bản portable: cần tải tệp ZIP mới, không tự thay thế được.' : 'Portable copy: download the new ZIP, it cannot replace itself.'}</p>}
        </div>
        {['idle', 'latest', 'error'].includes(u.status) ? (
          <button onClick={() => api?.checkUpdate()} className="btn-secondary h-8 px-3.5 rounded-lg text-xs shrink-0 cursor-pointer">
            {vi ? 'Kiểm tra cập nhật' : 'Check for updates'}
          </button>
        ) : (
          <UpdateButton />
        )}
      </div>
      {u.notes && ['available', 'downloading', 'ready'].includes(u.status) && <pre className="text-[11px] text-secondary whitespace-pre-wrap max-h-32 overflow-y-auto selectable font-sans">{u.notes}</pre>}
    </div>
  );
};
