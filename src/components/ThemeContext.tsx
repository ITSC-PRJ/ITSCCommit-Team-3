"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { flushSync } from "react-dom";

export type ThemeMode = "dark" | "light";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "error" | "info";
}

interface ThemeContextValue {
  theme: ThemeMode;
  toggleTheme: (e?: React.MouseEvent<HTMLElement>) => void;
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  avatarTick: number;
  notifyAvatarChanged: () => void;
}

const THEME_KEY = "crowflow_theme_v1";

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>("dark");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [avatarTick, setAvatarTick] = useState(0);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "light" || saved === "dark") {
        setTheme(saved);
        document.documentElement.classList.toggle("dark", saved === "dark");
        return;
      }
    } catch {
      // Ignore storage errors
    }
    document.documentElement.classList.add("dark");
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-1), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const toggleTheme = useCallback(
    (e?: React.MouseEvent<HTMLElement>) => {
      const next: ThemeMode = theme === "dark" ? "light" : "dark";
      const apply = () => {
        document.documentElement.classList.toggle("dark", next === "dark");
        setTheme(next);
        try {
          window.localStorage.setItem(THEME_KEY, next);
        } catch {
          // Ignore storage errors
        }
      };

      const startVT = (
        document as Document & {
          startViewTransition?: (cb: () => void) => { finished: Promise<void> };
        }
      ).startViewTransition;

      if (!startVT || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        apply();
        return;
      }

      const rect = e?.currentTarget?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : e?.clientX ?? window.innerWidth / 2;
      const y = rect ? rect.top + rect.height / 2 : e?.clientY ?? 0;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      document.documentElement.style.setProperty("--theme-x", `${x}px`);
      document.documentElement.style.setProperty("--theme-y", `${y}px`);
      document.documentElement.style.setProperty("--theme-r", `${endRadius}px`);

      startVT.call(document, () => {
        flushSync(apply);
      });
    },
    [theme]
  );

  const notifyAvatarChanged = useCallback(() => {
    setAvatarTick((n) => n + 1);
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, toggleTheme, toasts, addToast, dismissToast, avatarTick, notifyAvatarChanged }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme phải được dùng bên trong ThemeProvider");
  }
  return ctx;
}
