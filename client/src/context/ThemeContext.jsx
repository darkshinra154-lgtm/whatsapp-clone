import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { userApi } from '../services/api';

const ThemeContext = createContext(null);
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export function ThemeProvider({ children }) {
  const { user, setUser } = useAuth();
  const [theme, setThemeState] = useState(() => localStorage.getItem('chatly-theme') || 'system');
  const [systemDark, setSystemDark] = useState(() => media?.matches ?? false);

  // When logged in, the theme saved on the server wins (same theme on every device)
  useEffect(() => {
    const t = user?.preferences?.theme;
    if (t) {
      setThemeState(t);
      localStorage.setItem('chatly-theme', t);
    }
  }, [user?.preferences?.theme]);

  useEffect(() => {
    if (!media) return;
    const fn = (e) => setSystemDark(e.matches);
    media.addEventListener('change', fn);
    return () => media.removeEventListener('change', fn);
  }, []);

  const dark = theme === 'dark' || (theme === 'system' && systemDark);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#202c33' : '#075E54');
  }, [dark]);

  const savePreference = useCallback(
    async (patch) => {
      if (!user) return;
      setUser((u) => ({ ...u, preferences: { ...u.preferences, ...patch } }));
      try {
        const r = await userApi.preferences(patch);
        setUser(r.user);
      } catch {
        /* keep local value */
      }
    },
    [user, setUser]
  );

  const setTheme = useCallback(
    (t) => {
      setThemeState(t);
      localStorage.setItem('chatly-theme', t);
      savePreference({ theme: t });
    },
    [savePreference]
  );

  const value = useMemo(
    () => ({
      theme,
      dark,
      setTheme,
      toggle: () => setTheme(dark ? 'light' : 'dark'),
      wallpaper: user?.preferences?.wallpaper || 'default',
      fontSize: user?.preferences?.fontSize || 'medium',
      enterToSend: user?.preferences?.enterToSend !== false,
      savePreference,
    }),
    [theme, dark, setTheme, user?.preferences, savePreference]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);
