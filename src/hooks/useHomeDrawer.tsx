import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

type HomeDrawerContextValue = {
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
};

const HomeDrawerContext = createContext<HomeDrawerContextValue | undefined>(undefined);

export function HomeDrawerProvider({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const value = useMemo(
    () => ({ drawerOpen, openDrawer, closeDrawer }),
    [closeDrawer, drawerOpen, openDrawer]
  );

  return (
    <HomeDrawerContext.Provider value={value}>
      {children}
    </HomeDrawerContext.Provider>
  );
}

export function useHomeDrawer(): HomeDrawerContextValue {
  const ctx = useContext(HomeDrawerContext);
  if (!ctx) {
    throw new Error('useHomeDrawer must be used inside HomeDrawerProvider');
  }
  return ctx;
}
