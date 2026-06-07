"use client";

import {
  createContext, useContext, useState, useCallback,
  type ReactNode,
} from "react";

interface GlobalSearchCtx {
  activeDrug:  string | null;
  isOpen:      boolean;
  openPanel:   (stofnaam: string) => void;
  closePanel:  () => void;
}

const Ctx = createContext<GlobalSearchCtx | null>(null);

export function GlobalSearchProvider({ children }: { children: ReactNode }) {
  const [activeDrug, setActiveDrug] = useState<string | null>(null);

  const openPanel  = useCallback((s: string) => setActiveDrug(s), []);
  const closePanel = useCallback(() => setActiveDrug(null), []);

  return (
    <Ctx.Provider value={{ activeDrug, isOpen: activeDrug !== null, openPanel, closePanel }}>
      {children}
    </Ctx.Provider>
  );
}

export function useGlobalSearch(): GlobalSearchCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useGlobalSearch must be inside GlobalSearchProvider");
  return ctx;
}
