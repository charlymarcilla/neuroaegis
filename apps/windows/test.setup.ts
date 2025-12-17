// Test setup for apps/windows: polyfills and mocks for browser APIs used in tests
// - Ensure global Audio exists with play/pause mocked
// - Provide a minimal HTMLMediaElement.play implementation to avoid `Not implemented` errors
// - Provide a simple localStorage mock

class MockAudio {
  src: string | undefined;
  paused = true;
  volume = 1;
  constructor(src?: string) { this.src = src; }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener() {}
  removeEventListener() {}
}

// Ensure global Audio exists and prototype is present so tests can spy/override safely
if (typeof (global as any).Audio === 'undefined') {
  (global as any).Audio = MockAudio as any;
}
if (!(global as any).Audio.prototype) {
  (global as any).Audio.prototype = MockAudio.prototype as any;
}

// Ensure HTMLMediaElement and specific audio/video element prototypes have a play method
if (typeof (global as any).HTMLMediaElement === 'undefined') {
  (global as any).HTMLMediaElement = function() {} as any;
}
if (!('play' in (global as any).HTMLMediaElement.prototype)) {
  (global as any).HTMLMediaElement.prototype.play = function() {
    return Promise.resolve();
  };
}
if (typeof (global as any).HTMLAudioElement !== 'undefined' && !('play' in (global as any).HTMLAudioElement.prototype)) {
  (global as any).HTMLAudioElement.prototype.play = function() { return Promise.resolve(); };
}
if (typeof (global as any).HTMLVideoElement !== 'undefined' && !('play' in (global as any).HTMLVideoElement.prototype)) {
  (global as any).HTMLVideoElement.prototype.play = function() { return Promise.resolve(); };
}

// Minimal localStorage mock for tests that interact with it directly
if (typeof (global as any).localStorage === 'undefined') {
  const store: Record<string, string> = {};
  (global as any).localStorage = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
    clear: () => { Object.keys(store).forEach(k => delete store[k]); }
  } as any;
}

// Provide a simple mock for window.history.replaceState to avoid errors in some tests
if (typeof (global as any).window !== 'undefined' && typeof (global as any).window.history?.replaceState !== 'function') {
  try {
    (global as any).window.history.replaceState = () => {};
  } catch { /* noop */ }
}
