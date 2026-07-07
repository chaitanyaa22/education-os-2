/**
 * Auth utilities for Next.js web app
 * JWT storage, user context, hooks
 */

import { JwtPayload, AuthResponse } from '@sahayak/shared';
import { jwtDecode } from 'jwt-decode';

const STORAGE_KEY = 'sahayak_token';

/**
 * Storage service for JWT in localStorage
 */
export class StorageService {
  static getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(STORAGE_KEY);
  }

  static setToken(token: string): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, token);
  }

  static clearToken(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  }

  static getUser(): JwtPayload | null {
    const token = this.getToken();
    if (!token) return null;

    try {
      return jwtDecode<JwtPayload>(token);
    } catch {
      return null;
    }
  }
}

/**
 * Auth API client
 */
export const authAPI = {
  async signup(email: string, password: string, institutionName: string, type: string, city?: string) {
    const response = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, institutionName, type, city }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw error;
    }

    return (await response.json()) as AuthResponse;
  },

  async login(email: string, password: string) {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw error;
    }

    return (await response.json()) as AuthResponse;
  },

  async acceptInvite(inviteToken: string, password: string) {
    const response = await fetch('/api/auth/invite/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteToken, password }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw error;
    }

    return (await response.json()) as AuthResponse;
  },

  async requestPasswordReset(email: string) {
    const response = await fetch('/api/auth/password-reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw error;
    }

    return await response.json();
  },

  async confirmPasswordReset(resetToken: string, newPassword: string) {
    const response = await fetch('/api/auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ resetToken, newPassword }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw error;
    }

    return await response.json();
  },

  async refreshToken() {
    const token = StorageService.getToken();
    if (!token) throw new Error('No token to refresh');

    const response = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw error;
    }

    return (await response.json()) as { token: string; expiresIn: number };
  },

  async logout() {
    const token = StorageService.getToken();
    if (!token) return;

    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } finally {
      StorageService.clearToken();
    }
  },
};

/**
 * Helper to get API headers with auth token
 */
export function getAuthHeaders(): Record<string, string> {
  const token = StorageService.getToken();
  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return StorageService.getToken() !== null && StorageService.getUser() !== null;
}

/**
 * Check if user has required role
 */
export function hasRole(requiredRoles: string | string[]): boolean {
  const user = StorageService.getUser();
  if (!user) return false;

  const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
  return roles.includes(user.role);
}

/**
 * Get time until JWT expiry (seconds)
 */
export function getTimeUntilExpiry(): number {
  const user = StorageService.getUser();
  if (!user || !user.exp) return 0;

  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, user.exp - now);
}
