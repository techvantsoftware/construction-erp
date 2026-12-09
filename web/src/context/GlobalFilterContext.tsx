import React, { createContext, useContext, useState } from 'react';

interface GlobalFilters {
  projectId: string;
  siteId: string;
  period: string;
  setProjectId: (v: string) => void;
  setSiteId: (v: string) => void;
  setPeriod: (v: string) => void;
}

const GlobalFilterContext = createContext<GlobalFilters | null>(null);

export const GlobalFilterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [projectId, setProjectId] = useState('all');
  const [siteId, setSiteId] = useState('all');
  const [period, setPeriod] = useState('this_month');

  return (
    <GlobalFilterContext.Provider value={{ projectId, siteId, period, setProjectId, setSiteId, setPeriod }}>
      {children}
    </GlobalFilterContext.Provider>
  );
};

export function useGlobalFilters() {
  const ctx = useContext(GlobalFilterContext);
  if (!ctx) throw new Error('useGlobalFilters must be used inside GlobalFilterProvider');
  return ctx;
}
