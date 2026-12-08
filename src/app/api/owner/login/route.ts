import { NextResponse } from 'next/server';
import { getTagRecord, isOwnedStatus, normalizeTagId } from '@/lib/tagService';
import { verifyPin } from '@/lib/security/pinHash';
import { checkLockoutStatus, recordFailedAttempt, resetAttempts } from '@/lib/security/rateLimit';
import { verifyOtp } from '@/lib/security/otpStore';
import { createOwnerToken, OWNER_COOKIE } from '@/lib/security/ownerAuth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { pin, loginType, otp } = body;

    const cleanId = normalizeTagId(body?.qrId);
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';

    if (!cleanId) {
      return NextResponse.json({ success: false, error: 'Enter the tag ID printed under your QR code, like GTB0001.' }, { status: 400 });
    }

    // 1. Lockout check
    const lockout = await checkLockoutStatus(cleanId, ip);
    if (lockout.isLocked) {
      return NextResponse.json(
        {
          success: false,
          error: `Too many wrong tries. Please wait ${lockout.remainingMinutes} minute(s), then try again.`,
          isLocked: true,
          remainingMinutes: lockout.remainingMinutes,
        },
        { status: 429 }
      );
    }

    const genericAuthError = async (customMsg?: string) => {
      const updatedLock = await recordFailedAttempt(cleanId, ip);
      if (updatedLock.isLocked) {
        return NextResponse.json(
          {
            success: false,
            error: 'Too many wrong tries. Please wait 5 minutes, then try again.',
            isLocked: true,
            remainingMinutes: 5,
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        { success: false, error: customMsg || 'Those details don’t match. Please check them and try again.' },
        { status: 401 }
      );
    };

    // 2. Look the tag up in the database (never an in-memory copy)
    const tag = await getTagRecord(cleanId);
    if (!tag || !isOwnedStatus(tag.status)) {
      return await genericAuthError('This tag isn’t active yet. Check the ID, or activate it first.');
    }

    // 3. Authenticate via OTP or PIN
    if (loginType === 'otp' || otp) {
      const cleanOtp = typeof otp === 'string' ? otp.trim() : '';
      if (!cleanOtp) {
        return NextResponse.json({ success: false, error: 'Enter your 6-digit code.' }, { status: 400 });
      }
      const isDevOtpEnabled = process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_OTP === 'true';
      const ok = (isDevOtpEnabled && cleanOtp === '123456') || (await verifyOtp(`login:${cleanId}`, cleanOtp)) === 'ok';
      if (!ok) {
        return await genericAuthError('That code is wrong or has expired. Check it, or ask for a new one.');
      }
    } else {
      if (typeof pin !== 'string' || !pin) {
        return NextResponse.json({ success: false, error: 'Enter your 4-digit PIN.' }, { status: 400 });
      }
      let pinValid = false;
      if (tag.pinHash && tag.pinSalt) {
        pinValid = verifyPin(pin, tag.pinHash, tag.pinSalt);
      } else {
        // Tags registered before PINs were saved have no hash: they must log in with an OTP.
        const isDevFallback = process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEV_OTP === 'true';
        pinValid = isDevFallback && pin === '1234';
        if (!pinValid) {
          return NextResponse.json(
            { success: false, error: 'This tag has no PIN yet. Choose “Forgot your PIN?” to log in with a code, then set one.' },
            { status: 401 }
          );
        }
      }
      if (!pinValid) {
        return await genericAuthError('That PIN isn’t right. Please try again.');
      }
    }

    // 4. Success
    await resetAttempts(cleanId, ip);
    const sessionToken = createOwnerToken(tag.qrId, tag.id);

    const response = NextResponse.json({
      success: true,
      owner: {
        qrId: tag.qrId,
        tagType: tag.tagType,
        ownerName: tag.ownerName,
        ownerPhone: tag.ownerPhone,
        emergencyName: tag.emergencyName,
        emergencyPhone: tag.emergencyPhone,
        vehicleNo: tag.vehicleNo,
        bloodGroup: tag.bloodGroup,
        medicalNotes: tag.medicalNotes,
        activatedAt: tag.activatedAt,
        status: tag.status,
      },
    });

    response.cookies.set(OWNER_COOKIE, sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 86400,
      path: '/',
    });

    return response;
  } catch {
    return NextResponse.json({ success: false, error: 'We couldn’t log you in. Please try again.' }, { status: 500 });
  }
}
