import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import {
  getMissingEnvVars,
  getRedirectUri,
  getRequestOrigin,
  isEncryptionConfigured,
  isGoogleConfigured,
} from '@/lib/google-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const configured = isGoogleConfigured();
  const encryptionConfigured = isEncryptionConfigured();
  const missingEnv = getMissingEnvVars();
  const redirectUri = getRedirectUri(getRequestOrigin(request));

  if (!process.env.DATABASE_URL?.trim()) {
    return NextResponse.json(
      {
        configured,
        encryptionConfigured,
        missingEnv,
        redirectUri,
        connected: false,
        account: null,
        dbError:
          'DATABASE_URL is not configured. Connect a PostgreSQL database (Vercel environment variable DATABASE_URL) and push the Prisma schema.',
      },
      { status: 503 }
    );
  }

  try {
    const account = await db.googleAccount.findFirst({
      orderBy: { connectedAt: 'desc' },
      select: {
        id: true,
        email: true,
        name: true,
        picture: true,
        connectedAt: true,
      },
    });

    return NextResponse.json({
      configured,
      encryptionConfigured,
      missingEnv,
      redirectUri,
      connected: Boolean(account),
      account: account || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        configured,
        encryptionConfigured,
        missingEnv,
        redirectUri,
        connected: false,
        account: null,
        dbError: err.message || 'Failed to query connected Google account from database.',
      },
      { status: 500 }
    );
  }
}
