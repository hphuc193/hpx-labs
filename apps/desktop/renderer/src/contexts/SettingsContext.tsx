import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { NotchSettings } from '../notch/config';

export interface GlobalSettings {
  theme: 'dark' | 'light' | 'system';
  language: 'vi' | 'en';
  defaultOutputDir: string;
  maxParallelTasks: number;
  overwriteAction: 'rename' | 'ask' | 'overwrite';
  autoOpenFolder: boolean;
  notifyOnComplete: boolean;
  autoUpdate: boolean;
  favorites: string[];
  recentTools: string[];
  zoomToCursor: boolean;
  snapToGrid: boolean;
  notch?: Partial<NotchSettings>;
}

interface SettingsContextType {
  settings: GlobalSettings;
  updateSettings: (newSettings: Partial<GlobalSettings>) => Promise<void>;
  toggleFavorite: (toolId: string) => void;
  reload: () => Promise<void>;
  loaded: boolean;
}

export const defaultSettings: GlobalSettings = {
  theme: 'system',
  language: 'vi',
  defaultOutputDir: '',
  maxParallelTasks: 2,
  overwriteAction: 'rename',
  autoOpenFolder: true,
  notifyOnComplete: true,
  autoUpdate: true,
  favorites: ['img_compress', 'pdf_merge', 'media_convert', 'audio_stt'],
  recentTools: [],
  zoomToCursor: true,
  snapToGrid: true
};

const SettingsContext = createContext<SettingsContextType>({
  settings: defaultSettings,
  updateSettings: async () => {},
  toggleFavorite: () => {},
  reload: async () => {},
  loaded: false
});

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<GlobalSettings>(defaultSettings);
  const [loaded, setLoaded] = useState<boolean>(false);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const reload = useCallback(async () => {
    try {
      const api = (window as any).api;
      const [s, paths] = await Promise.all([
        api?.getSettings ? api.getSettings() : Promise.resolve(null),
        api?.getAppPaths ? api.getAppPaths() : Promise.resolve(null)
      ]);
      const fallbackDir = paths?.downloads || paths?.defaultOutputDir || '';
      const merged: GlobalSettings = { ...defaultSettings, ...(s || {}) };
      merged.defaultOutputDir = merged.defaultOutputDir || fallbackDir;
      if (!Array.isArray(merged.favorites)) merged.favorites = defaultSettings.favorites;
      if (!Array.isArray(merged.recentTools)) merged.recentTools = [];
      setSettings(merged);
    } catch (e) {
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    reload();
    // Changed from the tray or the notch window
    return (window as any).api?.onSettings?.((s: any) => setSettings((prev) => ({ ...prev, ...s, notch: s.notch })));
  }, [reload]);

  const updateSettings = useCallback(async (partial: Partial<GlobalSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
    try {
      if ((window as any).api?.saveSettings) {
        await (window as any).api.saveSettings(partial);
      }
    } catch (e) {}
  }, []);

  const toggleFavorite = useCallback(
    (toolId: string) => {
      const favs = settingsRef.current.favorites || [];
      const next = favs.includes(toolId) ? favs.filter((f) => f !== toolId) : [...favs, toolId];
      updateSettings({ favorites: next });
    },
    [updateSettings]
  );

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, toggleFavorite, reload, loaded }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
