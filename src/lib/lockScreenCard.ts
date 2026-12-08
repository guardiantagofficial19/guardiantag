import QRCode from 'qrcode';
import { SITE_URL } from '@/lib/site';

const W = 1080;
const H = 1920;
const FONT = 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Splits text into lines that fit `width`, cutting very long words and ending with "…" if it doesn't all fit. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    while (ctx.measureText(word).width > width) {
      let n = word.length - 1;
      while (n > 1 && ctx.measureText(word.slice(0, n)).width > width) n--;
      if (line) lines.push(line);
      line = '';
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last && ctx.measureText(`${last}…`).width > width) last = last.slice(0, -1);
  kept[maxLines - 1] = `${last}…`;
  return kept;
}

/**
 * Draws a phone wallpaper with the owner's medical details and their tag's QR code, as a PNG.
 * Only what the owner entered is printed: a guessed blood group or "no allergies" could get someone hurt.
 * The top is left empty for the phone's clock.
 */
export async function createLockScreenCard(info: { qrId: string; name: string; bloodGroup: string; medicalNotes: string }): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available.');

  const qr = document.createElement('canvas');
  await QRCode.toCanvas(qr, `${SITE_URL}/tag/${info.qrId}`, { width: 480, margin: 2, errorCorrectionLevel: 'M' });

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const centre = (text: string, y: number, size: number, weight: number, colour: string) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.fillStyle = colour;
    ctx.fillText(text, W / 2, y);
  };
  const block = (text: string, y: number, size: number, weight: number, colour: string, maxLines: number) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    for (const line of wrap(ctx, text, W - 200, maxLines)) {
      centre(line, y, size, weight, colour);
      y += size * 1.35;
    }
    return y;
  };

  centre('In an emergency, scan this', 640, 48, 700, '#facc15');
  ctx.drawImage(qr, (W - 480) / 2, 690, 480, 480);
  let y = block(info.name.trim(), 1270, 60, 700, '#fff', 1) + 10;
  if (info.bloodGroup.trim()) y = block(`Blood group ${info.bloodGroup.trim()}`, y, 48, 700, '#facc15', 1) + 10;
  if (info.medicalNotes.trim()) block(info.medicalNotes, y, 38, 400, '#d4d4d4', 4);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image.'))), 'image/png')
  );
}
