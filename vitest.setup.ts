import "@testing-library/jest-dom/vitest";

// jsdom does not implement MediaError — polyfill the constants the component uses.
if (typeof globalThis.MediaError === "undefined") {
  Object.assign(globalThis, {
    MediaError: {
      MEDIA_ERR_ABORTED: 1,
      MEDIA_ERR_NETWORK: 2,
      MEDIA_ERR_DECODE: 3,
      MEDIA_ERR_SRC_NOT_SUPPORTED: 4,
    },
  });
}
