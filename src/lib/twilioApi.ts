// The only place that sends SMS or places automated calls through Twilio.
// Both return true only when Twilio accepted the request. That is not proof the person got it:
// SMS to Indian numbers can be reported "delivered" and never be seen, so anything important
// is also sent as a phone call.

export function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && (process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_PROXY_NUMBER)
  );
}

async function post(resource: 'Messages' | 'Calls', params: Record<string, string>): Promise<boolean> {
  if (!isTwilioConfigured()) return false;
  const sid = process.env.TWILIO_ACCOUNT_SID as string;
  const from = (process.env.TWILIO_PHONE_NUMBER || process.env.TWILIO_PROXY_NUMBER) as string;
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/${resource}.json`, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ ...params, From: from }).toString(),
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) {
      // Log the code only: Twilio's message text contains the recipient's number.
      const body = await res.json().catch(() => null);
      console.error(`Twilio ${resource} refused: error ${body?.code ?? res.status}`);
    }
    return res.ok;
  } catch {
    console.error(`Twilio ${resource}: could not confirm the request`);
    return false;
  }
}

export const sendSms = (to: string, body: string) => post('Messages', { To: to, Body: body });

const XML: Record<string, string> = { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' };
const escapeXml = (v: string) => v.replace(/[<>&"']/g, (c) => XML[c]);

/** Calls a number and reads `message` aloud, three times with pauses, in Indian English. */
export function placeVoiceMessage(to: string, message: string): Promise<boolean> {
  const say = `<Say language="en-IN">${escapeXml(message)}</Say>`;
  return post('Calls', { To: to, Twiml: `<Response><Pause length="1"/>${say}<Pause length="1"/>${say}<Pause length="1"/>${say}</Response>` });
}

/** "4821" -> "4, 8, 2, 1" so digits are read one at a time. */
export const spellOut = (v: string) => v.split('').join(', ');
