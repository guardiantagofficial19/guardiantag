'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, BadgeCheck, MessageCircle, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import FAQ from '@/components/FAQ';
import PhysicalTag3D from '@/components/cinematic/PhysicalTag3D';
import CheckoutDrawer from '@/components/products/CheckoutDrawer';
import SectionHeader, { CONTAINER_CLASS, SECTION_CLASS } from '@/components/ui/SectionHeader';

type TagType = 'GTB' | 'GTK' | 'GTT' | 'GTU';

interface Product {
  id: TagType;
  name: string;
  priceNum: number;
  /** Only set when a "compare at" price is saved in the Store Manager. */
  comparePriceNum?: number;
  imageUrl?: string;
  description: string;
  features: string[];
  isComingSoon: boolean;
  stock?: number;
}

// Shown until the live catalogue loads, or if the database can't be reached.
const DEFAULT_CATALOG: Product[] = [
  {
    id: 'GTB',
    name: 'Biker Kit',
    priceNum: 499,
    isComingSoon: false,
    description:
      'Everything a rider needs to be reachable in an emergency. Anyone who finds you can scan a code with their phone camera and call your emergency contact, without seeing your number.',
    features: [
      '4x QR stickers (including small helmet and bike stickers)',
      '2x QR key rings (for your bike keys and house keys)',
      '1x PVC emergency card (for your wallet)',
      '1x Pin badge (for your riding jacket or bag)',
    ],
  },
  { id: 'GTK', name: 'Kids Tag', priceNum: 499, isComingSoon: true, description: '', features: [] },
  { id: 'GTT', name: 'Traveller Tag', priceNum: 499, isComingSoon: true, description: '', features: [] },
  { id: 'GTU', name: 'Universal Decal', priceNum: 499, isComingSoon: true, description: '', features: [] },
];

const COMING_SOON: Record<TagType, string> = {
  GTB: 'For riders and their bikes',
  GTK: 'For children and school bags',
  GTT: 'For luggage and travel bags',
  GTU: 'For cars, laptops and everyday things',
};

const KIT: { qty: number; name: string; use: string; photo?: string }[] = [
  { qty: 4, name: 'QR stickers', use: 'For helmet and bike', photo: '/biker-tags/small-sticker.png' },
  { qty: 2, name: 'Key rings', use: 'Bike and house keys', photo: '/biker-tags/keychain-tag.png' },
  { qty: 1, name: 'PVC card', use: 'Wallet or phone cover', photo: '/biker-tags/pvc-helmet-tag.png' },
  { qty: 1, name: 'Pin badge', use: 'Jacket or bag' },
];

const PHOTOS = [
  { id: 'sticker', label: 'Sticker', src: '/biker-tags/small-sticker.png' },
  { id: 'keyring', label: 'Key ring', src: '/biker-tags/keychain-tag.png' },
  { id: 'card', label: 'PVC card', src: '/biker-tags/pvc-helmet-tag.png' },
];

const STEPS = [
  { title: 'Activate it', text: 'Scan your tag, verify your mobile number and add an emergency contact. It takes about two minutes.' },
  { title: 'Stick it on', text: 'Put the stickers on your helmet and bike, and the rings on your keys. Use a clean, dry surface.' },
  { title: 'Ride', text: 'If something happens, anyone can scan the tag and call your family. Your number stays hidden.' },
];

const PROMISES = [
  { icon: Truck, title: 'Free delivery across India', text: 'Packed in 24–48 hours, with you in 3–5 business days.' },
  { icon: ShieldCheck, title: '1-year warranty', text: 'If it fades, peels or stops scanning in normal use, we replace it free.' },
  { icon: BadgeCheck, title: 'No subscription', text: 'Pay once. Your emergency page stays online.' },
];

function KitGrid() {
  return (
    <ul className="grid h-full w-full grid-cols-2 gap-3 sm:gap-4">
      {KIT.map((item) => (
        <li key={item.name} className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/40 p-3 text-center sm:p-5">
          <div className="flex h-[68px] w-full items-center justify-center sm:h-32">
            {item.photo ? (
              <Image src={item.photo} alt="" width={240} height={240} sizes="160px" loading="eager" className="max-h-full w-auto object-contain" />
            ) : (
              <span className="flex h-[68px] w-[68px] items-center justify-center rounded-full border-2 border-yellow-400 bg-black sm:h-24 sm:w-24">
                <Image src="/gt-logo.png" alt="" width={48} height={52} className="h-9 w-auto brightness-0 invert sm:h-11" />
              </span>
            )}
          </div>
          <p className="mt-2 text-sm font-semibold text-white sm:mt-3 sm:text-base">
            <span className="text-yellow-400">{item.qty} ×</span> {item.name}
          </p>
          <p className="text-xs text-neutral-400 sm:text-sm">{item.use}</p>
        </li>
      ))}
    </ul>
  );
}

function Gallery({ product }: { product: Product }) {
  const [view, setView] = useState('kit');

  // Other products use the photo uploaded in the Store Manager, or a drawn tag until there is one.
  if (product.id !== 'GTB') {
    return (
      <div className="hardware-card flex aspect-square items-center justify-center rounded-3xl p-8">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- arbitrary image_url from the DB; next/image would need remotePatterns for every host
          <img src={product.imageUrl} alt={product.name} className="max-h-full max-w-full object-contain" />
        ) : (
          <PhysicalTag3D size="lg" tagType={product.id} serial={`${product.id}0001`} />
        )}
      </div>
    );
  }

  const photo = PHOTOS.find((p) => p.id === view);
  const thumb = (active: boolean) =>
    `flex aspect-square cursor-pointer items-center justify-center rounded-2xl border p-2 transition ${
      active ? 'border-yellow-400 bg-yellow-400/10' : 'border-white/10 bg-neutral-950 hover:border-white/30'
    }`;

  return (
    <div className="space-y-4">
      <div className="hardware-card flex aspect-square items-center justify-center rounded-3xl p-4 sm:p-6">
        {photo ? (
          <Image
            key={photo.id}
            src={photo.src}
            alt={`GuardianTag Biker Kit: ${photo.label.toLowerCase()}`}
            width={650}
            height={650}
            sizes="(min-width: 1024px) 560px, 90vw"
            className="max-h-[85%] w-auto object-contain"
          />
        ) : (
          <KitGrid />
        )}
      </div>
      <div className="grid grid-cols-4 gap-3" role="group" aria-label="Product photos">
        <button type="button" onClick={() => setView('kit')} aria-pressed={view === 'kit'} className={thumb(view === 'kit')}>
          <span className="text-center text-xs font-semibold leading-tight text-white sm:text-sm">Full kit</span>
        </button>
        {PHOTOS.map((p) => (
          <button key={p.id} type="button" onClick={() => setView(p.id)} aria-pressed={view === p.id} aria-label={`Show ${p.label.toLowerCase()}`} className={thumb(view === p.id)}>
            <Image src={p.src} alt="" width={120} height={120} sizes="120px" className="max-h-full w-auto object-contain" />
          </button>
        ))}
      </div>
    </div>
  );
}

function ProductsContent() {
  const searchParams = useSearchParams();
  const [catalog, setCatalog] = useState<Product[]>(DEFAULT_CATALOG);
  const [chosen, setChosen] = useState<TagType | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [checkoutOpen, setCheckoutOpen] = useState(() => ['1', 'true'].includes(searchParams.get('checkout') ?? ''));

  useEffect(() => {
    fetch('/api/products')
      .then((res) => res.json())
      .then((data) => {
        if (data.success && Array.isArray(data.products) && data.products.length > 0) setCatalog(data.products);
      })
      .catch(() => {
        // Keep showing the built-in catalogue.
      });
  }, []);

  const available = catalog.filter((p) => !p.isComingSoon);
  const upcoming = catalog.filter((p) => p.isComingSoon);
  const wanted = chosen ?? searchParams.get('model')?.toUpperCase();
  const product = available.find((p) => p.id === wanted) ?? available[0] ?? catalog.find((p) => p.id === 'GTB') ?? catalog[0];

  const soldOut = product.stock === 0;
  const canBuy = !product.isComingSoon && !soldOut;
  const maxQuantity = Math.max(1, Math.min(10, product.stock ?? 10));
  const qty = Math.min(quantity, maxQuantity);
  const total = product.priceNum * qty;
  const onSale = product.comparePriceNum && product.comparePriceNum > product.priceNum ? product.comparePriceNum : null;
  const buyLabel = product.isComingSoon ? 'Coming soon' : soldOut ? 'Sold out' : 'Buy now';

  const whatsappHref = `https://wa.me/918058800880?text=${encodeURIComponent(
    canBuy ? `Hi GuardianTag, I'd like to order ${qty} × ${product.name} (₹${total}).` : `Hi GuardianTag, please tell me when ${product.name} is available.`
  )}`;

  return (
    <div className="min-h-screen bg-black font-sans text-white selection:bg-yellow-400 selection:text-black">
      <Navbar />

      <main className="pb-20 lg:pb-0">
        <section className={`${CONTAINER_CLASS} pb-16 pt-28 sm:pb-24 sm:pt-32`}>
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-16">
            <Gallery product={product} />

            <div className="space-y-8 lg:sticky lg:top-28">
              <div className="space-y-4">
                <p className="text-sm font-semibold text-yellow-400">{COMING_SOON[product.id]}</p>
                <h1 className="text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">{product.name}</h1>
                {product.description && <p className="text-base leading-relaxed text-neutral-400 sm:text-lg">{product.description}</p>}
              </div>

              {available.length > 1 && (
                <div className="flex flex-wrap gap-2" role="group" aria-label="Choose a product">
                  {available.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={p.id === product.id}
                      onClick={() => setChosen(p.id)}
                      className={`cursor-pointer rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                        p.id === product.id ? 'border-yellow-400 bg-yellow-400/10 text-white' : 'border-white/15 text-neutral-400 hover:border-white/40 hover:text-white'
                      }`}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-end justify-between gap-5 border-y border-white/10 py-6">
                <div>
                  <p className="flex items-baseline gap-3">
                    <span className="text-4xl font-extrabold tabular-nums">₹{product.priceNum}</span>
                    {onSale && (
                      <s className="text-lg text-neutral-500">
                        <span className="sr-only">Was </span>₹{onSale}
                      </s>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-neutral-400">One-time price. Delivery included.</p>
                </div>

                {canBuy && (
                  <div className="flex items-center rounded-full border border-white/15 p-1" role="group" aria-label="Quantity">
                    <button
                      type="button"
                      aria-label="Fewer"
                      disabled={qty <= 1}
                      onClick={() => setQuantity(qty - 1)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span aria-live="polite" className="w-9 text-center text-base font-semibold tabular-nums">{qty}</span>
                    <button
                      type="button"
                      aria-label="More"
                      disabled={qty >= maxQuantity}
                      onClick={() => setQuantity(qty + 1)}
                      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => setCheckoutOpen(true)}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-yellow-400 px-8 py-4 text-base font-bold text-black shadow-lg shadow-yellow-500/20 transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-neutral-500 disabled:shadow-none"
                >
                  {canBuy && qty > 1 ? `${buyLabel} · ₹${total}` : buyLabel}
                  {canBuy && <ArrowRight className="h-5 w-5" />}
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 px-8 py-4 text-base font-semibold text-white transition hover:border-white/40 hover:bg-white/5"
                >
                  <MessageCircle className="h-5 w-5 text-[#25D366]" />
                  {canBuy ? 'Order on WhatsApp' : 'Ask us on WhatsApp'}
                </a>
                {canBuy && <p className="text-center text-sm text-neutral-500">No payment now. We confirm your order on WhatsApp first.</p>}
              </div>

              <ul className="space-y-5">
                {PROMISES.map((p) => (
                  <li key={p.title} className="flex gap-4">
                    <p.icon className="mt-0.5 h-5 w-5 shrink-0 text-yellow-400" />
                    <div>
                      <p className="font-semibold text-white">{p.title}</p>
                      <p className="text-sm leading-relaxed text-neutral-400">{p.text}</p>
                    </div>
                  </li>
                ))}
              </ul>

              {product.id !== 'GTB' && product.features.length > 0 && (
                <ul className="list-disc space-y-1.5 pl-5 text-sm text-neutral-300">
                  {product.features.map((f) => <li key={f}>{f}</li>)}
                </ul>
              )}
            </div>
          </div>
        </section>

        <section className={`${SECTION_CLASS} border-t`}>
          <div className={`${CONTAINER_CLASS} space-y-14`}>
            <SectionHeader eyebrow="Getting started" title="Set up in minutes." muted="Then forget about it." />
            <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title} className="hardware-card rounded-2xl p-6 sm:p-7">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-yellow-400 text-base font-bold text-black">{i + 1}</span>
                  <h3 className="mt-5 text-lg font-bold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-400">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {upcoming.length > 0 && available.length > 0 && (
          <section className={SECTION_CLASS}>
            <div className={`${CONTAINER_CLASS} space-y-12`}>
              <SectionHeader eyebrow="Coming soon" title="More tags on the way." />
              <ul className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                {upcoming.map((p) => (
                  <li key={p.id} className="rounded-2xl border border-dashed border-white/15 p-6 text-center">
                    <h3 className="text-lg font-bold text-neutral-200">{p.name}</h3>
                    <p className="mt-1 text-sm text-neutral-500">{COMING_SOON[p.id]}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <FAQ />
      </main>

      {/* Phones: the buy button stays within reach */}
      {canBuy && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-white/10 bg-black/90 py-3 pl-4 pr-24 backdrop-blur pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          <div className="min-w-0">
            <p className="truncate text-sm text-neutral-400">{product.name}</p>
            <p className="text-lg font-bold tabular-nums leading-tight">₹{total}</p>
          </div>
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className="ml-auto cursor-pointer rounded-full bg-yellow-400 px-7 py-3 font-bold text-black transition hover:bg-yellow-300"
          >
            Buy now
          </button>
        </div>
      )}

      {checkoutOpen && canBuy && <CheckoutDrawer product={product} quantity={qty} onClose={() => setCheckoutOpen(false)} />}

      <Footer />
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-black" />}>
      <ProductsContent />
    </Suspense>
  );
}
