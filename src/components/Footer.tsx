import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Mail, MessageCircle } from 'lucide-react';

const COLUMNS: { title: string; links: [label: string, href: string][] }[] = [
  {
    title: 'Shop',
    links: [
      ['Biker Kit', '/products'],
      ['How it works', '/#how-it-works'],
      ['Questions', '/#faq'],
    ],
  },
  {
    title: 'Your tag',
    links: [
      ['Activate a tag', '/register'],
      ['Owner login', '/manage'],
      ['Found a tag?', '/emergency'],
    ],
  },
  {
    title: 'Company',
    links: [
      ['About us', '/about'],
      ['Security', '/security'],
      ['Privacy', '/privacy'],
      ['Terms', '/terms'],
    ],
  },
];

const LINK = 'inline-block py-1.5 text-[15px] text-neutral-400 transition hover:text-white';

export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-black font-sans text-white">
      <div className="mx-auto max-w-7xl px-4 pb-10 pt-14 sm:px-6 sm:pt-16 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div className="space-y-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <Image src="/gt-logo.png" alt="" width={28} height={30} className="h-7 w-auto brightness-0 invert" />
              <span className="text-xl font-extrabold tracking-tight">GuardianTag</span>
            </Link>
            <p className="max-w-sm text-[15px] leading-relaxed text-neutral-400">
              Emergency QR tags for Indian riders. Anyone who finds you can reach your family in one tap, without seeing your number.
            </p>
            <ul className="space-y-1">
              <li>
                <a href="https://wa.me/918058800880" target="_blank" rel="noopener noreferrer" className={`${LINK} !inline-flex items-center gap-3`}>
                  <MessageCircle className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                  WhatsApp +91 80588 00880
                </a>
              </li>
              <li>
                <a href="mailto:support@guardiantag.in" className={`${LINK} !inline-flex items-center gap-3`}>
                  <Mail className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                  support@guardiantag.in
                </a>
              </li>
            </ul>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="mb-2 text-[15px] font-semibold text-white">{column.title}</h2>
                <ul>
                  {column.links.map(([label, href]) => (
                    <li key={href}>
                      <Link href={href} className={LINK}>{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {/* Right padding keeps the text clear of the floating WhatsApp button. */}
        <p className="mt-12 border-t border-white/10 pr-20 pt-8 text-sm text-neutral-500">© {new Date().getFullYear()} GuardianTag. Made for riders in India.</p>
      </div>
    </footer>
  );
}
