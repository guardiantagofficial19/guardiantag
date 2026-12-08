'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Phone } from 'lucide-react';
import FindTagForm from '@/components/emergency/FindTagForm';
import { findTagId } from '@/lib/tagId';

export default function ScanPage() {
  const router = useRouter();
  const [message, setMessage] = useState('');

  useEffect(() => {
    let stopped = false;
    let stop = () => {};

    (async () => {
      try {
        const { Html5QrcodeScanner } = await import('html5-qrcode');
        if (stopped) return;
        const scanner = new Html5QrcodeScanner('qr-reader', { fps: 10, qrbox: { width: 220, height: 220 }, aspectRatio: 1, showTorchButtonIfSupported: true }, false);
        stop = () => void scanner.clear().catch(() => {});
        scanner.render(
          (text) => {
            const id = findTagId(text);
            if (id) router.push(`/tag/${id}`);
            else setMessage('That QR code doesn’t have a tag ID in it. Type the ID printed under it instead.');
          },
          () => {}
        );
      } catch {
        setMessage('We couldn’t open the camera. Type the tag ID instead.');
      }
    })();

    return () => {
      stopped = true;
      stop();
    };
  }, [router]);

  return (
    <div className="min-h-screen bg-black font-sans text-white">
      <div className="mx-auto max-w-lg space-y-6 px-4 pb-12 pt-4">
        <Link href="/" className="flex min-h-11 items-center gap-2.5">
          <Image src="/gt-logo.png" alt="" width={24} height={26} className="h-6 w-auto brightness-0 invert" />
          <span className="font-bold">GuardianTag</span>
        </Link>

        <main className="space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight">Scan a tag</h1>
            <p className="mt-1.5 text-base text-neutral-400">Point your camera at the QR code. The emergency page opens by itself.</p>
          </div>
          <a href="tel:112" className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-red-600 px-5 font-bold hover:bg-red-500">
            <Phone className="h-5 w-5" aria-hidden="true" /> Someone’s hurt? Call 112
          </a>
          {/* The library draws its own light-themed controls in here. */}
          <div id="qr-reader" className="overflow-hidden rounded-3xl bg-white text-black [&_button]:my-1 [&_button]:min-h-11 [&_button]:rounded-full [&_button]:bg-black [&_button]:px-5 [&_button]:font-semibold [&_button]:text-white" />
          {message && <p role="alert" className="rounded-xl border border-yellow-400/40 bg-yellow-400/10 px-4 py-3 text-base leading-relaxed">{message}</p>}
          <FindTagForm showScanLink={false} />
        </main>
      </div>
    </div>
  );
}
