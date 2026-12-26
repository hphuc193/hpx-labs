import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Sidebar, NAV_ORDER } from './components/Sidebar';
import { Header } from './components/Header';
import { CommandPalette } from './components/CommandPalette';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeScreen } from './screens/HomeScreen';
import { AllToolsScreen } from './screens/AllToolsScreen';
import { TaskHistoryScreen } from './screens/TaskHistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { ThemeProvider } from './contexts/ThemeContext';
import { I18nProvider, useI18n } from './contexts/I18nContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { AppStateProvider, useAppState } from './contexts/AppStateContext';
import { api, pathsFromDrop } from './lib/api';

const ImageEditorStudio = lazy(() => import('./screens/ImageEditorStudio').then((m) => ({ default: m.ImageEditorStudio })));
const OfficeToolsScreen = lazy(() => import('./screens/OfficeToolsScreen').then((m) => ({ default: m.OfficeToolsScreen })));
const ImageToolsScreen = lazy(() => import('./screens/ImageToolsScreen').then((m) => ({ default: m.ImageToolsScreen })));
const PdfToolsScreen = lazy(() => import('./screens/PdfToolsScreen').then((m) => ({ default: m.PdfToolsScreen })));
const MediaToolsScreen = lazy(() => import('./screens/MediaToolsScreen').then((m) => ({ default: m.MediaToolsScreen })));
const AudioToolsScreen = lazy(() => import('./screens/AudioToolsScreen').then((m) => ({ default: m.AudioToolsScreen })));
const FileUtilitiesScreen = lazy(() => import('./screens/FileUtilitiesScreen').then((m) => ({ default: m.FileUtilitiesScreen })));
const DeveloperToolsScreen = lazy(() => import('./screens/DeveloperToolsScreen').then((m) => ({ default: m.DeveloperToolsScreen })));
const BatchProcessingScreen = lazy(() => import('./screens/BatchProcessingScreen').then((m) => ({ default: m.BatchProcessingScreen })));
const NotchScreen = lazy(() => import('./screens/NotchScreen').then((m) => ({ default: m.NotchScreen })));
const WorkflowsScreen = lazy(() => import('./screens/WorkflowsScreen').then((m) => ({ default: m.WorkflowsScreen })));

const ScreenFallback: React.FC = () => (
  <div className="max-w-5xl mx-auto space-y-4 pt-2" aria-busy="true">
    <div className="h-7 w-64 rounded-lg skeleton" />
    <div className="h-4 w-96 rounded skeleton" />
    <div className="h-36 rounded-xl skeleton" />
    <div className="grid grid-cols-3 gap-3">
      <div className="h-24 rounded-xl skeleton" />
      <div className="h-24 rounded-xl skeleton" />
      <div className="h-24 rounded-xl skeleton" />
    </div>
  </div>
);

const AppContent: React.FC = () => {
  const { screen, navigate, activeTasks } = useAppState();
  const { t } = useI18n();
  const { toast } = useToast();
  const [isCommandOpen, setIsCommandOpen] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [windowDrag, setWindowDrag] = useState(false);

  const screenRef = useRef(screen);
  screenRef.current = screen;

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      } else if (mod && e.key === ',') {
        e.preventDefault();
        navigate('settings');
      } else if (mod && e.key.toLowerCase() === 'h' && !e.shiftKey) {
        e.preventDefault();
        navigate('history');
      } else if (mod && (e.key === '?' || e.key === '/')) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      } else if (mod && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)) {
        const target = NAV_ORDER[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          navigate(target);
        }
      } else if (e.key === 'Escape') {
        setIsShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [navigate]);

  // Files opened via "Open with" / second instance / launch arguments
  useEffect(() => {
    const route = (files: string[]) => {
      if (files && files.length) navigate('home', { files });
    };
    api?.getPendingFiles?.().then(route).catch(() => {});
    const off = api?.onOpenFiles?.(route);
    return () => off?.();
  }, [navigate]);

  // Screens opened from the tray or the notch
  useEffect(() => {
    const go = (s: string) => (NAV_ORDER as string[]).includes(s) && navigate(s as any);
    api?.getPendingScreen?.().then(go).catch(() => {});
    const off = api?.onNavigate?.(go);
    return () => off?.();
  }, [navigate]);

  // Prevent the window from navigating to a file dropped outside a drop zone;
  // instead route it to Smart Drop on the home screen.
  useEffect(() => {
    let depth = 0;
    const isFileDrag = (e: DragEvent) => Array.from(e.dataTransfer?.types || []).includes('Files');
    const onOver = (e: DragEvent) => {
      if (isFileDrag(e)) e.preventDefault();
    };
    const onEnter = (e: DragEvent) => {
      if (!isFileDrag(e)) return;
      depth++;
      setWindowDrag(true);
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setWindowDrag(false);
    };
    const onDrop = (e: DragEvent) => {
      depth = 0;
      setWindowDrag(false);
      if (!isFileDrag(e)) return;
      // A drop zone already handled it (React handlers call preventDefault before bubbling here)
      if (e.defaultPrevented) return;
      e.preventDefault();
      const files = pathsFromDrop(e);
      const toStudio = screenRef.current === 'image_studio' && /\.(png|jpe?g|webp|bmp|gif)$/i.test(files[0] || '');
      if (files.length) navigate(toStudio ? 'image_studio' : 'home', { files });
    };
    window.addEventListener('dragover', onOver);
    window.addEventListener('dragenter', onEnter);
    window.addEventListener('dragleave', onLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragover', onOver);
      window.removeEventListener('dragenter', onEnter);
      window.removeEventListener('dragleave', onLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [navigate]);

  // Unhandled promise rejections → toast instead of silent failure
  useEffect(() => {
    const onRejection = (e: PromiseRejectionEvent) => {
      const msg = e.reason?.message || String(e.reason || '');
      if (msg) toast({ kind: 'error', title: t('toast.unexpected_error'), message: msg });
    };
    window.addEventListener('unhandledrejection', onRejection);
    return () => window.removeEventListener('unhandledrejection', onRejection);
  }, [toast, t]);

  const visibleActive = activeTasks.filter((a) => !a.silent).length;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas font-sans text-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[80] btn-primary px-3 py-1.5 rounded-md text-xs"
      >
        {t('a11y.skip_to_content')}
      </a>

      <Sidebar
        currentScreen={screen}
        onNavigate={(s) => navigate(s)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        activeTaskCount={visibleActive}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-canvas">
        <Header currentScreen={screen} onOpenCommand={() => setIsCommandOpen(true)} onNavigate={(s) => navigate(s)} />

        <main
          id="main-content"
          className={`flex-1 ${screen === 'image_studio' ? 'overflow-hidden p-0' : 'overflow-y-auto p-6 md:p-8'} bg-canvas`}
        >
          <ErrorBoundary resetKey={screen}>
            <Suspense fallback={<ScreenFallback />}>
              <div key={screen} className={screen === 'image_studio' ? 'h-full' : 'animate-fade-in'}>
                {screen === 'home' && <HomeScreen />}
                {screen === 'all' && <AllToolsScreen />}
                {screen === 'image_studio' && <ImageEditorStudio />}
                {screen === 'office' && <OfficeToolsScreen />}
                {screen === 'image' && <ImageToolsScreen />}
                {screen === 'pdf' && <PdfToolsScreen />}
                {screen === 'media' && <MediaToolsScreen />}
                {screen === 'audio' && <AudioToolsScreen />}
                {screen === 'file' && <FileUtilitiesScreen />}
                {screen === 'dev' && <DeveloperToolsScreen />}
                {screen === 'batch' && <BatchProcessingScreen />}
                {screen === 'workflow' && <WorkflowsScreen />}
                {screen === 'notch' && <NotchScreen />}
                {screen === 'history' && <TaskHistoryScreen />}
                {screen === 'settings' && <SettingsScreen />}
              </div>
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {windowDrag && screen !== 'image_studio' && (
        <div className="fixed inset-0 z-40 pointer-events-none flex items-end justify-center pb-10">
          <div className="px-4 py-2 rounded-full bg-surface border border-default shadow-2xl text-xs text-primary animate-slide-up">
            {t('dropzone.global_hint')}
          </div>
        </div>
      )}

      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />
      <ShortcutsModal isOpen={isShortcutsOpen} onClose={() => setIsShortcutsOpen(false)} />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <SettingsProvider>
          <ToastProvider>
            <AppStateProvider>
              <AppContent />
            </AppStateProvider>
          </ToastProvider>
        </SettingsProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
