import { NextResponse } from 'next/server';
import { OWNER_COOKIE } from '@/lib/security/ownerAuth';

/** Ends the owner's session on this device. */
export async function POST() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(OWNER_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 0,
    path: '/',
  });
  return res;
}
