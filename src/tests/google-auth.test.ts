import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  getAppBaseUrl,
  getMissingEnvVars,
  getRedirectUri,
  getRequestOrigin,
  isEncryptionConfigured,
  isGoogleConfigured,
} from '@/lib/google-auth';

describe('google-auth helpers', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    delete process.env.ENCRYPTION_KEY;
    delete process.env.DATABASE_URL;
    delete process.env.NEXT_PUBLIC_APP_URL;
    delete process.env.VERCEL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('detects missing environment variables accurately', () => {
    expect(getMissingEnvVars()).toEqual([
      'DATABASE_URL',
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
      'ENCRYPTION_KEY',
    ]);
    expect(isGoogleConfigured()).toBe(false);
    expect(isEncryptionConfigured()).toBe(false);
  });

  it('rejects placeholder Google credentials', () => {
    process.env.GOOGLE_CLIENT_ID = 'your-google-client-id.apps.googleusercontent.com';
    process.env.GOOGLE_CLIENT_SECRET = 'your-google-client-secret';
    expect(isGoogleConfigured()).toBe(false);
  });

  it('accepts trimmed valid Google credentials and encryption key', () => {
    process.env.GOOGLE_CLIENT_ID = '  123456.apps.googleusercontent.com  ';
    process.env.GOOGLE_CLIENT_SECRET = '  GOCSPX-secret-value  ';
    process.env.ENCRYPTION_KEY = '0123456789abcdef0123456789abcdef';
    process.env.DATABASE_URL = 'postgresql://user:pass@host/db';

    expect(isGoogleConfigured()).toBe(true);
    expect(isEncryptionConfigured()).toBe(true);
    expect(getMissingEnvVars()).toEqual([]);
  });

  it('derives origin from forwarded headers', () => {
    const req = new Request('http://internal/api/auth/google/url', {
      headers: {
        'x-forwarded-host': 'cold-reach-ai-green.vercel.app',
        'x-forwarded-proto': 'https',
      },
    });
    expect(getRequestOrigin(req)).toBe('https://cold-reach-ai-green.vercel.app');
    expect(getRedirectUri(getRequestOrigin(req))).toBe(
      'https://cold-reach-ai-green.vercel.app/api/auth/google/callback'
    );
  });

  it('ignores localhost NEXT_PUBLIC_APP_URL when running on Vercel', () => {
    process.env.VERCEL = '1';
    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
    expect(getAppBaseUrl('https://cold-reach-ai-green.vercel.app')).toBe(
      'https://cold-reach-ai-green.vercel.app'
    );
  });

  it('prefers explicit production NEXT_PUBLIC_APP_URL over request origin', () => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://custom.example.com/';
    expect(getAppBaseUrl('https://preview.vercel.app')).toBe('https://custom.example.com');
  });

  it('falls back to VERCEL_PROJECT_PRODUCTION_URL when no origin or app URL', () => {
    process.env.VERCEL_PROJECT_PRODUCTION_URL = 'cold-reach-ai-green.vercel.app';
    expect(getRedirectUri()).toBe(
      'https://cold-reach-ai-green.vercel.app/api/auth/google/callback'
    );
  });
});
