'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, MessageCircle, X } from 'lucide-react';
import { FIELD, LABEL, PRIMARY_BUTTON } from '@/components/ui/fieldStyles';

interface Discount {
  code: string;
  discountType: string;
  value: number;
}

interface PlacedOrder {
  orderNo: string;
  totalRupees: number;
  whatsappUrl: string;
}

/** Mirrors the server's calculation (/api/orders), which always has the final say on price. */
function discountRupees(d: Discount | null, subtotal: number): number {
  if (!d) return 0;
  if (d.discountType === 'percentage') return Math.min(subtotal, Math.round((subtotal * d.value) / 100));
  if (d.discountType === 'fixed_amount') return Math.min(subtotal, Math.round(d.value / 100));
  return 0;
}

export default function CheckoutDrawer({
  product,
  quantity,
  onClose,
}: {
  product: { id: string; name: string; priceNum: number };
  quantity: number;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const [showCoupon, setShowCoupon] = useState(false);
  const [coupon, setCoupon] = useState('');
  const [discount, setDiscount] = useState<Discount | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // Dialog behaviour: focus moves in and stays in, Escape closes, the page behind doesn't scroll.
  useEffect(() => {
    const panel = panelRef.current;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key !== 'Tab' || !panel) return;
      const items = panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, textarea');
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  const subtotal = product.priceNum * quantity;
  const off = discountRupees(discount, subtotal);
  const total = subtotal - off;

  const applyCoupon = async () => {
    const code = coupon.trim();
    if (!code) return;
    setCheckingCoupon(true);
    setCouponError('');
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, totalPaise: subtotal * 100 }),
      });
      const data = await res.json();
      if (res.ok && data.success) setDiscount(data.discount);
      else setCouponError(data.error || 'That code isn’t valid.');
    } catch {
      setCouponError('Couldn’t check that code. Please try again.');
    } finally {
      setCheckingCoupon(false);
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (k: string) => String(form.get(k) ?? '').trim();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productModel: product.id,
          quantity,
          // The server prices the order from the database; only the coupon code is sent.
          discountCode: discount?.code,
          customerName: value('name'),
          customerPhone: value('phone'),
          customerEmail: value('email'),
          address: value('address'),
          pincode: value('pincode'),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPlaced({ orderNo: data.orderNo, totalRupees: data.totalRupees, whatsappUrl: data.whatsappUrl });
        panelRef.current?.scrollTo(0, 0);
        panelRef.current?.focus();
      } else {
        setError(data.error || 'We couldn’t place your order. Please try again.');
      }
    } catch {
      setError('No connection. Check your internet and try again, or order on WhatsApp.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] flex justify-end">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        tabIndex={-1}
        className="relative h-full w-full max-w-md overflow-y-auto overscroll-contain border-l border-white/10 bg-neutral-950 px-5 pb-8 pt-5 outline-none sm:px-7"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 id="checkout-title" className="text-xl font-bold text-white">
            {placed ? 'Order received' : 'Your order'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="-mr-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-neutral-400 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {placed ? (
          <div className="space-y-6 py-10 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-yellow-400 text-black">
              <Check className="h-8 w-8" strokeWidth={3} />
            </div>
            <div className="space-y-2">
              <p className="text-2xl font-bold text-white">Thank you!</p>
              <p className="text-neutral-400">
                Order <span className="font-semibold text-white">{placed.orderNo}</span> · ₹{placed.totalRupees}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-left">
              <p className="font-semibold text-white">One last step</p>
              <p className="mt-1 text-sm leading-relaxed text-neutral-400">
                Send us your order on WhatsApp so we can confirm your address and payment. We pack it once that’s done.
              </p>
            </div>
            <a
              href={placed.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-4 font-bold text-black transition hover:bg-[#3be07a]"
            >
              <MessageCircle className="h-5 w-5" />
              Confirm on WhatsApp
            </a>
            <button type="button" onClick={onClose} className="cursor-pointer text-sm text-neutral-400 underline hover:text-white">
              Back to the shop
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 pt-5">
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-white">{product.name}</p>
                <p className="text-sm text-neutral-400">Quantity: {quantity}</p>
              </div>
              <p className="font-semibold tabular-nums text-white">₹{subtotal}</p>
            </div>

            <div>
              <label htmlFor="co-name" className={LABEL}>Full name</label>
              <input id="co-name" name="name" required maxLength={100} autoComplete="name" className={FIELD} />
            </div>
            <div>
              <label htmlFor="co-phone" className={LABEL}>WhatsApp number</label>
              <input
                id="co-phone"
                name="phone"
                type="tel"
                inputMode="tel"
                required
                pattern="(\+?91[\s\-]?|0)?[6-9]([\s\-]?\d){9}"
                title="Enter a 10-digit Indian mobile number"
                autoComplete="tel"
                placeholder="98765 43210"
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="co-address" className={LABEL}>Delivery address</label>
              <textarea
                id="co-address"
                name="address"
                required
                rows={3}
                maxLength={500}
                autoComplete="street-address"
                placeholder="House or flat, street, landmark, city, state"
                className={FIELD}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="co-pin" className={LABEL}>PIN code</label>
                <input
                  id="co-pin"
                  name="pincode"
                  required
                  inputMode="numeric"
                  pattern="[1-9][0-9]{5}"
                  title="Enter your 6-digit PIN code"
                  maxLength={6}
                  autoComplete="postal-code"
                  className={FIELD}
                />
              </div>
              <div>
                <label htmlFor="co-email" className={LABEL}>
                  Email <span className="font-normal text-neutral-500">(optional)</span>
                </label>
                <input id="co-email" name="email" type="email" maxLength={100} autoComplete="email" className={FIELD} />
              </div>
            </div>

            {discount ? (
              <div className="flex items-center justify-between rounded-xl border border-yellow-400/25 bg-yellow-400/10 px-4 py-3 text-sm">
                <span className="font-medium text-yellow-400">{discount.code} applied</span>
                <button type="button" onClick={() => setDiscount(null)} className="cursor-pointer text-neutral-300 underline hover:text-white">
                  Remove
                </button>
              </div>
            ) : showCoupon ? (
              <div>
                <label htmlFor="co-coupon" className={LABEL}>Discount code</label>
                <div className="flex gap-2">
                  <input
                    id="co-coupon"
                    value={coupon}
                    onChange={(e) => setCoupon(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyCoupon();
                      }
                    }}
                    autoFocus
                    autoComplete="off"
                    className={`${FIELD} uppercase`}
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={checkingCoupon || !coupon.trim()}
                    className="shrink-0 cursor-pointer rounded-xl bg-white/10 px-5 font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {checkingCoupon ? 'Checking…' : 'Apply'}
                  </button>
                </div>
                {couponError && <p role="alert" className="mt-2 text-sm text-red-400">{couponError}</p>}
              </div>
            ) : (
              <button type="button" onClick={() => setShowCoupon(true)} className="cursor-pointer text-sm text-neutral-300 underline hover:text-white">
                Have a discount code?
              </button>
            )}

            <dl className="space-y-2 border-t border-white/10 pt-5 text-sm">
              <div className="flex justify-between text-neutral-400">
                <dt>Subtotal</dt>
                <dd className="tabular-nums">₹{subtotal}</dd>
              </div>
              {off > 0 && (
                <div className="flex justify-between text-yellow-400">
                  <dt>Discount</dt>
                  <dd className="tabular-nums">−₹{off}</dd>
                </div>
              )}
              <div className="flex justify-between text-neutral-400">
                <dt>Delivery</dt>
                <dd>Free</dd>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-bold text-white">
                <dt>Total</dt>
                <dd className="tabular-nums">₹{total}</dd>
              </div>
            </dl>

            {error && (
              <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={PRIMARY_BUTTON}
            >
              {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
              {submitting ? 'Placing your order…' : `Place order · ₹${total}`}
              {submitting ? null : <ArrowRight className="h-5 w-5" />}
            </button>
            <p className="text-center text-sm text-neutral-500">No payment now. We confirm payment with you on WhatsApp.</p>
          </form>
        )}
      </div>
    </div>
  );
}
