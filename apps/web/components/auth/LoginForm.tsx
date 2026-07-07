'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { LoginDtoSchema, ApiError } from '@sahayak/shared';

interface LoginFormProps {
  onSuccess?: () => void;
  onError?: (error: ApiError) => void;
}

/**
 * Login form component (email + password)
 * Validates with zod client-side before submission
 */
export function LoginForm({ onSuccess, onError }: LoginFormProps) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // Validate with zod
    const validation = LoginDtoSchema.safeParse({ email, password });
    if (!validation.success) {
      const errors = validation.error.flatten().fieldErrors;
      setFieldErrors(
        Object.fromEntries(
          Object.entries(errors).map(([key, value]) => [key, value?.[0] || 'Invalid']),
        ),
      );
      return;
    }

    try {
      setIsLoading(true);
      await login(email, password);
      onSuccess?.();
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message || 'Login failed');
      onError?.(apiError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700">
          Email
        </label>
        <input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
        {fieldErrors.email && <p className="mt-1 text-sm text-red-500">{fieldErrors.email}</p>}
      </div>

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700">
          Password
        </label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
        {fieldErrors.password && <p className="mt-1 text-sm text-red-500">{fieldErrors.password}</p>}
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-md text-sm">{error}</div>}

      <button
        type="submit"
        disabled={isLoading}
        className="w-full px-4 py-2 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
      >
        {isLoading ? 'Logging in...' : 'Log In'}
      </button>

      <div className="flex items-center justify-between text-sm">
        <a href="/auth/reset-password" className="text-blue-600 hover:underline">
          Forgot password?
        </a>
        <a href="/auth/signup" className="text-blue-600 hover:underline">
          Create institution
        </a>
      </div>
    </form>
  );
}
