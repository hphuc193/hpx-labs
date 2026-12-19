import React, { createContext, useContext, useState, useEffect } from 'react';

export type ThemeMode = 'dark' | 'light' | 'system';

interface ThemeContextType {
  theme: ThemeMode;
  actualTheme: 'dark' | 'light';
  setTheme: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'dark',
  actualTheme: 'dark',
  setTheme: () => {}
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [systemDark, setSystemDark] = useState<boolean>(true);

  // Detect system preference
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemDark(media.matches);
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  // Load saved theme on mount
  useEffect(() => {
    (async () => {
      try {
        if ((window as any).api?.getSettings) {
          const s = await (window as any).api.getSettings();
          if (s?.theme && ['dark', 'light', 'system'].includes(s.theme)) {
            setThemeState(s.theme as ThemeMode);
          }
        }
      } catch (e) {}
    })();
  }, []);

  const actualTheme: 'dark' | 'light' =
    theme === 'system' ? (systemDark ? 'dark' : 'light') : theme;

  // Apply theme class to document.documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (actualTheme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [actualTheme]);

  const setTheme = async (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    try {
      if ((window as any).api?.saveSettings) {
        await (window as any).api.saveSettings({ theme: newTheme });
      }
    } catch (e) {}
  };

  return (
    <ThemeContext.Provider value={{ theme, actualTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
