import { describe, expect, it } from 'vitest';
import { buildQrPathData } from './RoomQrCode';

describe('buildQrPathData', () => {
  it('gera uma matriz QR válida e um path SVG não vazio', () => {
    const qr = buildQrPathData('https://wizard-jogo.netlify.app/?sala=79MU');
    expect(qr.size).toBeGreaterThanOrEqual(25);
    expect(qr.path.length).toBeGreaterThan(0);
    expect(qr.path.startsWith('M')).toBe(true);
  });

  it('é determinístico para a mesma URL', () => {
    const url = 'https://wizard-jogo.netlify.app/?sala=79MU';
    expect(buildQrPathData(url)).toEqual(buildQrPathData(url));
  });

  it('gera paths distintos para códigos de sala diferentes', () => {
    const a = buildQrPathData('https://wizard-jogo.netlify.app/?sala=79MU');
    const b = buildQrPathData('https://wizard-jogo.netlify.app/?sala=M4GO');
    expect(a.path).not.toBe(b.path);
  });
});
