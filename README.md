# Shelby Player

A Next.js demo app for uploading and playing back videos stored on the [Shelby Protocol](https://shelby.xyz) decentralized storage network, using an Aptos/Petra wallet on testnet.

## Getting Started

Run the development server:

```bash
bun dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

You'll need a [Petra wallet](https://petra.app/) with testnet APT (gas) and ShelbyUSD tokens:

- APT: [Aptos Testnet Faucet](https://aptos.dev/en/network/faucet)
- ShelbyUSD: [Shelby Faucet](https://docs.shelby.xyz)

## Testing

Tests use [Vitest](https://vitest.dev/) with [Testing Library](https://testing-library.com/).

```bash
bun run test
```

### What's covered

| File | Tests | Coverage |
|------|-------|----------|
| `__tests__/utils.test.ts` | 17 | `classifyError`, `formatBytes`, `isVideo`, `shorten` |
| `__tests__/WalletConnect.test.tsx` | 8 | Connect/disconnect flow, wallet dropdown, outside-click close |
| `__tests__/VideoUpload.test.tsx` | 13 | Idle state, file selection, size warning, full upload flow, wallet rejection, funding errors, retry-from-register, retry-from-upload |
| `__tests__/VideoList.test.tsx` | 14 | Loading/error/empty states, blob filtering, play/select, delete confirm, deselect-on-delete |
| `__tests__/VideoPlayer.test.tsx` | 11 | Video src, copy URL, back button, 4 error code paths (generic, expired blob, network, decode), try-again |

### Test infrastructure notes

- Environment: `jsdom` with `globals: true` so Testing Library's `afterEach` cleanup registers automatically.
- `clearMocks: true` resets mock call counts between tests.
- `MediaError` is polyfilled in `vitest.setup.ts` (jsdom doesn't implement it).
- React 19 registers `onError` on `<video>` outside the normal synthetic event path — video error tests invoke the handler via the React fiber directly (`triggerVideoError` helper in `VideoPlayer.test.tsx`).
