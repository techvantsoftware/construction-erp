import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, tokenStore } from '../api/client';

export interface ErpUser {
  id: number;
  company_id: number;
  company_name: string;
  branch_id: number | null;
  full_name: string;
  email: string;
  role_id: number;
  role_name: string;
  isSuperAdmin?: boolean;
  isAdmin?: boolean;
  permissions?: Record<string, Record<string, boolean>>;
}

interface AuthContextValue {
  user: ErpUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (mod: string, act?: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<ErpUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = async () => {
    if (!tokenStore.getAccess()) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
    } catch {
      tokenStore.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMe();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password, device_name: 'Web App' });
    const { accessToken, refreshToken, user: u, permissions } = res.data.data;
    tokenStore.setTokens(accessToken, refreshToken);
    setUser({
      ...u,
      isSuperAdmin: u.role_name === 'Super Admin',
      isAdmin: u.role_name === 'Admin' || u.role_name === 'Super Admin',
      permissions,
    });
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout', { refreshToken: tokenStore.getRefresh() });
    } catch {
      // ignore network error on logout
    }
    tokenStore.clear();
    setUser(null);
  };

  const hasPermission = (mod: string, act = 'view') => {
    if (!user) return false;
    if (user.isSuperAdmin || user.role_name === 'Admin') return true;
    return Boolean(user.permissions?.[mod]?.[act]);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
