import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BatteryCharging, EyeOff, Mail, MessageCircle, Wallet } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SectionHeader, { CONTAINER_CLASS, SECTION_CLASS } from '@/components/ui/SectionHeader';

export const metadata: Metadata = {
  title: 'About us | GuardianTag',
  description: 'Why we make emergency QR tags for Indian riders, and what we promise.',
  alternates: { canonical: '/about' },
};

const PROMISES = [
  {
    icon: EyeOff,
    title: 'Your number stays hidden',
    text: 'It isn’t printed on the tag or shown on the emergency page. We connect the call for you.',
  },
  {
    icon: BatteryCharging,
    title: 'Nothing to charge or install',
    text: 'It’s a printed QR code, so there’s no battery to run out. The person helping you doesn’t need an app.',
  },
  {
    icon: Wallet,
    title: 'Pay once',
    text: 'The Biker Kit is ₹499, with free delivery in India and a 1-year warranty. There’s no subscription.',
  },
];

const STEPS = [
  { title: 'They scan your tag', text: 'Any phone camera opens your emergency page. It works in English and Hindi.' },
  { title: 'They get help first', text: 'The first button calls 112. Below it are simple first-aid tips and other helplines.' },
  { title: 'They reach your family', text: 'They can ask us to connect a call to your emergency contact, or send an alert with their location.' },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-black font-sans text-white selection:bg-yellow-400 selection:text-black">
      <Navbar />

      <main>
        <section className="border-b border-white/10 pb-20 pt-32 sm:pb-28 sm:pt-44">
          <div className={CONTAINER_CLASS}>
            <div className="max-w-3xl space-y-6">
              <h1 className="text-balance text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
                When a rider can’t speak, <span className="text-yellow-400">their tag can.</span>
              </h1>
              <p className="text-lg leading-relaxed text-neutral-300 sm:text-xl">
                After a crash, a rider’s phone may be locked or broken. People stop to help, but they have no way to reach the family.
              </p>
              <p className="text-lg leading-relaxed text-neutral-400">
                You could write a phone number on your helmet, but then anyone in a parking lot can read it. We made GuardianTag so a stranger can reach your family without ever seeing their number.
              </p>
              <Link href="/products" className="inline-flex items-center gap-2 rounded-full bg-yellow-400 px-8 py-4 text-base font-bold text-black transition hover:bg-yellow-300">
                See the Biker Kit <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        <section className={SECTION_CLASS}>
          <div className={`${CONTAINER_CLASS} space-y-12`}>
            <SectionHeader align="left" eyebrow="What we promise" title="Simple, private, paid once." />
            <ul className="grid gap-5 md:grid-cols-3">
              {PROMISES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="hardware-card rounded-3xl p-7">
                  <Icon className="h-7 w-7 text-yellow-400" aria-hidden="true" />
                  <h3 className="mt-5 text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-neutral-400">{text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={SECTION_CLASS}>
          <div className={`${CONTAINER_CLASS} grid gap-12 lg:grid-cols-2 lg:gap-20`}>
            <SectionHeader align="left" eyebrow="In an emergency" title="What happens when someone scans." />
            <ol className="space-y-8">
              {STEPS.map((step, i) => (
                <li key={step.title} className="flex gap-5">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-yellow-400 text-lg font-bold text-black">{i + 1}</span>
                  <div>
                    <h3 className="text-xl font-bold">{step.title}</h3>
                    <p className="mt-1.5 text-base leading-relaxed text-neutral-400">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="py-20 sm:py-28">
          <div className={CONTAINER_CLASS}>
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-7 sm:p-12">
              <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Talk to us</h2>
              <p className="mt-3 max-w-xl text-lg leading-relaxed text-neutral-400">Questions before you buy, or need help with a tag? Send us a message.</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href="https://wa.me/918058800880" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 font-bold text-black transition hover:bg-neutral-200">
                  <MessageCircle className="h-5 w-5" aria-hidden="true" /> WhatsApp us
                </a>
                <a href="mailto:support@guardiantag.in" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/20 px-6 py-3.5 font-semibold transition hover:border-white/50">
                  <Mail className="h-5 w-5" aria-hidden="true" /> support@guardiantag.in
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
