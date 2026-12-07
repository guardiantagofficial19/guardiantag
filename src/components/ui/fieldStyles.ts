// Shared form styling. 16px text: anything smaller makes iOS zoom the page when a field is tapped.
export const FIELD =
  'w-full rounded-xl border border-white/15 bg-black px-4 py-3 text-base text-white placeholder:text-neutral-600 transition focus:border-yellow-400 focus:outline-none';
export const LABEL = 'block text-sm font-medium text-neutral-200 mb-1.5';
export const PRIMARY_BUTTON =
  'flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-yellow-400 px-6 py-4 text-base font-bold text-black transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:opacity-60';
export const SECONDARY_BUTTON =
  'flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 px-6 py-4 text-base font-semibold text-white transition hover:border-white/40 hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50';
