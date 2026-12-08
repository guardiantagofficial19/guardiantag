'use client';

import React, { useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronRight, HeartPulse, MapPin, Phone, Users } from 'lucide-react';
import ContactSheet, { type Sheet } from './ContactSheet';
import { TEXT, type Lang } from './text';

export interface ScannedTag {
  /** 'unavailable' = our lookup failed, so the tag may well be active. */
  state: 'active' | 'inactive' | 'unavailable';
  id: string;
  type: string;
  hasOwner: boolean;
  hasContact: boolean;
  vehicleNo?: string;
  bloodGroup?: string;
  medicalNotes?: string;
}

const HELPLINES: Record<string, number[]> = {
  GTB: [108, 1033, 100, 101, 1091, 1098],
  GTK: [1098, 108, 100, 1091, 101, 1033],
  GTT: [108, 100, 1033, 1091, 101, 1098],
  GTU: [108, 100, 101, 1033, 1091, 1098],
};

const noSubscribe = () => () => {};
const phoneLang = (): Lang => (navigator.language.toLowerCase().startsWith('hi') ? 'hi' : 'en');

/** What a stranger sees after scanning a tag. Order matters: 112 first, then family, then everything else. */
export default function EmergencyPage({ tag, children }: { tag: ScannedTag | null; children?: React.ReactNode }) {
  const detected = useSyncExternalStore(noSubscribe, phoneLang, () => 'en' as Lang);
  const [picked, setPicked] = useState<Lang | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const lang = picked ?? detected;
  const t = TEXT[lang];
  const type = tag?.type ?? 'GTU';
  const reachable = tag !== null && tag.state !== 'inactive' && (tag.hasOwner || tag.hasContact);
  const hasMedical = tag?.bloodGroup || tag?.medicalNotes || tag?.vehicleNo;

  const action = (kind: Sheet, Icon: typeof Phone, title: string, sub: string, primary = false) => (
    <button
      type="button"
      onClick={() => setSheet(kind)}
      className={`flex w-full cursor-pointer items-center gap-4 rounded-2xl p-4 text-left transition ${primary ? 'bg-yellow-400 text-black hover:bg-yellow-300' : 'border border-white/15 bg-white/[0.04] hover:border-white/40'}`}
    >
      <Icon className={`h-7 w-7 shrink-0 ${primary ? '' : 'text-yellow-400'}`} aria-hidden="true" />
      <span className="flex-1">
        <span className="block text-lg font-bold leading-tight">{title}</span>
        <span className={`mt-0.5 block text-sm ${primary ? 'text-black/70' : 'text-neutral-400'}`}>{sub}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 opacity-60" aria-hidden="true" />
    </button>
  );

  return (
    <div lang={lang} className="min-h-screen bg-black font-sans text-white">
      <div className="mx-auto max-w-lg space-y-8 px-4 pb-12 pt-4">
        <header className="flex items-center justify-between">
          <Link href="/" className="flex min-h-11 items-center gap-2.5">
            <Image src="/gt-logo.png" alt="" width={24} height={26} className="h-6 w-auto brightness-0 invert" />
            <span className="font-bold">GuardianTag</span>
          </Link>
          <div role="group" aria-label="Language / भाषा" className="flex rounded-full border border-white/15 p-1">
            {(['en', 'hi'] as const).map((l) => (
              <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setPicked(l)} className={`min-h-9 cursor-pointer rounded-full px-4 text-sm font-semibold ${lang === l ? 'bg-white text-black' : 'text-neutral-400'}`}>
                {l === 'en' ? 'English' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </header>

        <main className="space-y-8">
          <div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight">{tag?.state === 'inactive' ? t.inactiveTitle : t.title}</h1>
            {tag && <p className="mt-1.5 break-words text-base text-neutral-400">{tag.id} · {t.types[type] ?? t.types.GTU}</p>}
            {tag?.state === 'inactive' && <p className="mt-3 text-base leading-relaxed text-neutral-300">{t.inactive}</p>}
          </div>

          <a href="tel:112" className="flex items-center gap-4 rounded-3xl bg-red-600 p-5 text-white transition hover:bg-red-500">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white text-red-600"><Phone className="h-7 w-7" fill="currentColor" aria-hidden="true" /></span>
            <span>
              <span className="block text-sm font-semibold">{t.hurt}</span>
              <span className="block text-2xl font-extrabold leading-tight">{t.call112}</span>
              <span className="mt-1 block text-sm leading-snug">{t.call112Sub}</span>
            </span>
          </a>

          {children}

          {tag?.state === 'unavailable' && (
            <div role="status" className="space-y-2 rounded-2xl border border-yellow-400/40 bg-yellow-400/10 p-4">
              <p className="font-bold">{t.offlineTitle}</p>
              <p className="text-sm leading-relaxed text-neutral-200">{t.offline}</p>
              <button type="button" onClick={() => window.location.reload()} className="min-h-11 cursor-pointer font-semibold text-yellow-400 underline">{t.retry}</button>
            </div>
          )}

          {reachable && (
            <section aria-labelledby="reach-title" className="space-y-3">
              <div>
                <h2 id="reach-title" className="text-xl font-bold">{t.reach}</h2>
                <p className="text-sm text-neutral-400">{t.reachSub}</p>
              </div>
              {tag.hasContact && action('contact', Users, t.callContact, t.callContactSub, true)}
              {action('alert', MapPin, t.sendAlert, t.sendAlertSub)}
              {tag.hasOwner && action('owner', Phone, t.callOwner, t.callOwnerSub)}
            </section>
          )}

          {tag && hasMedical && (
            <section aria-labelledby="medical-title" className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <h2 id="medical-title" className="flex items-center gap-2.5 text-xl font-bold"><HeartPulse className="h-6 w-6 text-red-500" aria-hidden="true" /> {t.medical}</h2>
              <dl className="mt-4 space-y-4">
                {tag.bloodGroup && <div><dt className="text-sm text-neutral-400">{t.blood}</dt><dd className="text-3xl font-extrabold">{tag.bloodGroup}</dd></div>}
                {tag.medicalNotes && <div><dt className="text-sm text-neutral-400">{t.notes}</dt><dd className="whitespace-pre-line break-words text-lg font-medium leading-snug">{tag.medicalNotes}</dd></div>}
                {tag.vehicleNo && <div><dt className="text-sm text-neutral-400">{type === 'GTB' ? t.bike : t.item}</dt><dd className="break-words text-lg font-medium">{tag.vehicleNo}</dd></div>}
              </dl>
            </section>
          )}

          <section aria-labelledby="aid-title">
            <h2 id="aid-title" className="text-xl font-bold">{t.firstAid}</h2>
            <ul className="mt-3 space-y-2.5">
              {[...(type === 'GTB' ? t.firstAidBiker : []), ...t.firstAidAll].map((tip) => (
                <li key={tip} className="flex gap-3 text-base leading-snug text-neutral-200">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-yellow-400" />
                  {tip}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm leading-relaxed text-neutral-400">{t.law}</p>
          </section>

          <section aria-labelledby="lines-title">
            <h2 id="lines-title" className="text-xl font-bold">{t.helplines}</h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(HELPLINES[type] ?? HELPLINES.GTU).map((n) => (
                <a key={n} href={`tel:${n}`} className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 transition hover:border-white/40">
                  <span className="block text-xl font-extrabold tabular-nums">{n}</span>
                  <span className="block text-sm text-neutral-400">{t.lines[n]}</span>
                </a>
              ))}
            </div>
          </section>
        </main>

        <footer className="flex flex-wrap items-center gap-x-4 border-t border-white/10 pt-5 text-sm text-neutral-400">
          <span>{t.yourTag}</span>
          <Link href={tag ? `/manage?id=${encodeURIComponent(tag.id)}` : '/manage'} className="py-2 font-semibold text-white underline">{t.login}</Link>
          {tag?.state === 'inactive' && <Link href={`/register?id=${encodeURIComponent(tag.id)}`} className="py-2 font-semibold text-white underline">{t.activate}</Link>}
        </footer>
      </div>

      {sheet && tag && <ContactSheet key={sheet} sheet={sheet} tagId={tag.id} tagType={type} t={t} onClose={() => setSheet(null)} />}
    </div>
  );
}
