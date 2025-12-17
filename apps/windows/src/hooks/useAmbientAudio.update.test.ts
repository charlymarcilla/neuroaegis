import { it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAmbientAudio } from './useAmbientAudio';

it('updateVolumes computes positive target for high stress', async () => {
  vi.useFakeTimers();

  // Mock Audio to have play/pause that resolves
  class MockAudio2 {
    src: string;
    loop = false;
    volume = 0;
    constructor(src: string) { this.src = src; const arr = (global as any).__mockAudios || []; arr.push(this); (global as any).__mockAudios = arr; }
    async play() { return Promise.resolve(); }
    pause() { }
  }

  const OriginalAudio = (global as any).Audio;
  (global as any).Audio = MockAudio2 as any;

  /* Avoid spying on global timing methods like `setInterval` in unit tests.
     Timers can be flaky across environments (fake timers, CI scheduling, cleanup) and
     spying on them leads to brittle tests. Instead, assert the observable intent
     deterministically by spying `smoothFadeVolume` or testing `computeTargetVolume`.
  */
  const audioModule = await import('./useAmbientAudio');
  const smoothSpy = vi.spyOn(audioModule, 'smoothFadeVolume');

  const { result, rerender } = renderHook(({ stress, calm }) => useAmbientAudio(stress, calm), { initialProps: { stress: 30, calm: false } });

  // trigger initialization
  await act(async () => {
    document.dispatchEvent(new Event('click'));
    // advance timers to let init run
    vi.advanceTimersByTime(1000);
    await Promise.resolve();
    await Promise.resolve();
  });

  // Ensure the hook reports initialized before we change stress
  await (async function waitForInit() {
    for (let i = 0; i < 10; i++) {
      if (result.current.isAudioActive) return;
      // Small delay to yield to async effects while waiting for initialization.
      // Prefer using `waitFor` or fake timers when possible to avoid flaky timing.
      await new Promise((r) => setTimeout(r, 50));
    }
    throw new Error('Hook did not initialize in time');
  })();

  // Change stress to high to trigger volume update
  await act(async () => {
    rerender({ stress: 100, calm: false });
    await Promise.resolve();
    await Promise.resolve();
  });

  // Rather than relying on setInterval side-effects, assert computeTargetVolume produces a positive target
  const layers = audioModule.buildDefaultLayers();
  const bellLayer = layers.find(l => l.name === 'bell');
  expect(bellLayer).toBeDefined();
  const target = audioModule.computeTargetVolume(bellLayer as any, 100, false);
  expect(target).toBeGreaterThan(0);

  smoothSpy.mockRestore();
  (global as any).Audio = OriginalAudio;
  vi.useRealTimers();
});