import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { computeTargetVolume, _forTest_initAudioLayers } from './useAmbientAudio';

describe('computeTargetVolume additional branches', () => {
  it('returns baseVolume when stress >= maxStress', () => {
    const layer = { name: 'bell', minStress: 70, maxStress: 100, baseVolume: 0.25 };
    expect(computeTargetVolume(layer, 100, false)).toBeCloseTo(0.25);
  });

  it('scales volume within range and caps correctly', () => {
    const layer = { name: 'waves', minStress: 30, maxStress: 50, baseVolume: 0.3 };
    // at stress 40, progress = 0.5 => progress * 1.5 = 0.75
    expect(computeTargetVolume(layer, 40, false)).toBeCloseTo(0.3 * 0.75);
  });

  it('returns calm corner fixed volume for rain', () => {
    const layer = { name: 'rain', minStress: 50, maxStress: 70, baseVolume: 0.4 };
    expect(computeTargetVolume(layer, 10, true)).toBeCloseTo(0.5);
  });
});

describe('_forTest_initAudioLayers play behavior', () => {
  let originalPlay: any;

  beforeEach(() => {
    originalPlay = (global as any).Audio?.prototype?.play;
  });

  afterEach(() => {
    if (originalPlay) (global as any).Audio.prototype.play = originalPlay;
    else delete (global as any).Audio.prototype.play;
  });

  it('calls play and does not throw when play resolves', async () => {
    (global as any).Audio.prototype.play = vi.fn(async function () {
      // resolve
    });

    const layers = await _forTest_initAudioLayers();
    expect(layers.length).toBeGreaterThanOrEqual(1);
    expect((global as any).Audio.prototype.play).toHaveBeenCalled();
  });

  it('handles mixed play results (some throw, some succeed)', async () => {
    (global as any).Audio.prototype.play = vi.fn(async function () {
      if (this.src && this.src.includes('rain')) throw new Error('no rain');
    });

    const layers = await _forTest_initAudioLayers();
    // play will throw for rain but others should be attempted
    expect((global as any).Audio.prototype.play).toHaveBeenCalled();
    expect(layers.map(l => l.name)).toEqual(expect.arrayContaining(['waves', 'bell']));
  });
});