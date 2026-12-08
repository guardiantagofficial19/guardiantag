import type { Metadata } from 'next';
import EmergencyPage, { type ScannedTag } from '@/components/emergency/EmergencyPage';
import { getPublicTagInfo } from '@/lib/tagService';

// Always fresh: the owner may have just changed or paused the tag.
export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Emergency help | GuardianTag',
  description: 'Call for help or reach this person’s family.',
  robots: { index: false, follow: false },
};

function decode(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function lookUp(id: string): Promise<ScannedTag> {
  const type = id.slice(0, 3);
  try {
    const { tag } = await getPublicTagInfo(id);
    if (!tag) return { state: 'inactive', id, type, hasOwner: false, hasContact: false };
    return {
      state: 'active',
      id: tag.qrId,
      type,
      hasOwner: tag.hasOwner,
      hasContact: tag.hasContact,
      vehicleNo: tag.vehicleNo,
      bloodGroup: tag.bloodGroup,
      medicalNotes: tag.medicalNotes,
    };
  } catch {
    console.error(`Tag lookup failed for ${type}`);
    // We don't know, so still offer the contact buttons, and say the details didn't load.
    return { state: 'unavailable', id, type, hasOwner: true, hasContact: true };
  }
}

export default async function TagPage({ params }: { params: Promise<{ id: string }> }) {
  const id = decode((await params).id).trim().toUpperCase().slice(0, 20);
  return <EmergencyPage key={id} tag={await lookUp(id)} />;
}
