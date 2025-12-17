import { describe, it, expect } from 'vitest';
import { computeTargetVolume } from './useAmbientAudio';

const layer = { name: 'rain', minStress: 50, maxStress: 70, baseVolume: 0.4 };

describe('computeTargetVolume', () => {
  it('returns 0.5 when calm corner active and layer is rain', () => {
    const v = computeTargetVolume(layer, 60, true);
    expect(v).toBe(0.5);
  });

  it('returns proportional volume when within range', () => {
    const v = computeTargetVolume(layer, 55, false);
    // progress = (55-50)/(20)=0.25 -> baseVolume*min(0.25*1.5,1)=0.4*0.375=0.15
    expect(v).toBeCloseTo(0.15, 2);
  });

  it('returns baseVolume when stress >= maxStress', () => {
    const v = computeTargetVolume(layer, 80, false);
    expect(v).toBeCloseTo(0.4, 3);
  });

  it('returns 0 when below min stress', () => {
    const v = computeTargetVolume(layer, 40, false);
    expect(v).toBe(0);
  });

  it('returns 0 when calm corner active but layer is not rain', () => {
    const v = computeTargetVolume({ name: 'waves', minStress: 30, maxStress: 50, baseVolume: 0.3 }, 40, true);
    expect(v).toBe(0);
  });
});
