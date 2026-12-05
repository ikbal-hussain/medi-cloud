import { useCallback, useSyncExternalStore } from 'react';

// Light, dark, or follow the device. The choice is kept in localStorage; "system" follows prefers-color-scheme live.
export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'medi-theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set<() => void>();

const readChoice = (): ThemeChoice => {
  const saved = localStorage.getItem(KEY);
  return saved === 'light' || saved === 'dark' ? saved : 'system';
};

const isDark = (choice: ThemeChoice) => choice === 'dark' || (choice === 'system' && media().matches);

/** Puts the `dark` class on <html> to match the saved choice. Called once before the first render, too. */
export function applyTheme() {
  document.documentElement.classList.toggle('dark', isDark(readChoice()));
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  const onSystemChange = () => {
    applyTheme();
    listener();
  };
  media().addEventListener('change', onSystemChange);
  return () => {
    listeners.delete(listener);
    media().removeEventListener('change', onSystemChange);
  };
};

export function useTheme() {
  const choice = useSyncExternalStore(subscribe, readChoice);
  const setChoice = useCallback((next: ThemeChoice) => {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
    applyTheme();
    listeners.forEach((listener) => listener());
  }, []);
  return { choice, dark: isDark(choice), setChoice };
}
