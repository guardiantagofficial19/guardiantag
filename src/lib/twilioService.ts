import { getTagByQrIdAsync, normalizeTagId } from './tagService';
import { toE164, toIndianMobile } from './phone';
import { isOverLimit, isRateLimited } from './security/rateLimit';
import { isTwilioConfigured, placeVoiceMessage, sendSms, spellOut } from './twilioApi';

// Shown to bystanders. Twilio's own error text is never passed on: it can contain the owner's or
// emergency contact's phone number, which must stay private.
const CALL_FAILED = "The call didn't go through. Call 112 now if someone is hurt, or try again.";
const ALERT_FAILED = 'Alert NOT sent. Call 112 now if someone is hurt, or try again.';
const TOO_MANY = 'Too many tries. Wait 10 minutes, or call 112 now if someone is hurt.';
const NOT_SET_UP = "This tag isn't set up yet. Call 112 if someone is hurt.";

/** Why a call or alert failed, so the page can explain it in the reader's language. */
export type ActionErrorCode = 'bad_phone' | 'rate_limited' | 'not_set_up' | 'no_number' | 'call' | 'alert';

const XML_ESCAPES: Record<string, string> = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' };
const xml = (v: string) => v.replace(/[<>&"']/g, (c) => XML_ESCAPES[c]);

// Public action limits, stored in the database (rate_limits) so they hold across instances:
//  - per tag + target + IP: 3 per 10 minutes
//  - per tag + target, all IPs together: 10 per hour (stops many IPs flooding one owner)
const IP_LIMIT = 3;
const IP_WINDOW_S = 10 * 60;
const TAG_LIMIT = 10;
const TAG_WINDOW_S = 60 * 60;

function actionBuckets(kind: 'call' | 'sms', cleanId: string, target: string, clientIp: string) {
  const ip = (clientIp.split(',')[0]?.trim() || 'unknown').slice(0, 100);
  return { ip: `${kind}:${cleanId}:${target}:${ip}`, tag: `${kind}-tag:${cleanId}:${target}` };
}

async function isActionLimited(b: { ip: string; tag: string }): Promise<boolean> {
  return (await isOverLimit(b.ip, IP_LIMIT)) || (await isOverLimit(b.tag, TAG_LIMIT));
}

async function recordPublicAction(b: { ip: string; tag: string }): Promise<void> {
  await isRateLimited(b.ip, IP_LIMIT, IP_WINDOW_S);
  await isRateLimited(b.tag, TAG_LIMIT, TAG_WINDOW_S);
}

/**
 * Verified Official Indian Emergency Helplines Directory (2026)
 */
export const INDIA_EMERGENCY_HELPLINES = [
  { name: 'National Emergency System (ERSS)', number: '112', description: 'Unified Police, Fire & Medical Response' },
  { name: 'Police Control Room', number: '100', description: 'Immediate Police Assistance' },
  { name: 'Ambulance & Emergency Medical', number: '108', description: 'Free Ambulance & Trauma Response' },
  { name: 'Women Safety Helpline', number: '1091', description: 'Women in Distress Emergency' },
  { name: 'Highway Accident Response', number: '1073', description: 'National Highway Road Accidents' },
];

/**
 * SERVER-SIDE: Twilio Masked Voice Call Dispatcher
 * Bridges call between bystander and owner without revealing either party's 10-digit number.
 */
export async function triggerMaskedCallServer(
  qrId: string,
  callerPhone: string = '', 
  target: 'owner' | 'emergency' = 'owner', 
  clientIp: string = '127.0.0.1'
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  code?: ActionErrorCode;
}> {
  const cleanId = normalizeTagId(qrId);
  if (!cleanId) return { success: false, error: 'Invalid QR Tag ID.', code: 'not_set_up' };
  const rateLimitKey = actionBuckets('call', cleanId, target, clientIp);

  if (await isActionLimited(rateLimitKey)) {
    return {
      success: false,
      error: TOO_MANY,
      code: 'rate_limited',
    };
  }

  // 1. Fetch Tag Record from Database
  const tag = await getTagByQrIdAsync(cleanId);
  const isTagActive = tag && (tag.status === 'activated' || tag.status === 'active' || tag.status === 'trial' || Boolean(tag.ownerPhone));
  if (!tag || !isTagActive) {
    return { success: false, error: NOT_SET_UP, code: 'not_set_up' };
  }

  const destinationPhone = target === 'emergency' ? tag.emergencyPhone : tag.ownerPhone;
  const targetRole = target === 'emergency' ? 'Emergency Dispatch Contact' : 'Tag Owner';

  if (!destinationPhone) {
    return { success: false, error: `No number is saved for the ${target === 'emergency' ? 'emergency contact' : 'owner'}. Call 112 if someone is hurt.`, code: 'no_number' };
  }

  // 2. Format Destination Phone (from Database) into E.164
  const destPhone = toE164(destinationPhone);
  if (!destPhone) {
    return { success: false, error: CALL_FAILED, code: 'call' };
  }

  // 3. The bystander number is caller-supplied, so only Indian mobiles are dialled (blocks premium-rate abuse).
  let bystanderPhone = '';
  if (callerPhone && callerPhone.trim()) {
    const valid = toIndianMobile(callerPhone);
    if (!valid) {
      return { success: false, error: 'Enter a valid 10-digit Indian mobile number to be connected.', code: 'bad_phone' };
    }
    bystanderPhone = valid;
  }

  // If bystander phone entered, call bystander first and bridge to database owner number
  const toPhone = bystanderPhone || destPhone;

  await recordPublicAction(rateLimitKey);

  // Check if Twilio Production Credentials exist in environment
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const twilioPhone = process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_PROXY_NUMBER;

  if (accountSid && authToken && twilioPhone) {
    try {
      // Production Twilio REST API Voice Call Trigger with TwiML Dial Bridge
      const authHeader = 'Basic ' + Buffer.from(`${accountSid}:${authToken}`).toString('base64');
      const params = new URLSearchParams();
      params.append('To', toPhone);
      params.append('From', twilioPhone);

      // Construct TwiML to bridge call securely between bystander and database owner number
      const twiml = bystanderPhone 
        ? `<Response><Say>Connecting your GuardianTag emergency call now. Please hold.</Say><Dial callerId="${xml(twilioPhone)}"><Number>${xml(destPhone)}</Number></Dial></Response>`
        : `<Response><Say>GuardianTag Emergency Dispatch. An emergency scan was triggered for tag ${xml(cleanId)}.</Say></Response>`;

      params.append('Twiml', twiml);

      const twilioRes = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Calls.json`, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      if (!twilioRes.ok) {
        const twilioData = await twilioRes.json().catch(() => null);
        console.error(`Masked call failed for ${cleanId}: Twilio error ${twilioData?.code ?? twilioRes.status}`);
        return { success: false, error: CALL_FAILED, code: 'call' };
      }

      return {
        success: true,
        message: `Twilio Masked Call Proxy initiated securely connecting caller to ${targetRole}.`,
      };
    } catch {
      console.error(`Masked call failed for ${cleanId}: could not reach Twilio`);
      return { success: false, error: CALL_FAILED, code: 'call' };
    }
  }

  // Twilio not configured: never pretend a real call was made.
  if (process.env.NODE_ENV === 'production') return { success: false, error: CALL_FAILED, code: 'call' };

  // Local development only
  return {
    success: true,
    message: `Masked Call Bridge initiated. Server proxy connecting caller to ${targetRole}.`,
  };
}

export interface AlertDetails {
  reason?: unknown;
  note?: unknown;
  /** Bystander's own number, for a call back (optional). */
  phone?: unknown;
  location?: { latitude?: unknown; longitude?: unknown } | null;
}

// Only these reasons can appear in an alert; anything else is left out.
const ALERT_REASONS: Record<string, string> = {
  accident: 'Accident / medical',
  vehicle: 'Bike issue / parking',
  lost_child: 'Child seems lost',
  found: 'Found an item',
  other: 'Other',
};

/** Bystander's note for an SMS: one line, no links (so alerts can't be used for phishing), max 140. */
function cleanNote(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/(https?:\/\/|www\.)\S+/gi, '')
    .replace(/\b[\w-]+\.(com|in|net|org|io|co|me|ly|app|xyz|info|link|site|online)\b\S*/gi, '')
    .replace(/[\u0000-\u001f\u007f"]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

/** Text of the alert SMS. Exported for testing. */
export function buildAlertText(cleanId: string, details: AlertDetails, now: Date = new Date()): string {
  const when = now.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  });
  const reason = typeof details.reason === 'string' && Object.hasOwn(ALERT_REASONS, details.reason) ? ALERT_REASONS[details.reason] : '';
  const note = cleanNote(details.note);
  const callback = toIndianMobile(details.phone);
  const parts = [`GuardianTag alert: tag ${cleanId} was scanned on ${when} IST.`];
  if (reason) parts.push(`Reason: ${reason}.`);
  if (note) parts.push(`Note: "${note}"`);
  if (callback) parts.push(`Call back: ${callback}`);

  const { latitude, longitude } = details.location ?? {};
  if (typeof latitude === 'number' && typeof longitude === 'number' && Number.isFinite(latitude) && Number.isFinite(longitude)
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) {
    parts.push(`Location: https://maps.google.com/?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`);
  }
  return parts.join(' ');
}

// Reasons where the owner may be unable to answer: the emergency contact is phoned instead.
const CALL_CONTACT_REASONS = ['accident', 'lost_child'];

/** What the alert phone call says. Never includes the bystander's free-text note. Exported for testing. */
export function buildAlertSpeech(cleanId: string, details: AlertDetails): string {
  const reason = typeof details.reason === 'string' && Object.hasOwn(ALERT_REASONS, details.reason) ? ALERT_REASONS[details.reason] : '';
  const callback = toIndianMobile(details.phone);
  return [
    `This is an alert from Guardian Tag. Someone scanned safety tag ${spellOut(cleanId)}.`,
    reason && reason !== 'Other' ? `They reported: ${reason.replace(' / ', ' or ')}.` : '',
    callback ? `Please call them back on ${spellOut(callback.slice(3))}.` : '',
    'Details were also sent by text message. Please check your messages, including spam.',
  ].filter(Boolean).join(' ');
}

/**
 * SERVER-SIDE: sends a bystander's alert. Texts the owner and the emergency contact, and phones
 * one of them, because texts can go unseen. Succeeds only if Twilio accepted at least one.
 */
export async function triggerEmergencySmsServer(
  qrId: string,
  details: AlertDetails = {},
  clientIp: string = '127.0.0.1'
): Promise<{
  success: boolean;
  message?: string;
  error?: string;
  code?: ActionErrorCode;
}> {
  const cleanId = normalizeTagId(qrId);
  if (!cleanId) return { success: false, error: NOT_SET_UP, code: 'not_set_up' };

  const rateLimitKey = actionBuckets('sms', cleanId, 'emergency', clientIp);
  if (await isActionLimited(rateLimitKey)) return { success: false, error: TOO_MANY, code: 'rate_limited' };

  const tag = await getTagByQrIdAsync(cleanId);
  if (!tag) return { success: false, error: NOT_SET_UP, code: 'not_set_up' };

  const owner = toE164(tag.ownerPhone);
  const contact = toE164(tag.emergencyPhone);
  if (!owner && !contact) return { success: false, error: ALERT_FAILED, code: 'alert' };

  await recordPublicAction(rateLimitKey);

  if (!isTwilioConfigured() && process.env.NODE_ENV !== 'production') {
    return { success: true, message: 'Development mode: nothing was sent.' };
  }

  const preferContact = typeof details.reason === 'string' && CALL_CONTACT_REASONS.includes(details.reason);
  const callTo = preferContact ? contact ?? owner : owner ?? contact;
  const callWho = callTo === contact && (preferContact || !owner) ? 'the emergency contact' : 'the owner';
  const text = buildAlertText(cleanId, details);
  const [callOk, contactOk, ownerOk] = await Promise.all([
    callTo ? placeVoiceMessage(callTo, buildAlertSpeech(cleanId, details)) : false,
    contact ? sendSms(contact, text) : false,
    owner && owner !== contact ? sendSms(owner, text) : false,
  ]);

  if (!callOk && !contactOk && !ownerOk) return { success: false, error: ALERT_FAILED, code: 'alert' };
  const texted = contactOk && ownerOk ? 'the owner and their emergency contact' : contactOk ? 'the emergency contact' : ownerOk ? 'the owner' : '';
  const done = [callOk && `calling ${callWho}`, texted && `texting ${texted}`].filter(Boolean).join(' and ');
  return {
    success: true,
    message: `We're ${done} now. They may not see it straight away, so if someone is hurt, call 112 or 108 as well.`,
  };
}

export function triggerMaskedCall(qrId: string) {
  return triggerMaskedCallServer(qrId);
}

export function triggerEmergencySms(qrId: string, location?: { latitude: number; longitude: number }) {
  return triggerEmergencySmsServer(qrId, { location });
}
