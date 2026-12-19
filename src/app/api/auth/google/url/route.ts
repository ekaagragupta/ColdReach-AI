import { NextRequest, NextResponse } from 'next/server';
import {
  getAuthorizationUrl,
  getMissingEnvVars,
  getRedirectUri,
  getRequestOrigin,
  isEncryptionConfigured,
  isGoogleConfigured,
} from '@/lib/google-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const origin = getRequestOrigin(request);
    const redirectUri = getRedirectUri(origin);

    if (!isGoogleConfigured()) {
      return NextResponse.json(
        {
          configured: false,
          missingEnv: getMissingEnvVars(),
          redirectUri,
          error:
            'Google Client ID and Client Secret are not configured in your environment variables. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (in .env.local for local dev, or in Vercel Project Settings → Environment Variables for production).',
        },
        { status: 400 }
      );
    }

    if (!isEncryptionConfigured()) {
      return NextResponse.json(
        {
          configured: true,
          encryptionConfigured: false,
          missingEnv: getMissingEnvVars(),
          redirectUri,
          error:
            'ENCRYPTION_KEY is missing or too short. Set a 64-character hex ENCRYPTION_KEY in your environment variables before connecting Gmail.',
        },
        { status: 400 }
      );
    }

    if (!process.env.DATABASE_URL?.trim()) {
      return NextResponse.json(
        {
          configured: true,
          encryptionConfigured: true,
          missingEnv: getMissingEnvVars(),
          redirectUri,
          error:
            'DATABASE_URL is not configured. Add a PostgreSQL DATABASE_URL in Vercel Environment Variables (or file:./coldreach.db locally) and push the Prisma schema before connecting Gmail.',
        },
        { status: 503 }
      );
    }

    const authUrl = getAuthorizationUrl(undefined, origin);
    return NextResponse.json({ configured: true, redirectUri, url: authUrl });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
