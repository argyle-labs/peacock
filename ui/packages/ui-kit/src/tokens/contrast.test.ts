import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

type Rgb = [number, number, number];

const tokens = readFileSync(path.join(import.meta.dirname, 'tokens.css'), 'utf8');
const light = tokens.slice(tokens.indexOf("[data-mode='light']"));
const dark = tokens.slice(tokens.indexOf("[data-mode='dark']"));

function token(mode: string, name: string): Rgb {
  const hex = new RegExp(`--color-${name}: #([0-9a-f]{6})`).exec(mode)?.[1];
  if (!hex) throw new Error(`--color-${name} is not a hex token`);
  const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16);
  return [channel(0), channel(2), channel(4)];
}

function luminance(color: Rgb): number {
  const [r, g, b] = color.map(channel => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** The Badge background: its text color at 15% over the surface below it. */
function tint(color: Rgb, surface: Rgb): Rgb {
  return color.map((c, i) => c * 0.15 + (surface[i] ?? 0) * 0.85) as Rgb;
}

describe('badge text contrast', () => {
  for (const [name, mode] of Object.entries({ light, dark })) {
    for (const color of ['green', 'yellow', 'red', 'blue', 'text-dim']) {
      it(`${color} passes AA on ${name} surfaces`, () => {
        for (const surface of ['bg', 'surface']) {
          const text = token(mode, color);
          expect(contrast(text, tint(text, token(mode, surface)))).toBeGreaterThanOrEqual(4.5);
        }
      });
    }
  }
});
