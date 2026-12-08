'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FIELD, LABEL } from '@/components/ui/fieldStyles';
import { findTagId } from '@/lib/tagId';

/** Opens a tag's emergency page from the ID printed on it. */
export default function FindTagForm({ showScanLink = true }: { showScanLink?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  // Some older QR codes put the tag ID after a "#", which never reaches the server.
  useEffect(() => {
    const id = findTagId(window.location.hash);
    if (id) router.replace(`/tag/${id}`);
  }, [router]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = findTagId(value);
    if (id) router.push(`/tag/${id}`);
    else setError('Check the ID. It looks like GTB0001.');
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <div>
        <label htmlFor="find-tag" className={LABEL}>Tag ID, printed under the QR code</label>
        <div className="flex gap-2">
          <input
            id="find-tag"
            value={value}
            onChange={(e) => {
              setValue(e.target.value.toUpperCase());
              setError('');
            }}
            maxLength={40}
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            placeholder="GTB0001"
            className={`${FIELD} min-w-0 flex-1 text-lg font-semibold tracking-wider`}
          />
          <button type="submit" className="shrink-0 cursor-pointer rounded-xl bg-yellow-400 px-6 font-bold text-black transition hover:bg-yellow-300">Open</button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-red-300">{error}</p>}
      {showScanLink && <Link href="/scan" className="inline-block py-2 text-sm font-semibold text-yellow-400 underline">Scan the QR code instead</Link>}
    </form>
  );
}
