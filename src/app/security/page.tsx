import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: 'How we keep you safe | GuardianTag',
  description: 'What strangers can and can’t see when they scan your tag, and how we protect your details.',
  alternates: { canonical: '/security' },
};

// Keep these in step with EmergencyPage (what scanners see) and lib/security (login and alert limits).
const VISIBLE = ['Your tag ID, like GTB0001', 'Blood group, if you add it', 'Medical notes, if you add them', 'Bike number, if you add it'];
const HIDDEN = ['Your name', 'Your phone number', 'Your emergency contact’s name and number', 'Your address'];

const LINK = 'font-semibold text-yellow-400 underline';

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: 'How calls stay private',
    body: (
      <>
        <p>The person helping types in their own number. We ring them first, then connect them to you or your emergency contact. Neither side sees the other’s number.</p>
        <p>If they send an alert instead, they can choose to add their number and location so your family can call back and find you.</p>
      </>
    ),
  },
  {
    title: 'How we stop misuse',
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>We limit how many calls and alerts can be made from one tag, so nobody can keep ringing your family.</li>
        <li>We remove web links from alert notes, so they can’t be used for scams.</li>
        <li>Anyone who reaches a limit is told to call 112 if someone is hurt.</li>
      </ul>
    ),
  },
  {
    title: 'How your login is protected',
    body: (
      <ul className="list-disc space-y-2 pl-5">
        <li>You log in with your tag ID and a 4-digit PIN, or a code sent to your phone.</li>
        <li>We store your PIN scrambled, not as the number you typed. We’ll never ask you for it.</li>
        <li>After a few wrong tries, login is locked for a while.</li>
      </ul>
    ),
  },
  {
    title: 'If you lose a tag or sell your bike',
    body: (
      <>
        <p><Link href="/manage" className={LINK}>Log in</Link> and choose “Lost it? Pause this tag”. Anyone who scans it will see that it isn’t active, and your medical details are hidden. You can turn it back on any time.</p>
        <p>All the tags in a kit that share the same ID are paused together. If you’re selling your bike, take the tags off or message us for help.</p>
      </>
    ),
  },
  {
    title: 'Found a security problem?',
    body: <p>Please email <a href="mailto:support@guardiantag.in" className={LINK}>support@guardiantag.in</a> and give us a chance to fix it before you share it publicly.</p>,
  },
];

function Seen({ title, items, visible }: { title: string; items: string[]; visible: boolean }) {
  const Icon = visible ? Check : X;
  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 sm:p-7">
      <h2 className="text-xl font-bold">{title}</h2>
      <ul className="mt-5 space-y-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-base leading-snug text-neutral-200">
            <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${visible ? 'text-emerald-400' : 'text-red-400'}`} />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-black font-sans text-white selection:bg-yellow-400 selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-3xl px-4 pb-20 pt-32 sm:px-6 sm:pb-28 sm:pt-44">
        <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Easy to reach. Hard to misuse.</h1>
        <p className="mt-5 text-lg leading-relaxed text-neutral-400 sm:text-xl">Anyone can scan your tag, so here’s exactly what they see and how we protect the rest.</p>

        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          <Seen title="They can see" items={VISIBLE} visible />
          <Seen title="They can’t see" items={HIDDEN} visible={false} />
        </div>

        <div className="mt-14 divide-y divide-white/10 border-t border-white/10">
          {SECTIONS.map((s) => (
            <section key={s.title} className="space-y-4 py-9">
              <h2 className="text-2xl font-bold tracking-tight">{s.title}</h2>
              <div className="space-y-4 text-base leading-relaxed text-neutral-300 sm:text-lg">{s.body}</div>
            </section>
          ))}
        </div>

        <p className="border-t border-white/10 pt-8 text-base text-neutral-400">
          See also our <Link href="/privacy" className={LINK}>privacy policy</Link>.
        </p>
      </main>

      <Footer />
    </div>
  );
}
