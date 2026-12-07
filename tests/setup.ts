// ==========================================================
// What jsdom is missing, for every test.
// ==========================================================
import "fake-indexeddb/auto";

// No media queries in jsdom: answer "doesn't match" to all of them
// (the server tests run in plain Node, with no window at all)
if (typeof window !== "undefined")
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
