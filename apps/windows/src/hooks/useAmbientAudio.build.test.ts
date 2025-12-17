import { describe, it, expect } from 'vitest';
import { buildDefaultLayers } from './useAmbientAudio';

describe('buildDefaultLayers', () => {
  it('returns three layers when Audio is available', () => {
    const layers = buildDefaultLayers();
    const names = layers.map(l => l.name);
    expect(names).toEqual(expect.arrayContaining(['waves', 'rain', 'bell']));
    expect(layers.length).toBeGreaterThanOrEqual(3);
  });

  it('falls back when constructors throw', () => {
    const OriginalAudio = (global as any).Audio;
    (global as any).Audio = function(src: string) {
      if (src && src.includes('rain')) throw new Error('No rain');
      return new OriginalAudio(src);
    } as any;

    const layers = buildDefaultLayers();
    const names = layers.map(l => l.name);
    expect(names).not.toContain('rain');

    (global as any).Audio = OriginalAudio;
  });

  it('returns empty array when all constructors throw', () => {
    const OriginalAudio = (global as any).Audio;
    (global as any).Audio = function() { throw new Error('no audio'); } as any;

    const layers = buildDefaultLayers();
    expect(layers.length).toBe(0);

    (global as any).Audio = OriginalAudio;
  });
});
