'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Check, Download, ExternalLink, Eye, EyeOff, Loader2, LogOut, PhoneCall } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import OwnerFields, { EMPTY_DETAILS, phoneProblem, type OwnerDetails } from '@/components/OwnerFields';
import { FIELD, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '@/components/ui/fieldStyles';
import { createLockScreenCard } from '@/lib/lockScreenCard';

const CARD = 'rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7';
const CODE_FIELD = `${FIELD} py-4 text-center text-2xl font-semibold tracking-[0.4em]`;
const TEXT_BUTTON = 'cursor-pointer py-2 text-sm text-neutral-400 underline hover:text-white disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50';
const OFFLINE = 'No connection. Check your internet and try again.';

interface Account {
  qrId: string;
  tagType: string;
  paused: boolean;
  details: OwnerDetails;
}

async function post(url: string, body: unknown = {}) {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: res.ok, status: res.status, data: await res.json() };
}

function ErrorBox({ children }: { children: string }) {
  return children ? (
    <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm leading-relaxed text-red-300">{children}</p>
  ) : null;
}

function Saved({ children }: { children: string }) {
  return (
    <p role="status" className={children ? 'flex items-center gap-2 text-sm font-medium text-emerald-400' : 'sr-only'}>
      {children ? <Check className="h-4 w-4 shrink-0" /> : null}
      {children}
    </p>
  );
}

const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);

/* ---------- Log in ---------- */

function Login({ initialId, onLogin }: { initialId: string; onLogin: (account: Account) => void }) {
  const [mode, setMode] = useState<'pin' | 'code'>('pin');
  const [tagId, setTagId] = useState(initialId);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [code, setCode] = useState('');
  const [codeNotice, setCodeNotice] = useState('');
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = (channel: 'sms' | 'call') =>
    run(async () => {
      const { ok, data } = await post('/api/owner/send-otp', { qrId: tagId.trim(), channel });
      if (!ok || !data.success) return setError(data.error || 'We couldn’t send your code. Please try again.');
      setCodeNotice(data.message || 'We’ve sent your code.');
      setWait(30);
    });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'code' && !codeNotice) return sendCode('sms');
    run(async () => {
      const qrId = tagId.trim();
      const { ok, data } = await post('/api/owner/login', mode === 'pin' ? { qrId, pin, loginType: 'pin' } : { qrId, otp: code, loginType: 'otp' });
      if (!ok || !data.success) {
        setPin('');
        setCode('');
        return setError(data.error || 'We couldn’t log you in. Please try again.');
      }
      const o = data.owner;
      onLogin({
        qrId: o.qrId,
        tagType: o.tagType || 'GTB',
        paused: o.status === 'deactivated',
        details: {
          ownerName: o.ownerName || '',
          ownerPhone: o.ownerPhone || '',
          emergencyName: o.emergencyName || '',
          emergencyPhone: o.emergencyPhone || '',
          vehicleNo: o.vehicleNo || '',
          bloodGroup: o.bloodGroup || '',
          medicalNotes: o.medicalNotes || '',
        },
      });
    });
  };

  const switchMode = (next: 'pin' | 'code') => {
    setMode(next);
    setError('');
    setCode('');
    setCodeNotice('');
  };

  const waitingForCode = mode === 'code' && !codeNotice;
  return (
    <>
      <div className="mb-8 space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Log in to your tag</h1>
        <p className="text-base leading-relaxed text-neutral-400">Update your details, or pause a tag you’ve lost.</p>
      </div>

      <form onSubmit={submit} className="space-y-5">
        <div>
          <label htmlFor="tag-id" className={LABEL}>Tag ID</label>
          <input
            id="tag-id"
            value={tagId}
            onChange={(e) => {
              setTagId(e.target.value.toUpperCase());
              setError('');
              // A code belongs to one tag: a different ID needs a new code.
              setCode('');
              setCodeNotice('');
            }}
            required
            maxLength={11}
            autoCapitalize="characters"
            autoComplete="username"
            spellCheck={false}
            placeholder="GTB0001"
            aria-describedby="tag-id-help"
            className={`${FIELD} py-4 text-xl font-semibold tracking-wider`}
          />
          <p id="tag-id-help" className="mt-2 text-sm text-neutral-500">It’s printed under the QR code.</p>
        </div>

        {mode === 'pin' && (
          <div>
            <label htmlFor="pin" className={LABEL}>4-digit PIN</label>
            <div className="relative">
              <input
                id="pin"
                type={showPin ? 'text' : 'password'}
                value={pin}
                onChange={(e) => setPin(digits(e.target.value, 4))}
                required
                pattern="\d{4}"
                title="Enter your 4-digit PIN"
                inputMode="numeric"
                autoComplete="current-password"
                className={CODE_FIELD}
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="absolute inset-y-0 right-1 flex w-12 cursor-pointer items-center justify-center text-neutral-400 hover:text-white"
              >
                {showPin ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>
        )}

        {mode === 'code' && (
          <p role="status" className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm leading-relaxed text-neutral-300">
            {codeNotice || 'We’ll send a 6-digit code to the mobile number saved for this tag.'}
          </p>
        )}
        {mode === 'code' && codeNotice && (
          <div>
            <label htmlFor="code" className={LABEL}>6-digit code</label>
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(digits(e.target.value, 6))}
              required
              pattern="\d{6}"
              title="Enter the 6-digit code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              className={CODE_FIELD}
            />
          </div>
        )}

        <ErrorBox>{error}</ErrorBox>

        <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          {waitingForCode ? 'Text me a code' : 'Log in'}
          {busy ? null : <ArrowRight className="h-5 w-5" />}
        </button>

        {mode === 'code' && (
          <button type="button" disabled={busy || wait > 0 || !tagId.trim()} onClick={() => sendCode('call')} className={SECONDARY_BUTTON}>
            <PhoneCall className="h-5 w-5" />
            {wait > 0 ? `Call me with the code (${wait}s)` : 'Call me with the code'}
          </button>
        )}

        <div className="flex flex-wrap gap-x-6 pr-20">
          <button type="button" onClick={() => switchMode(mode === 'pin' ? 'code' : 'pin')} className={TEXT_BUTTON}>
            {mode === 'pin' ? 'Forgot your PIN? Get a code' : 'Use my PIN instead'}
          </button>
          {mode === 'code' && codeNotice && (
            <button type="button" disabled={busy || wait > 0} onClick={() => sendCode('sms')} className={TEXT_BUTTON}>Text me again</button>
          )}
        </div>
      </form>

      <p className="mt-8 border-t border-white/10 pt-6 text-sm text-neutral-400">
        New tag? <Link href="/register" className="font-semibold text-yellow-400 underline">Activate it first</Link>
      </p>
    </>
  );
}

/* ---------- Logged in ---------- */

function Dashboard({ account, onChange, onLogout }: { account: Account; onChange: (account: Account) => void; onLogout: () => void }) {
  const { qrId, tagType, paused, details: saved } = account;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [details, setDetails] = useState(saved);
  const [busy, setBusy] = useState<'' | 'details' | 'pin' | 'status' | 'card' | 'logout'>('');
  const [result, setResult] = useState<{ area: string; ok: boolean; text: string }>({ area: '', ok: true, text: '' });
  const [confirmPause, setConfirmPause] = useState(false);
  const [changingPin, setChangingPin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinAgain, setPinAgain] = useState('');

  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus();
  }, []);

  const changed = (Object.keys(EMPTY_DETAILS) as (keyof OwnerDetails)[]).some((k) => details[k] !== saved[k]);

  // Don't lose edits to an accidental back or refresh.
  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  const fail = (area: string, text: string) => setResult({ area, ok: false, text });
  const message = (area: string, ok: boolean) => (result.area === area && result.ok === ok ? result.text : '');

  const update = async (area: 'details' | 'pin' | 'status', body: object, success: string, then: () => void) => {
    setBusy(area);
    setResult({ area: '', ok: true, text: '' });
    try {
      const { ok, status, data } = await post('/api/owner/update', { qrId, ...body });
      if (ok && data.success) {
        then();
        setResult({ area, ok: true, text: success });
      } else {
        fail(area, status === 401 ? 'You’ve been logged out. Please log in again to make changes.' : data.error || 'We couldn’t save that. Please try again.');
      }
    } catch {
      fail(area, OFFLINE);
    } finally {
      setBusy('');
    }
  };

  const saveDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = phoneProblem(details);
    if (problem) return fail('details', problem);
    update('details', details, 'Saved. Your emergency page is up to date.', () => onChange({ ...account, details }));
  };

  // Pausing and PIN changes send the saved details, so half-finished edits above are never saved by accident.
  const setPaused = (next: boolean) =>
    update('status', { ...saved, status: next ? 'deactivated' : 'activated' }, next ? 'Your tag is paused.' : 'Your tag is working again.', () => {
      setConfirmPause(false);
      onChange({ ...account, paused: next });
    });

  const savePin = (e: React.FormEvent) => {
    e.preventDefault();
    if (pin !== pinAgain) return fail('pin', 'Those PINs don’t match.');
    update('pin', { ...saved, newPin: pin }, 'Your PIN is changed.', () => {
      setChangingPin(false);
      setPin('');
      setPinAgain('');
    });
  };

  const downloadCard = async () => {
    setBusy('card');
    setResult({ area: '', ok: true, text: '' });
    try {
      const url = URL.createObjectURL(await createLockScreenCard({ qrId, name: saved.ownerName, bloodGroup: saved.bloodGroup, medicalNotes: saved.medicalNotes }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `guardiantag-${qrId}-lock-screen.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      fail('card', 'We couldn’t make the image. Please try again.');
    } finally {
      setBusy('');
    }
  };

  const logout = async () => {
    if (changed && !window.confirm('Log out without saving your changes?')) return;
    setBusy('logout');
    try {
      const { ok } = await post('/api/owner/logout');
      if (ok) return onLogout();
      fail('logout', 'We couldn’t log you out. Please try again.');
    } catch {
      fail('logout', OFFLINE);
    }
    setBusy('');
  };

  const spinner = (area: typeof busy) => (busy === area ? <Loader2 className="h-5 w-5 animate-spin" /> : null);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-extrabold tracking-tight outline-none sm:text-4xl">Your tag</h1>
          <p className="mt-1 text-base text-neutral-400">{qrId}</p>
        </div>
        <button type="button" onClick={logout} disabled={busy !== ''} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-neutral-400 hover:text-white disabled:opacity-50">
          <LogOut className="h-4 w-4" /> Log out
        </button>
      </div>
      <ErrorBox>{message('logout', false)}</ErrorBox>

      <section aria-labelledby="status-title" className={`rounded-3xl border p-5 sm:p-7 ${paused ? 'border-yellow-400/40 bg-yellow-400/10' : 'border-emerald-500/30 bg-emerald-500/[0.07]'}`}>
        <h2 id="status-title" className="flex items-center gap-3 text-lg font-bold">
          <span aria-hidden="true" className={`h-3 w-3 rounded-full ${paused ? 'bg-yellow-400' : 'bg-emerald-400'}`} />
          {paused ? 'Paused' : 'Active'}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-300">
          {paused
            ? 'Nobody who scans this tag can see your details or reach your family.'
            : `If someone scans this tag, they can reach ${saved.emergencyName || 'your emergency contact'}.`}
        </p>
        <div className="mt-4 space-y-3">
          <Saved>{message('status', true)}</Saved>
          <ErrorBox>{message('status', false)}</ErrorBox>
          {paused ? (
            <button type="button" onClick={() => setPaused(false)} disabled={busy !== ''} className={PRIMARY_BUTTON}>{spinner('status')} Turn my tag back on</button>
          ) : confirmPause ? (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-black/40 p-4">
              <p className="text-sm leading-relaxed text-white">Pause it? All tags with the ID {qrId} will stop working in an emergency until you turn them back on.</p>
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => setConfirmPause(false)} disabled={busy !== ''} className="min-h-11 cursor-pointer rounded-full bg-white/10 px-4 text-sm font-semibold hover:bg-white/20">Keep it on</button>
                <button type="button" onClick={() => setPaused(true)} disabled={busy !== ''} className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-yellow-400 px-4 text-sm font-bold text-black hover:bg-yellow-300 disabled:opacity-60">{spinner('status')} Pause my tag</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
              <Link href={`/tag/${qrId}`} target="_blank" className="flex items-center gap-2 py-2 text-sm font-semibold text-white underline hover:text-yellow-400">
                See what a stranger sees <ExternalLink className="h-4 w-4" />
              </Link>
              <button type="button" onClick={() => setConfirmPause(true)} disabled={busy !== ''} className={TEXT_BUTTON}>Lost it? Pause this tag</button>
            </div>
          )}
        </div>
      </section>

      <form onSubmit={saveDetails} className={`${CARD} space-y-8`}>
        <OwnerFields details={details} onChange={setDetails} tagType={tagType} />
        <div className="space-y-3">
          <ErrorBox>{message('details', false)}</ErrorBox>
          <button type="submit" disabled={busy !== '' || !changed} className={PRIMARY_BUTTON}>
            {spinner('details')}
            {busy === 'details' ? 'Saving…' : 'Save changes'}
          </button>
          {changed ? null : <Saved>{message('details', true)}</Saved>}
        </div>
      </form>

      <section aria-labelledby="card-title" className={`${CARD} space-y-4`}>
        <div>
          <h2 id="card-title" className="text-lg font-bold">Lock screen card</h2>
          <p className="mt-1 text-sm leading-relaxed text-neutral-400">
            A wallpaper for your phone with your QR code, name, blood group and medical notes. Anyone who picks up your phone can see it.
          </p>
        </div>
        <ErrorBox>{message('card', false)}</ErrorBox>
        <button type="button" onClick={downloadCard} disabled={busy !== '' || changed} className={SECONDARY_BUTTON}>
          {busy === 'card' ? spinner('card') : <Download className="h-5 w-5" />}
          Download image
        </button>
        {changed && <p className="text-sm text-neutral-500">Save your changes first.</p>}
      </section>

      <section aria-labelledby="pin-title" className={`${CARD} space-y-4`}>
        <div className="flex items-center justify-between gap-4">
          <h2 id="pin-title" className="text-lg font-bold">PIN</h2>
          <button
            type="button"
            aria-expanded={changingPin}
            onClick={() => {
              setChangingPin(!changingPin);
              setPin('');
              setPinAgain('');
              setResult({ area: '', ok: true, text: '' });
            }}
            className="cursor-pointer py-2 text-sm font-semibold text-yellow-400 underline"
          >
            {changingPin ? 'Cancel' : 'Change PIN'}
          </button>
        </div>
        <Saved>{message('pin', true)}</Saved>
        {changingPin && (
          <form onSubmit={savePin} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {([['new-pin', 'New PIN', pin, setPin], ['new-pin-again', 'Type it again', pinAgain, setPinAgain]] as const).map(([id, label, value, setter]) => (
                <div key={id}>
                  <label htmlFor={id} className={LABEL}>{label}</label>
                  <input
                    id={id}
                    type="password"
                    value={value}
                    onChange={(e) => setter(digits(e.target.value, 4))}
                    required
                    pattern="\d{4}"
                    title="Enter 4 digits"
                    inputMode="numeric"
                    autoComplete="new-password"
                    className={CODE_FIELD}
                  />
                </div>
              ))}
            </div>
            <ErrorBox>{message('pin', false)}</ErrorBox>
            <button type="submit" disabled={busy !== ''} className={SECONDARY_BUTTON}>{spinner('pin')} Save new PIN</button>
          </form>
        )}
      </section>

      <p className="text-center text-sm text-neutral-400">
        Selling your bike or need help?{' '}
        <a href={`https://wa.me/918058800880?text=${encodeURIComponent(`Hi, I need help with my tag ${qrId}.`)}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-yellow-400 underline">
          Message us
        </a>
      </p>
    </div>
  );
}

function ManageFlow() {
  const searchParams = useSearchParams();
  const [account, setAccount] = useState<Account | null>(null);

  return (
    <div className="flex min-h-screen flex-col bg-black font-sans text-white selection:bg-yellow-400 selection:text-black">
      <Navbar />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pb-20 pt-28 sm:px-6 sm:pt-36">
        {account ? (
          <Dashboard account={account} onChange={setAccount} onLogout={() => setAccount(null)} />
        ) : (
          <Login initialId={(searchParams.get('id') || '').trim().toUpperCase()} onLogin={setAccount} />
        )}
      </main>
      <Footer />
    </div>
  );
}

export default function ManagePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <ManageFlow />
    </Suspense>
  );
}
