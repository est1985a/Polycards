import { useMemo } from 'react';
import QRCode from 'qrcode';
import { QR_COLORS } from '../../lib/liveQuiz';

// The join link as a QR code, drawn in the browser (no outside service): dark squares on a white
// plate in every theme, so any camera reads it.
export default function LiveQr({ text, size = 280, label }) {
  const qr = useMemo(() => {
    try {
      return QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
    } catch {
      return null;
    }
  }, [text]);
  if (!qr) return null;

  const n = qr.size;
  const quiet = 3;
  let d = '';
  for (let y = 0; y < n; y += 1) {
    for (let x = 0; x < n; x += 1) {
      if (qr.data[y * n + x]) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
    }
  }
  const box = n + quiet * 2;
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${box} ${box}`} width={size} height={size} shapeRendering="crispEdges"
      style={{ display: "block", borderRadius: 14, maxWidth: "100%", height: "auto" }}>
      <rect width={box} height={box} fill={QR_COLORS.light} />
      <path d={d} fill={QR_COLORS.dark} />
    </svg>
  );
}
