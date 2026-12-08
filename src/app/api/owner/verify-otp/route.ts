import { NextResponse } from 'next/server';
import { verifyOtp } from '@/lib/security/otpStore';
import { toIndianMobile } from '@/lib/phone';
import { createPhoneProof, PHONE_PROOF_COOKIE, PHONE_PROOF_MAX_AGE } from '@/lib/security/ownerAuth';

/** Marks the phone as verified for the next 30 minutes; /api/tag/register requires this. */
function verified(phone: string, message: string) {
  const res = NextResponse.json({ success: true, message });
  res.cookies.set(PHONE_PROOF_COOKIE, createPhoneProof(phone), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: PHONE_PROOF_MAX_AGE,
    path: '/api/tag/register',
  });
  return res;
}

/** Verifies a registration code sent to a new owner mobile number. */
export async function POST(request: Request) {
  try {
    const { phone, otp } = await request.json();
    const cleanPhone = toIndianMobile(phone);
    if (!cleanPhone || !otp) {
      return NextResponse.json(
        { success: false, error: 'Enter your 6-digit code.' },
        { status: 400 }
      );
    }

    const isDevOtpEnabled = process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_OTP === 'true';
    if (isDevOtpEnabled && String(otp).trim() === '123456') {
      return verified(cleanPhone, 'OTP verified successfully (Dev mode).');
    }

    const result = await verifyOtp(`reg:${cleanPhone}`, otp);
    if (result === 'ok') {
      return verified(cleanPhone, 'Mobile number verified.');
    }
    const error =
      result === 'expired' ? 'That code has expired. Please ask for a new one.'
      : result === 'missing' ? 'That code no longer works. Please ask for a new one.'
      : 'That code isn’t right. Please check it and try again.';
    return NextResponse.json({ success: false, error }, { status: 400 });
  } catch {
    return NextResponse.json({ success: false, error: 'We couldn’t check that code. Please try again.' }, { status: 500 });
  }
}
