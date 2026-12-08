'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, MapPin, Phone, X } from 'lucide-react';
import { FIELD, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/fieldStyles';
import { toIndianMobile } from '@/lib/phone';
import type { EmergencyText } from './text';

export type Sheet = 'contact' | 'owner' | 'alert';

const REASONS: Record<string, string[]> = {
  GTB: ['accident', 'vehicle', 'found', 'other'],
  GTK: ['lost_child', 'accident', 'found', 'other'],
  GTT: ['accident', 'found', 'other'],
  GTU: ['accident', 'found', 'other'],
};

interface Spot {
  latitude: number;
  longitude: number;
  accuracy: number;
}

function locate(): Promise<Spot | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: Math.round(coords.accuracy) }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 30_000 }
    );
    // Some phones never answer while the permission question is open: don't hold up an alert for ever.
    setTimeout(() => resolve(null), 20_000);
  });
}

async function post(url: string, body: unknown) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 25_000);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: abort.signal,
  });
  const data = await res.json();
  clearTimeout(timer);
  return { ok: res.ok && data.success === true, code: String(data.code ?? ''), message: String(data.message ?? '') };
}

/** Bottom sheet for calling someone or sending an alert. Only ever says "sent" once the server confirms it. */
export default function ContactSheet({ sheet, tagId, tagType, t, onClose }: { sheet: Sheet; tagId: string; tagType: string; t: EmergencyText; onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const spotRef = useRef<Promise<Spot | null> | null>(null);
  const reasons = REASONS[tagType] ?? REASONS.GTU;
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState(reasons[0]);
  const [note, setNote] = useState('');
  const [loc, setLoc] = useState<'off' | 'finding' | 'blocked' | number>(sheet === 'alert' ? 'finding' : 'off');
  const [busy, setBusy] = useState<'' | 'location' | 'sending'>('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ title: string; text: string } | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const findMe = useCallback(async () => {
    const request = locate();
    spotRef.current = request;
    const spot = await request;
    if (spotRef.current !== request) return; // switched off meanwhile
    setLoc(spot ? spot.accuracy : 'blocked');
  }, []);

  // They tapped "Send my location", so start looking straight away. The phone still asks permission.
  useEffect(() => {
    if (sheet === 'alert') findMe();
    return () => {
      spotRef.current = null;
    };
  }, [sheet, findMe]);

  const toggleLocation = () => {
    if (loc === 'finding' || typeof loc === 'number') {
      spotRef.current = null;
      setLoc('off');
      return;
    }
    setLoc('finding');
    findMe();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError('');
    const mobile = toIndianMobile(phone);
    if (!mobile && (sheet !== 'alert' || phone.trim())) return setError(t.errors.bad_phone);

    const fallback = sheet === 'alert' ? 'alert' : 'call';
    try {
      if (sheet === 'alert') {
        // Wait for the location rather than quietly sending without it.
        if (spotRef.current) setBusy('location');
        const spot = await spotRef.current;
        setBusy('sending');
        const r = await post('/api/twilio/sms', { qrId: tagId, reason, note: note.trim(), phone: mobile ?? '', location: spot && { latitude: spot.latitude, longitude: spot.longitude } });
        if (!r.ok) return setError(t.errors[r.code] ?? t.errors.alert);
        setDone({ title: t.alertDone, text: t.alertDoneText ?? r.message });
      } else {
        setBusy('sending');
        const r = await post('/api/twilio/call', { qrId: tagId, callerPhone: mobile, target: sheet });
        if (!r.ok) return setError(t.errors[r.code] ?? t.errors.call);
        setDone({ title: t.callDone, text: t.callDoneText(`+91 ${mobile!.slice(3, 8)} ${mobile!.slice(8)}`) });
      }
    } catch {
      setError(t.errors[fallback]);
    } finally {
      setBusy('');
    }
  };

  // close() returns focus to the button; its event arrives late, so tell the page straight away.
  const close = () => {
    dialogRef.current?.close();
    onClose();
  };
  const title = done ? done.title : sheet === 'alert' ? t.alertTitle : sheet === 'contact' ? t.callContactTitle : t.callOwnerTitle;
  const sharing = loc === 'finding' || typeof loc === 'number';
  const locText = loc === 'off' ? t.locOff : loc === 'finding' ? t.locFinding : loc === 'blocked' ? t.locBlocked : t.locOk(loc);

  const phoneField = (
    <div>
      <label htmlFor="helper-phone" className={LABEL}>
        {sheet === 'alert' ? t.alertPhone : t.yourNumber} {sheet === 'alert' && <span className="font-normal text-neutral-500">{t.optional}</span>}
      </label>
      <input id="helper-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={17} required={sheet !== 'alert'} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" className={`${FIELD} text-lg font-semibold`} />
    </div>
  );

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && close()}
      aria-labelledby="sheet-title"
      className="mx-auto mb-0 mt-auto max-h-[92vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border border-b-0 border-white/15 bg-neutral-950 text-white backdrop:bg-black/80"
    >
      <div className="space-y-5 px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-5">
        <div className="flex items-start justify-between gap-4">
          <h2 id="sheet-title" className="pt-1.5 text-2xl font-bold leading-tight">{title}</h2>
          <button type="button" onClick={close} aria-label={t.close} className="-mr-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-neutral-400 hover:bg-white/10 hover:text-white">
            <X className="h-6 w-6" />
          </button>
        </div>

        {done ? (
          <div className="space-y-6" role="status">
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-black"><Check className="h-7 w-7" strokeWidth={3} /></span>
              <p className="text-base leading-relaxed text-neutral-200">{done.text}</p>
            </div>
            <a href="tel:112" className={`${PRIMARY_BUTTON} !bg-red-600 !text-white hover:!bg-red-500`}><Phone className="h-5 w-5" /> {t.call112}</a>
            <button type="button" onClick={close} className={SECONDARY_BUTTON}>{t.close}</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="space-y-5">
            <p className="text-base leading-relaxed text-neutral-300">{sheet === 'alert' ? t.alertHow : t.callHow}</p>

            {sheet === 'alert' && (
              <>
                <fieldset>
                  <legend className={LABEL}>{t.what}</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {reasons.map((r) => (
                      <label key={r} className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-center text-[15px] font-medium leading-tight ${reason === r ? 'border-yellow-400 bg-yellow-400 text-black' : 'border-white/15'} has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white`}>
                        <input type="radio" name="reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
                        {t.reasons[r]}
                      </label>
                    ))}
                  </div>
                </fieldset>

                <button
                  type="button"
                  role="switch"
                  aria-checked={sharing}
                  aria-describedby="loc-status"
                  onClick={toggleLocation}
                  disabled={busy !== ''}
                  className={`flex w-full cursor-pointer items-center gap-4 rounded-2xl border p-4 text-left ${sharing ? 'border-yellow-400/60 bg-yellow-400/10' : 'border-white/15'}`}
                >
                  <MapPin className={`h-6 w-6 shrink-0 ${sharing ? 'text-yellow-400' : 'text-neutral-400'}`} />
                  <span className="flex-1">
                    <span className="block font-semibold">{t.share}</span>
                    <span id="loc-status" aria-live="polite" className="block text-sm leading-snug text-neutral-300">{locText}</span>
                  </span>
                  <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition ${sharing ? 'justify-end bg-yellow-400' : 'bg-neutral-700'}`}>
                    <span className={`h-5 w-5 rounded-full ${sharing ? 'bg-black' : 'bg-white'}`} />
                  </span>
                </button>

                <div>
                  <label htmlFor="helper-note" className={LABEL}>{t.note} <span className="font-normal text-neutral-500">{t.optional}</span></label>
                  <textarea id="helper-note" rows={2} maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t.notePlaceholder} className={FIELD} />
                </div>
              </>
            )}

            {phoneField}
            {error && <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-base font-medium leading-relaxed text-red-200">{error}</p>}
            <button type="submit" disabled={busy !== ''} className={PRIMARY_BUTTON}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : sheet === 'alert' ? null : <Phone className="h-5 w-5" />}
              {busy === 'location' ? t.waitingLoc : busy ? (sheet === 'alert' ? t.sending : t.calling) : sheet === 'alert' ? t.send : t.callMe}
            </button>
          </form>
        )}
      </div>
    </dialog>
  );
}
