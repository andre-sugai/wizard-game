import { useMemo } from 'react';
import { encode } from 'uqr';

export interface QrPathData {
  size: number;
  path: string;
}

/**
 * Codifica uma URL ou texto em um único atributo `d` de `<path>` SVG
 * para renderização nítida em pixel-art sem requisições externas.
 */
export function buildQrPathData(text: string): QrPathData {
  const { size, data } = encode(text, { ecc: 'M', border: 2 });
  const commands: string[] = [];

  for (let y = 0; y < data.length; y += 1) {
    const row = data[y];
    for (let x = 0; x < row.length; x += 1) {
      if (row[x]) {
        commands.push(`M${x} ${y}h1v1h-1z`);
      }
    }
  }

  return { size, path: commands.join('') };
}

interface RoomQrCodeProps {
  url: string;
  roomCode: string;
}

export function RoomQrCode({ url, roomCode }: RoomQrCodeProps) {
  const { size, path } = useMemo(() => buildQrPathData(url), [url]);

  return (
    <div className="room-qr">
      <svg
        role="img"
        aria-label={`QR Code para entrar na sala ${roomCode}`}
        viewBox={`0 0 ${size} ${size}`}
        shapeRendering="crispEdges"
        className="room-qr__svg"
      >
        <rect width={size} height={size} fill="#ffffff" />
        <path d={path} fill="#0a0d17" />
      </svg>
      <span className="room-qr__hint">Aponte a câmera para entrar</span>
    </div>
  );
}
