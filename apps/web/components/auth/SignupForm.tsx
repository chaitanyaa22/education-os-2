'use client';

import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { SignupDtoSchema, ApiError } from '@sahayak/shared';

interface SignupFormProps {
  onSuccess?: () => void;
  onError?: (error: ApiError) => void;
}

/**
 * Signup form for creating institution + admin user
 */
export function SignupForm({ onSuccess, onError }: SignupFormProps) {
  const { signup } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [type, setType] = useState<'SCHOOL' | 'COACHING' | 'COLLEGE'>('SCHOOL');
  const [city, setCity] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    // Validate with zod
    const validation = SignupDtoSchema.safeParse({
      email,
      password,
      institutionName,
      type,
      city: city || undefined,
    });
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
      await signup(email, password, institutionName, type, city || undefined);
      onSuccess?.();
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.message || 'Signup failed');
      onError?.(apiError);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="institutionName" className="block text-sm font-medium text-gray-700">
          Institution Name
        </label>
        <input
          id="institutionName"
          type="text"
          value={institutionName}
          onChange={(e) => setInstitutionName(e.target.value)}
          className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
        {fieldErrors.institutionName && (
          <p className="mt-1 text-sm text-red-500">{fieldErrors.institutionName}</p>
        )}
      </div>

      <div>
        <label htmlFor="type" className="block text-sm font-medium text-gray-700">
          Type
        </label>
        <select
          id="type"
          value={type}
          onChange={(e) => setType(e.target.value as 'SCHOOL' | 'COACHING' | 'COLLEGE')}
          className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        >
          <option value="SCHOOL">School</option>
          <option value="COACHING">Coaching</option>
          <option value="COLLEGE">College</option>
        </select>
      </div>

      <div>
        <label htmlFor="city" className="block text-sm font-medium text-gray-700">
          City (Optional)
        </label>
        <input
          id="city"
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          disabled={isLoading}
        />
      </div>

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
        {isLoading ? 'Creating Institution...' : 'Create Institution'}
      </button>

      <p className="text-center text-sm text-gray-600">
        Already have an account?{' '}
        <a href="/auth/login" className="text-blue-600 hover:underline">
          Log in
        </a>
      </p>
    </form>
  );
}
