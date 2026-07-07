'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { JwtPayload } from '@sahayak/shared';
import { StorageService, authAPI, getTimeUntilExpiry } from './auth';

interface AuthContextType {
  user: JwtPayload | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  signup: (email: string, password: string, institutionName: string, type: string, city?: string) => Promise<void>;
  refreshToken: () => Promise<void>;
  isAuthorized: (requiredRoles: string | string[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Auth provider wraps app with auth state and methods
 * Manages JWT storage, refresh timer, logout on expiry
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<JwtPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize user from stored JWT on mount
  useEffect(() => {
    const storedUser = StorageService.getUser();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUser(storedUser);
    setIsLoading(false);
  }, []);

  // Setup refresh timer: refresh token 2 min before expiry
  useEffect(() => {
    if (!user) return;

    const checkAndRefresh = () => {
      const timeUntilExpiry = getTimeUntilExpiry();
      if (timeUntilExpiry < 120 && timeUntilExpiry > 0) {
        // Refresh token
        authAPI
          .refreshToken()
          .then((response) => {
            StorageService.setToken(response.token);
            const updatedUser = StorageService.getUser();
            setUser(updatedUser);
          })
          .catch(() => {
            // Refresh failed; logout
            StorageService.clearToken();
            setUser(null);
          });
      } else if (timeUntilExpiry <= 0) {
        // Token expired; logout
        StorageService.clearToken();
        setUser(null);
      }
    };

    // Check every 30 seconds
    const interval = setInterval(checkAndRefresh, 30000);
    return () => clearInterval(interval);
  }, [user]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await authAPI.login(email, password);
    StorageService.setToken(response.token);
    const userFromToken = StorageService.getUser();
    setUser(userFromToken);
  }, []);

  const logout = useCallback(async () => {
    await authAPI.logout();
    StorageService.clearToken();
    setUser(null);
  }, []);

  const signup = useCallback(
    async (email: string, password: string, institutionName: string, type: string, city?: string) => {
      const response = await authAPI.signup(email, password, institutionName, type, city);
      StorageService.setToken(response.token);
      const userFromToken = StorageService.getUser();
      setUser(userFromToken);
    },
    [],
  );

  const refreshToken = useCallback(async () => {
    const response = await authAPI.refreshToken();
    StorageService.setToken(response.token);
    const userFromToken = StorageService.getUser();
    setUser(userFromToken);
  }, []);

  const isAuthorized = useCallback(
    (requiredRoles: string | string[]) => {
      if (!user) return false;
      const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
      return roles.includes(user.role);
    },
    [user],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: user !== null,
        login,
        logout,
        signup,
        refreshToken,
        isAuthorized,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

/**
 * useAuth hook for accessing auth context
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
