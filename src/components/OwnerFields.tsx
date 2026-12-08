import React from 'react';
import { FIELD, LABEL } from '@/components/ui/fieldStyles';
import { toE164, toIndianMobile } from '@/lib/phone';

export interface OwnerDetails {
  ownerName: string;
  ownerPhone: string;
  emergencyName: string;
  emergencyPhone: string;
  vehicleNo: string;
  bloodGroup: string;
  medicalNotes: string;
}

export const EMPTY_DETAILS: OwnerDetails = {
  ownerName: '', ownerPhone: '', emergencyName: '', emergencyPhone: '', vehicleNo: '', bloodGroup: '', medicalNotes: '',
};

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/** Returns what's wrong with the phone numbers, or null if they're fine. */
export function phoneProblem(d: OwnerDetails): string | null {
  const owner = toIndianMobile(d.ownerPhone);
  const contact = toE164(d.emergencyPhone);
  if (!owner) return 'Enter your 10-digit Indian mobile number.';
  if (!contact) return 'Enter a valid number for your emergency contact.';
  if (owner === contact) return 'Your emergency contact needs a different number from yours. In an accident, you may not be able to answer.';
  return null;
}

/** The owner, emergency contact and first-responder fields, shared by activation and the owner page. */
export default function OwnerFields({
  details,
  onChange,
  tagType,
}: {
  details: OwnerDetails;
  onChange: (next: OwnerDetails) => void;
  tagType: string;
}) {
  const set = (key: keyof OwnerDetails) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    onChange({ ...details, [key]: e.target.value });
  // Older tags may hold a blood group typed by hand: keep it selectable rather than silently dropping it.
  const groups = !details.bloodGroup || BLOOD_GROUPS.includes(details.bloodGroup) ? BLOOD_GROUPS : [details.bloodGroup, ...BLOOD_GROUPS];

  return (
    <>
      <fieldset className="space-y-4">
        <legend className="mb-4 text-lg font-bold">You</legend>
        <div>
          <label htmlFor="owner-name" className={LABEL}>Full name</label>
          <input id="owner-name" value={details.ownerName} onChange={set('ownerName')} required maxLength={100} autoComplete="name" className={FIELD} />
        </div>
        <div>
          <label htmlFor="owner-phone" className={LABEL}>Mobile number</label>
          <input id="owner-phone" type="tel" inputMode="tel" value={details.ownerPhone} onChange={set('ownerPhone')} required maxLength={17} autoComplete="tel" placeholder="98765 43210" aria-describedby="owner-phone-help" className={FIELD} />
          <p id="owner-phone-help" className="mt-2 text-sm text-neutral-500">Never shown to anyone who scans your tag.</p>
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-white/10 pt-7">
        <legend className="float-left mb-4 w-full text-lg font-bold">Emergency contact</legend>
        <div className="clear-both">
          <label htmlFor="contact-name" className={LABEL}>Their name</label>
          <input id="contact-name" value={details.emergencyName} onChange={set('emergencyName')} required maxLength={100} autoComplete="off" placeholder="e.g. Priya (sister)" className={FIELD} />
        </div>
        <div>
          <label htmlFor="contact-phone" className={LABEL}>Their mobile number</label>
          <input id="contact-phone" type="tel" inputMode="tel" value={details.emergencyPhone} onChange={set('emergencyPhone')} required maxLength={17} autoComplete="off" className={FIELD} />
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t border-white/10 pt-7">
        <legend className="float-left mb-1 w-full text-lg font-bold">
          For first responders <span className="text-sm font-normal text-neutral-500">(optional)</span>
        </legend>
        <p className="clear-both text-sm text-neutral-400">Anyone who scans your tag can see these.</p>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="blood" className={LABEL}>Blood group</label>
            <select id="blood" value={details.bloodGroup} onChange={set('bloodGroup')} className={FIELD}>
              <option value="">Not sure</option>
              {groups.map((b) => <option key={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="vehicle" className={LABEL}>{tagType === 'GTB' ? 'Bike number' : 'Item'}</label>
            <input id="vehicle" value={details.vehicleNo} onChange={set('vehicleNo')} maxLength={60} autoComplete="off" placeholder={tagType === 'GTB' ? 'RJ 14 AB 1234' : ''} className={FIELD} />
          </div>
        </div>
        <div>
          <label htmlFor="medical" className={LABEL}>Medical notes</label>
          <textarea id="medical" rows={2} value={details.medicalNotes} onChange={set('medicalNotes')} maxLength={500} placeholder="Allergies, conditions or medicines" className={FIELD} />
        </div>
      </fieldset>
    </>
  );
}
