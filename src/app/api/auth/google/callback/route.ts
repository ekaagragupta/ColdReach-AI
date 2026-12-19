import { NextRequest, NextResponse } from 'next/server';
import { getAppBaseUrl, getRequestOrigin, handleOAuthCallback } from '@/lib/google-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get('code');
  const error = searchParams.get('error');

  const origin = getRequestOrigin(request);
  const appUrl = getAppBaseUrl(origin);

  if (error) {
    return NextResponse.redirect(`${appUrl}/settings?error=${encodeURIComponent(error)}`);
  }

  if (!code) {
    return NextResponse.redirect(`${appUrl}/settings?error=missing_code`);
  }

  try {
    const account = await handleOAuthCallback(code, origin);
    return NextResponse.redirect(
      `${appUrl}/settings?auth=success&account=${encodeURIComponent(account.email)}`
    );
  } catch (err: any) {
    console.error('OAuth Callback Error:', err);
    return NextResponse.redirect(
      `${appUrl}/settings?error=${encodeURIComponent(err.message || 'OAuth exchange failed')}`
    );
  }
}
