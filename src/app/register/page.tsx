'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Loader2, PhoneCall } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { FIELD, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/fieldStyles';
import { toE164, toIndianMobile } from '@/lib/phone';

type Step = 'tag' | 'details' | 'verify' | 'pin' | 'done';

const STEPS: { id: Step; label: string }[] = [
  { id: 'tag', label: 'Your tag' },
  { id: 'details', label: 'Details' },
  { id: 'verify', label: 'Verify' },
  { id: 'pin', label: 'PIN' },
];

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const HEADINGS: Record<Step, { title: string; text: string }> = {
  tag: { title: 'Activate your tag', text: 'You’ll need your tag, your phone and about two minutes.' },
  details: { title: 'Who should we call?', text: 'These details are used only if someone scans your tag.' },
  verify: { title: 'Verify your number', text: 'This makes sure alerts and calls can reach you.' },
  pin: { title: 'Choose a PIN', text: 'You’ll use it to log in and update your details.' },
  done: { title: 'Your tag is active', text: 'If someone scans it, they can now reach your family.' },
};

async function post(url: string, body: unknown) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: res.ok, data: await res.json() };
}

function RegisterFlow() {
  const searchParams = useSearchParams();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<Step>('tag');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [tagId, setTagId] = useState((searchParams.get('id') || '').trim().toUpperCase());
  const [tagType, setTagType] = useState('GTB');
  const [taken, setTaken] = useState(false);
  const [details, setDetails] = useState({ ownerName: '', ownerPhone: '', emergencyName: '', emergencyPhone: '', vehicleNo: '', bloodGroup: '', medicalNotes: '' });
  const [code, setCode] = useState('');
  const [codeNotice, setCodeNotice] = useState('');
  const [wait, setWait] = useState(0);
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [pin, setPin] = useState('');
  const [pinAgain, setPinAgain] = useState('');
  const [showPin, setShowPin] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const go = (next: Step) => {
    setError('');
    setStep(next);
    window.scrollTo({ top: 0 });
    // Tell screen readers (and keyboard users) that the step changed.
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError('No connection. Check your internet and try again.');
    } finally {
      setBusy(false);
    }
  };

  const set = (key: keyof typeof details) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setDetails((d) => ({ ...d, [key]: e.target.value }));

  const checkTag = (e: React.FormEvent) => {
    e.preventDefault();
    setTaken(false);
    run(async () => {
      const { ok, data } = await post('/api/tag/validate', { qrId: tagId.trim() });
      if (ok && data.valid) {
        setTagId(data.qrId);
        setTagType(data.tagType || 'GTB');
        go('details');
      } else if (data.isAlreadyRegistered) {
        setTaken(true);
      } else {
        setError(data.error || 'We couldn’t check that tag. Please try again.');
      }
    });
  };

  const sendCode = async (phone: string, channel: 'sms' | 'call') => {
    const { ok, data } = await post('/api/owner/send-otp', { phone, channel });
    if (!ok || !data.success) {
      setError(data.error || 'We couldn’t send your code. Please try again.');
      return false;
    }
    setCodeNotice(data.message || '');
    setWait(30);
    return true;
  };

  const saveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const owner = toIndianMobile(details.ownerPhone);
    const contact = toE164(details.emergencyPhone);
    if (!owner) return setError('Enter your 10-digit Indian mobile number.');
    if (!contact) return setError('Enter a valid number for your emergency contact.');
    if (owner === contact) return setError('Your emergency contact needs a different number from yours. In an accident, you may not be able to answer.');
    if (owner === verifiedPhone) return go('pin');
    run(async () => {
      if (await sendCode(owner, 'sms')) {
        setCode('');
        go('verify');
      }
    });
  };

  const verifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { ok, data } = await post('/api/owner/verify-otp', { phone: details.ownerPhone, otp: code });
      if (!ok || !data.success) return setError(data.error || 'That code isn’t right. Please try again.');
      setVerifiedPhone(toIndianMobile(details.ownerPhone) ?? '');
      go('pin');
    });
  };

  const activate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pin)) return setError('Your PIN needs 4 digits.');
    if (pin !== pinAgain) return setError('Those PINs don’t match.');
    run(async () => {
      const { ok, data } = await post('/api/tag/register', { qrId: tagId, pin, ...details });
      if (ok && data.success) go('done');
      else setError(data.error || 'We couldn’t activate your tag. Please try again.');
    });
  };

  const current = STEPS.findIndex((s) => s.id === step);
  const heading = HEADINGS[step];
  const errorBox = error && (
    <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm leading-relaxed text-red-300">
      {error}
    </p>
  );
  const back = (to: Step) => (
    <button type="button" onClick={() => go(to)} className="mx-auto flex cursor-pointer items-center gap-2 py-2 text-sm font-medium text-neutral-400 transition hover:text-white">
      <ArrowLeft className="h-4 w-4" /> Back
    </button>
  );
  const spinner = <Loader2 className="h-5 w-5 animate-spin" />;

  return (
    <div className="flex min-h-screen flex-col bg-black font-sans text-white selection:bg-yellow-400 selection:text-black">
      <Navbar />

      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        {current >= 0 && (
          <ol className="mb-10 grid grid-cols-4 gap-2" aria-label="Progress">
            {STEPS.map((s, i) => (
              <li key={s.id} aria-current={i === current ? 'step' : undefined}>
                <span className={`block h-1 rounded-full transition-colors ${i <= current ? 'bg-yellow-400' : 'bg-white/15'}`} />
                <span className={`mt-2 block text-xs sm:text-sm ${i === current ? 'font-semibold text-white' : 'text-neutral-500'}`}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}

        {step === 'done' && (
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-yellow-400 text-black">
            <Check className="h-8 w-8" strokeWidth={3} />
          </div>
        )}
        <div className={`mb-8 space-y-2 ${step === 'done' ? 'text-center' : ''}`}>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold tracking-tight outline-none sm:text-4xl">{heading.title}</h1>
          <p className="text-base leading-relaxed text-neutral-400">{heading.text}</p>
        </div>

        {step === 'tag' && (
          <form onSubmit={checkTag} className="space-y-5">
            <div>
              <label htmlFor="tag-id" className={LABEL}>Tag ID</label>
              <input
                id="tag-id"
                value={tagId}
                onChange={(e) => {
                  setTagId(e.target.value.toUpperCase());
                  setTaken(false);
                  setError('');
                }}
                required
                maxLength={11}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                placeholder="GTB0001"
                aria-describedby="tag-id-help"
                className={`${FIELD} py-4 text-xl font-semibold tracking-wider`}
              />
              <p id="tag-id-help" className="mt-2 text-sm text-neutral-500">It’s printed under the QR code. Or scan the tag with your camera to fill it in.</p>
            </div>
            {errorBox}
            {taken && (
              <div role="alert" className="space-y-3 rounded-2xl border border-yellow-400/30 bg-yellow-400/10 p-5">
                <p className="font-semibold text-white">{tagId} is already active</p>
                <p className="text-sm leading-relaxed text-neutral-300">If it’s yours, log in to change your details. If you just bought it, message us and we’ll sort it out.</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                  <Link href="/manage" className="text-yellow-400 underline">Log in</Link>
                  <a href={`https://wa.me/918058800880?text=${encodeURIComponent(`Hi, my tag ${tagId} says it's already active.`)}`} target="_blank" rel="noopener noreferrer" className="text-yellow-400 underline">
                    Message us
                  </a>
                </div>
              </div>
            )}
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
              {busy ? spinner : null}
              {busy ? 'Checking…' : 'Continue'}
              {busy ? null : <ArrowRight className="h-5 w-5" />}
            </button>
          </form>
        )}

        {step === 'details' && (
          <form onSubmit={saveDetails} className="space-y-8">
            <fieldset className="space-y-4">
              <legend className="mb-4 text-lg font-bold">You</legend>
              <div>
                <label htmlFor="owner-name" className={LABEL}>Full name</label>
                <input id="owner-name" value={details.ownerName} onChange={set('ownerName')} required maxLength={100} autoComplete="name" className={FIELD} />
              </div>
              <div>
                <label htmlFor="owner-phone" className={LABEL}>Mobile number</label>
                <input id="owner-phone" type="tel" inputMode="tel" value={details.ownerPhone} onChange={set('ownerPhone')} required maxLength={17} autoComplete="tel" placeholder="98765 43210" aria-describedby="owner-phone-help" className={FIELD} />
                <p id="owner-phone-help" className="mt-2 text-sm text-neutral-500">Never shown to anyone who scans your tag.</p>
              </div>
            </fieldset>

            <fieldset className="space-y-4 border-t border-white/10 pt-7">
              <legend className="float-left mb-4 w-full text-lg font-bold">Emergency contact</legend>
              <div className="clear-both">
                <label htmlFor="contact-name" className={LABEL}>Their name</label>
                <input id="contact-name" value={details.emergencyName} onChange={set('emergencyName')} required maxLength={100} autoComplete="off" placeholder="e.g. Priya (sister)" className={FIELD} />
              </div>
              <div>
                <label htmlFor="contact-phone" className={LABEL}>Their mobile number</label>
                <input id="contact-phone" type="tel" inputMode="tel" value={details.emergencyPhone} onChange={set('emergencyPhone')} required maxLength={17} autoComplete="off" className={FIELD} />
              </div>
            </fieldset>

            <fieldset className="space-y-4 border-t border-white/10 pt-7">
              <legend className="float-left mb-1 w-full text-lg font-bold">
                For first responders <span className="text-sm font-normal text-neutral-500">(optional)</span>
              </legend>
              <p className="clear-both text-sm text-neutral-400">Anyone who scans your tag can see these.</p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="blood" className={LABEL}>Blood group</label>
                  <select id="blood" value={details.bloodGroup} onChange={set('bloodGroup')} className={FIELD}>
                    <option value="">Not sure</option>
                    {BLOOD_GROUPS.map((b) => <option key={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="vehicle" className={LABEL}>{tagType === 'GTB' ? 'Bike number' : 'Item'}</label>
                  <input id="vehicle" value={details.vehicleNo} onChange={set('vehicleNo')} maxLength={60} autoComplete="off" placeholder={tagType === 'GTB' ? 'RJ 14 AB 1234' : ''} className={FIELD} />
                </div>
              </div>
              <div>
                <label htmlFor="medical" className={LABEL}>Medical notes</label>
                <textarea id="medical" rows={2} value={details.medicalNotes} onChange={set('medicalNotes')} maxLength={500} placeholder="Allergies, conditions or medicines" className={FIELD} />
              </div>
            </fieldset>

            {errorBox}
            <div className="space-y-3">
              <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
                {busy ? spinner : null}
                {busy ? 'Sending your code…' : 'Continue'}
                {busy ? null : <ArrowRight className="h-5 w-5" />}
              </button>
              {back('tag')}
            </div>
          </form>
        )}

        {step === 'verify' && (
          <form onSubmit={verifyCode} className="space-y-5">
            <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm leading-relaxed text-neutral-300">{codeNotice}</p>
            <div>
              <label htmlFor="code" className={LABEL}>6-digit code</label>
              <input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                required
                pattern="\d{6}"
                title="Enter the 6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                className={`${FIELD} py-4 text-center text-2xl font-semibold tracking-[0.4em]`}
              />
            </div>
            {errorBox}
            <button type="submit" disabled={busy || code.length !== 6} className={PRIMARY_BUTTON}>
              {busy ? spinner : null}
              Verify
            </button>
            <button
              type="button"
              disabled={busy || wait > 0}
              onClick={() => run(async () => { await sendCode(details.ownerPhone, 'call'); })}
              className={SECONDARY_BUTTON}
            >
              <PhoneCall className="h-5 w-5" />
              {wait > 0 ? `Call me with the code (${wait}s)` : 'Call me with the code'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => go('details')} className="cursor-pointer py-2 text-neutral-400 underline hover:text-white">Change number</button>
              <button
                type="button"
                disabled={busy || wait > 0}
                onClick={() => run(async () => { await sendCode(details.ownerPhone, 'sms'); })}
                className="cursor-pointer py-2 text-neutral-400 underline hover:text-white disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
              >
                Text me again
              </button>
            </div>
          </form>
        )}

        {step === 'pin' && (
          <form onSubmit={activate} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              {([['pin', '4-digit PIN', pin, setPin], ['pin-again', 'Type it again', pinAgain, setPinAgain]] as const).map(([id, label, value, setter]) => (
                <div key={id}>
                  <label htmlFor={id} className={LABEL}>{label}</label>
                  <input
                    id={id}
                    type={showPin ? 'text' : 'password'}
                    value={value}
                    onChange={(e) => setter(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    required
                    inputMode="numeric"
                    autoComplete="new-password"
                    className={`${FIELD} py-4 text-center text-2xl font-semibold tracking-[0.4em]`}
                  />
                </div>
              ))}
            </div>
            <button type="button" onClick={() => setShowPin(!showPin)} aria-pressed={showPin} className="flex cursor-pointer items-center gap-2 text-sm text-neutral-400 hover:text-white">
              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showPin ? 'Hide PIN' : 'Show PIN'}
            </button>

            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-bold">Check these are right</h2>
                <button type="button" onClick={() => go('details')} className="cursor-pointer text-sm font-semibold text-yellow-400 underline">Edit</button>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div><dt className="text-neutral-500">Tag</dt><dd className="font-medium">{tagId}</dd></div>
                <div><dt className="text-neutral-500">You</dt><dd className="font-medium">{details.ownerName}, {details.ownerPhone}</dd></div>
                <div><dt className="text-neutral-500">We’ll call in an emergency</dt><dd className="font-medium">{details.emergencyName}, {details.emergencyPhone}</dd></div>
              </dl>
            </div>

            {errorBox}
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
              {busy ? spinner : null}
              {busy ? 'Activating…' : 'Activate my tag'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="space-y-6">
            <ol className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-sm leading-relaxed text-neutral-300">
              <li><strong className="block text-base text-white">1. Stick it on</strong>Put it on the back of your helmet, on a clean, dry surface.</li>
              <li><strong className="block text-base text-white">2. Scan it once</strong>See what a stranger would see, and check it looks right.</li>
              <li><strong className="block text-base text-white">3. Tell {details.emergencyName || 'your contact'}</strong>Let them know they may get a call from an unknown number.</li>
            </ol>
            <Link href={`/tag/${tagId}`} className={PRIMARY_BUTTON}>See my emergency page</Link>
            <Link href="/manage" className={SECONDARY_BUTTON}>Manage my tag</Link>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <RegisterFlow />
    </Suspense>
  );
}
