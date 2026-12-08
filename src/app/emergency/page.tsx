import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import EmergencyPage from '@/components/emergency/EmergencyPage';
import FindTagForm from '@/components/emergency/FindTagForm';

export const metadata: Metadata = {
  title: 'Found a tag? | GuardianTag',
  description: 'Open a GuardianTag emergency page, or call an emergency helpline.',
  robots: { index: false, follow: false },
};

/** Older QR codes open /emergency?id=GTB0001. Without an ID, this page lets people type one in. */
export default async function FoundTagPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const id = [q.id, q.t, q.qrId, q.tagId].flat().find((v) => v?.trim());
  if (id) redirect(`/tag/${encodeURIComponent(id.trim())}`);

  return (
    <EmergencyPage tag={null}>
      <FindTagForm />
    </EmergencyPage>
  );
}
