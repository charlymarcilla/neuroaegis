import { describe, it, expect, vi } from 'vitest';
import { _forTest_initAudioLayers } from './useAmbientAudio';

describe('_forTest_initAudioLayers', () => {
  it('returns three layers when Audio is available and play succeeds', async () => {
    const layers = await _forTest_initAudioLayers();
    const names = layers.map(l => l.name);
    expect(names).toEqual(expect.arrayContaining(['waves', 'rain', 'bell']));
  });

  it('handles Audio constructor throwing for specific sources', async () => {
    const OriginalAudio = (global as any).Audio;
    (global as any).Audio = function(src: string) {
      if (src && src.includes('rain')) throw new Error('no rain');
      return new OriginalAudio(src);
    } as any;

    const layers = await _forTest_initAudioLayers();
    const names = layers.map(l => l.name);
    expect(names).not.toContain('rain');

    (global as any).Audio = OriginalAudio;
  });
});
