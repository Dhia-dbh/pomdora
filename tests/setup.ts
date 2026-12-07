// ==========================================================
// What jsdom is missing, for every test.
// ==========================================================
import "fake-indexeddb/auto";

// No media queries in jsdom: answer "doesn't match" to all of them
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;
