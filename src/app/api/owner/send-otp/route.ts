import { NextResponse } from 'next/server';
import { getTagRecord, isOwnedStatus, normalizeTagId } from '@/lib/tagService';
import { issueOtp } from '@/lib/security/otpStore';
import { placeVoiceMessage, sendSms, spellOut } from '@/lib/twilioApi';
import { maskPhone, toE164, toIndianMobile } from '@/lib/phone';
import { isRateLimited } from '@/lib/security/rateLimit';

/**
 * Two modes:
 *  - { qrId }  -> login code, sent only to the owner phone stored for that tag.
 *  - { phone } -> registration code for a new Indian mobile number.
 * Add { channel: 'call' } to have the code read out in a phone call. A text Twilio refuses
 * falls back to a call automatically.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const ip = (request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local').slice(0, 100);
    if (await isRateLimited(`otp-ip:${ip}`, 5, 10 * 60)) {
      return NextResponse.json({ success: false, error: 'Too many code requests. Please wait 10 minutes.' }, { status: 429 });
    }

    // Older clients sent the tag ID in the `phone` field for login.
    const qrId = normalizeTagId(body?.qrId) || normalizeTagId(body?.phone);

    let key: string;
    let to: string;
    if (qrId) {
      const tag = await getTagRecord(qrId);
      const phone = tag && isOwnedStatus(tag.status) ? toE164(tag.ownerPhone) : null;
      if (!phone) {
        return NextResponse.json(
          { success: false, error: 'No registered mobile number found for this tag. Log in with your PIN instead.' },
          { status: 400 }
        );
      }
      key = `login:${qrId}`;
      to = phone;
    } else {
      const phone = toIndianMobile(body?.phone);
      if (!phone) {
        return NextResponse.json({ success: false, error: 'Enter a valid 10-digit Indian mobile number.' }, { status: 400 });
      }
      key = `reg:${phone}`;
      to = phone;
    }

    const issued = await issueOtp(key);
    if ('retryAfterSec' in issued) {
      return NextResponse.json(
        { success: false, error: `Please wait ${issued.retryAfterSec}s before requesting another code.` },
        { status: 429 }
      );
    }

    // Daily cap per destination number (blocks SMS pumping from many IPs).
    if (await isRateLimited(`otp-phone:${to}`, 5, 24 * 60 * 60)) {
      return NextResponse.json(
        { success: false, error: 'Too many codes sent to this number today. Please try again tomorrow.' },
        { status: 429 }
      );
    }

    const text = `[GuardianTag] Your verification code is ${issued.code}. Valid for 5 minutes. Do not share it.`;
    const bySms = body?.channel !== 'call' && (await sendSms(to, text));
    const byCall = !bySms && (await placeVoiceMessage(to, `Hello. Your Guardian Tag code is: ${spellOut(issued.code)}.`));

    if (!bySms && !byCall && process.env.NODE_ENV === 'production') {
      return NextResponse.json({ success: false, error: 'We could not text or call that number. Please check it and try again.' }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      channel: byCall ? 'call' : 'sms',
      message: byCall
        ? `We're calling ${maskPhone(to)} now to read out your code. It may show as an unknown or foreign number.`
        : `We've texted a 6-digit code to ${maskPhone(to)}. Nothing after a minute? Check spam, or choose "Call me with the code".`,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to send verification code.' }, { status: 500 });
  }
}
