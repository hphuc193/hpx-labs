import React, { createContext, useContext, useState, useEffect } from 'react';

export interface GlobalSettings {
  theme: 'dark' | 'light' | 'system';
  language: 'vi' | 'en';
  defaultOutputDir: string;
  maxParallelTasks: number;
  overwriteAction: 'rename' | 'ask' | 'overwrite';
  autoOpenFolder: boolean;
}

interface SettingsContextType {
  settings: GlobalSettings;
  updateSettings: (newSettings: Partial<GlobalSettings>) => Promise<void>;
  loaded: boolean;
}

const defaultSettings: GlobalSettings = {
  theme: 'dark',
  language: 'vi',
  defaultOutputDir: '',
  maxParallelTasks: 3,
  overwriteAction: 'rename',
  autoOpenFolder: true
};

const SettingsContext = createContext<SettingsContextType>({
  settings: defaultSettings,
  updateSettings: async () => {},
  loaded: false
});

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<GlobalSettings>(defaultSettings);
  const [loaded, setLoaded] = useState<boolean>(false);

  useEffect(() => {
    (async () => {
      try {
        const api = (window as any).api;
        const [s, paths] = await Promise.all([
          api?.getSettings ? api.getSettings() : Promise.resolve(null),
          api?.getAppPaths ? api.getAppPaths() : Promise.resolve(null)
        ]);
        const fallbackDir = paths?.downloads || paths?.defaultOutputDir || '';
        setSettings({
          theme: s?.theme || 'dark',
          language: s?.language || 'vi',
          defaultOutputDir: s?.defaultOutputDir || fallbackDir,
          maxParallelTasks: s?.maxParallelTasks || 3,
          overwriteAction: s?.overwriteAction || 'rename',
          autoOpenFolder: s?.autoOpenFolder !== undefined ? s.autoOpenFolder : true
        });
      } catch (e) {
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const updateSettings = async (partial: Partial<GlobalSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    try {
      if ((window as any).api?.saveSettings) {
        await (window as any).api.saveSettings(updated);
      }
    } catch (e) {}
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, loaded }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
