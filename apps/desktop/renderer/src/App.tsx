import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { CommandPalette } from './components/CommandPalette';
import { ShortcutsModal } from './components/ShortcutsModal';
import { HomeScreen } from './screens/HomeScreen';
import { AllToolsScreen } from './screens/AllToolsScreen';
import { TaskHistoryScreen } from './screens/TaskHistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { NavItem, TaskRecord } from './types';
import { ThemeProvider } from './contexts/ThemeContext';
import { I18nProvider } from './contexts/I18nContext';
import { SettingsProvider } from './contexts/SettingsContext';

const ImageEditorStudio = lazy(() =>
  import('./screens/ImageEditorStudio').then((m) => ({ default: m.ImageEditorStudio }))
);
const ImageToolsScreen = lazy(() =>
  import('./screens/ImageToolsScreen').then((m) => ({ default: m.ImageToolsScreen }))
);
const PdfToolsScreen = lazy(() =>
  import('./screens/PdfToolsScreen').then((m) => ({ default: m.PdfToolsScreen }))
);
const MediaToolsScreen = lazy(() =>
  import('./screens/MediaToolsScreen').then((m) => ({ default: m.MediaToolsScreen }))
);
const AudioToolsScreen = lazy(() =>
  import('./screens/AudioToolsScreen').then((m) => ({ default: m.AudioToolsScreen }))
);
const FileUtilitiesScreen = lazy(() =>
  import('./screens/FileUtilitiesScreen').then((m) => ({ default: m.FileUtilitiesScreen }))
);
const DeveloperToolsScreen = lazy(() =>
  import('./screens/DeveloperToolsScreen').then((m) => ({ default: m.DeveloperToolsScreen }))
);
const BatchProcessingScreen = lazy(() =>
  import('./screens/BatchProcessingScreen').then((m) => ({ default: m.BatchProcessingScreen }))
);
const WorkflowsScreen = lazy(() =>
  import('./screens/WorkflowsScreen').then((m) => ({ default: m.WorkflowsScreen }))
);

const AppContent: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<NavItem>('home');
  const [isCommandOpen, setIsCommandOpen] = useState<boolean>(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [tasks, setTasks] = useState<TaskRecord[]>([]);

  // Refresh tasks from main process
  const refreshTasks = async () => {
    try {
      if ((window as any).api?.getHistory) {
        const hist = await (window as any).api.getHistory();
        if (Array.isArray(hist)) setTasks(hist);
      }
    } catch (e) {}
  };

  useEffect(() => {
    refreshTasks();
    const interval = setInterval(refreshTasks, 3000);
    return () => clearInterval(interval);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandOpen((prev) => !prev);
      } else if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        setCurrentScreen('settings');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setCurrentScreen('history');
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '?' || e.key === '/')) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsCommandOpen(false);
        setIsShortcutsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const handleReveal = async (path: string) => {
    try {
      if ((window as any).api?.revealFile) {
        await (window as any).api.revealFile(path);
      }
    } catch (e) {}
  };

  const handleClearHistory = async () => {
    try {
      if ((window as any).api?.clearHistory) {
        await (window as any).api.clearHistory();
        setTasks([]);
      }
    } catch (e) {}
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas font-sans text-primary">
      {/* Navigation Sidebar */}
      <Sidebar
        currentScreen={currentScreen}
        onNavigate={(screen) => setCurrentScreen(screen)}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-canvas">
        {/* Top Header Bar with Breadcrumbs & Instant Switchers */}
        <Header
          currentScreen={currentScreen}
          onOpenCommand={() => setIsCommandOpen(true)}
          onNavigate={(screen) => setCurrentScreen(screen)}
          tasks={tasks}
        />

        {/* Scrollable Screen Content */}
        <main className={`flex-1 ${currentScreen === 'image_studio' ? 'overflow-hidden p-0' : 'overflow-y-auto p-6 md:p-8'} bg-canvas`}>
          <Suspense
            fallback={
              <div className="h-full min-h-[240px] flex items-center justify-center text-xs text-muted">
                Đang tải không gian làm việc...
              </div>
            }
          >
            {currentScreen === 'home' && (
              <HomeScreen
                onNavigate={setCurrentScreen}
                recentTasks={tasks}
                onReveal={handleReveal}
              />
            )}
            {currentScreen === 'all' && (
              <AllToolsScreen onNavigate={setCurrentScreen} />
            )}
            {currentScreen === 'image_studio' && <ImageEditorStudio />}
            {currentScreen === 'image' && <ImageToolsScreen />}
            {currentScreen === 'pdf' && <PdfToolsScreen />}
            {currentScreen === 'media' && <MediaToolsScreen />}
            {currentScreen === 'audio' && <AudioToolsScreen />}
            {currentScreen === 'file' && <FileUtilitiesScreen />}
            {currentScreen === 'dev' && <DeveloperToolsScreen />}
            {currentScreen === 'batch' && <BatchProcessingScreen />}
            {currentScreen === 'workflow' && <WorkflowsScreen />}
            {currentScreen === 'history' && (
              <TaskHistoryScreen
                tasks={tasks}
                onClear={handleClearHistory}
                onReveal={handleReveal}
              />
            )}
            {currentScreen === 'settings' && <SettingsScreen />}
          </Suspense>
        </main>
      </div>

      {/* Global Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandOpen}
        onClose={() => setIsCommandOpen(false)}
        onNavigate={setCurrentScreen}
      />

      {/* Global Keyboard Shortcuts Modal */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <SettingsProvider>
          <AppContent />
        </SettingsProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
