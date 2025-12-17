import { smoothFadeVolume } from './useAmbientAudio';
import { describe, test, expect, vi, afterEach } from 'vitest';

describe('smoothFadeVolume', () => {
  afterEach(() => {
    try { vi.useRealTimers(); } catch (e) {}
  });

  test('fades up to target volume over time', () => {
    vi.useFakeTimers();
    const audio: any = { volume: 0 };

    const cleanup = smoothFadeVolume(audio as any, 0.5);

    // advance a bit, expect volume to have increased
    vi.advanceTimersByTime(1000);
    expect(audio.volume).toBeGreaterThan(0);

    // advance to near completion
    vi.advanceTimersByTime(10000);
    expect(Math.abs(audio.volume - 0.5)).toBeLessThan(0.03);

    cleanup();
  });

  test('handles null/undefined audio safely', () => {
    vi.useFakeTimers();
    expect(() => {
      const cleanup = smoothFadeVolume((null as unknown) as any, 0.2);
      vi.advanceTimersByTime(1000);
      cleanup();
    }).not.toThrow();
  });

  test('fades down to target volume over time', () => {
    vi.useFakeTimers();
    const audio: any = { volume: 1 };

    const cleanup = smoothFadeVolume(audio as any, 0);

    // advance a bit, expect volume to have decreased
    vi.advanceTimersByTime(1000);
    expect(audio.volume).toBeLessThan(1);

    // advance to near completion
    vi.advanceTimersByTime(10000);
    expect(Math.abs(audio.volume - 0)).toBeLessThan(0.03);

    cleanup();
  });

  test('completes immediately when already very close to target', () => {
    vi.useFakeTimers();
    const audio: any = { volume: 0.49 };

    const cleanup = smoothFadeVolume(audio as any, 0.5);

    // advance one interval to allow immediate completion branch
    vi.advanceTimersByTime(150);
    expect(audio.volume).toBeCloseTo(0.5, 3);

    cleanup();
  });

  test('clears interval when audio becomes null during fade', () => {
    vi.useFakeTimers();
    let audio: any = { volume: 0.3 };

    const cleanup = smoothFadeVolume(audio as any, 0);

    // make audio variable null (closure should see updated var)
    audio = null as any;

    // advance timers; should not throw
    vi.advanceTimersByTime(500);

    cleanup();
  });
});
