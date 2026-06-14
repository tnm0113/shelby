---
name: shelby-sdk
description: >-
    Reference for integrating the Shelby Protocol TypeScript/browser SDK in this
    Next.js + Aptos demo. Use this WHENEVER the task touches uploading, listing,
    reading, or playing back blobs/videos on Shelby; wiring up the Shelby or Aptos
    SDK providers; connecting a Petra wallet; or any code that imports from
    @shelby-protocol/* or @aptos-labs/*. Consult it BEFORE writing any Shelby SDK
    call — the SDK is niche and easy to hallucinate. If a method or import path is
    not listed here, treat it as not existing and ask the user rather than guessing.
---

# Shelby SDK Integration

Shelby is a decentralized blob-storage protocol (Jump Crypto + Aptos Labs),
"decentralized S3 optimized for reads." This skill pins down the exact, real SDK
surface for the demo video player so generated code does not invent APIs.

## Non-negotiable rules

- **Do not invent SDK methods or import paths.** Use only what is listed below.
  If something seems to be needed but is not here, stop and ask the user — the
  Shelby docs are the source of truth, not your training data.
- **No HLS / transcoding / FFmpeg / hls.js.** Files are uploaded raw and played
  as-is. The native `<video>` element handles mp4/webm and does HTTP Range
  requests, which is all the seeking the demo needs.
- **No localStorage or other persisted client state.** Everything comes from the
  wallet and the Shelby network.
- **Testnet only.** Network is "shelbynet" via Aptos `Network.TESTNET`. Users
  need both APT (gas) and ShelbyUSD (storage payment) on testnet.
- **Blobs are immutable.** Upload once, read many. There is no update-in-place.
  Re-uploading means a new blob name.

## Key facts about blobs

- Addressed by `{aptos_account_address}/{blob_name}`.
- Blob names may contain `/`, so paths like `videos/my-film.mp4` are valid.
- Expiration is set at upload time, in **microseconds** (see payload below).
- Clay erasure coding is internal to the SDK — never implement it yourself.

## Packages

```
@shelby-protocol/sdk              — Core SDK (subpath exports: /browser, /node)
@shelby-protocol/react            — React hooks (useAccountBlobs, useBlobMetadata, ...)
@aptos-labs/ts-sdk                — Aptos TS SDK
@aptos-labs/wallet-adapter-react  — Wallet connection (Petra, etc.)
@tanstack/react-query             — Required peer dep for @shelby-protocol/react
```

Install with Bun in this project (`bun add ...`), not npm.

## Import paths (use exactly these)

```typescript
// Browser client
import { ShelbyClient } from "@shelby-protocol/sdk/browser";
// Erasure coding (browser)
import {
    createDefaultErasureCodingProvider,
    generateCommitments,
} from "@shelby-protocol/sdk/browser";
// Blob registration helpers
import {
    expectedTotalChunksets,
    ShelbyBlobClient,
} from "@shelby-protocol/sdk/browser";
// React hooks
import {
    useAccountBlobs,
    useBlobMetadata,
    ShelbyClientProvider,
} from "@shelby-protocol/react";
// Aptos
import { Network, Aptos, AptosConfig } from "@aptos-labs/ts-sdk";
import {
    useWallet,
    AptosWalletAdapterProvider,
} from "@aptos-labs/wallet-adapter-react";
```

Note the `/browser` subpath. If imports fail at build time, add the
`@shelby-protocol` packages to `transpilePackages` in `next.config.js` — the
subpath exports sometimes need it.

## Upload — the 3-step flow (the core integration)

Always follow this exact sequence. Surface a status message at each step so the
user understands why the wallet pops up.

```typescript
// Step 1 — Encode (client-side: split, erasure-code, build Merkle commitments)
const data = Buffer.from(await file.arrayBuffer());
const provider = await createDefaultErasureCodingProvider();
const commitments = await generateCommitments(provider, data);

// Step 2 — Register on Aptos (user signs)
const payload = ShelbyBlobClient.createRegisterBlobPayload({
    account: account.address, // from useWallet()
    blobName: file.name,
    blobMerkleRoot: commitments.blob_merkle_root,
    numChunksets: expectedTotalChunksets(commitments.raw_data_size),
    expirationMicros: (1000 * 60 * 60 * 24 * 30 + Date.now()) * 1000, // ~30 days
    blobSize: commitments.raw_data_size,
});
const { signAndSubmitTransaction } = useWallet();
const tx = await signAndSubmitTransaction({ data: payload });

const aptos = new Aptos(new AptosConfig({ network: Network.TESTNET }));
await aptos.waitForTransaction({ transactionHash: tx.hash }); // MUST wait before step 3

// Step 3 — Upload raw bytes to the Shelby RPC
const shelby = new ShelbyClient({ network: Network.TESTNET, apiKey: "..." });
await shelby.rpc.putBlob({
    account: account.address,
    blobName: file.name,
    blobData: new Uint8Array(await file.arrayBuffer()),
});
```

Suggested status strings: "Encoding file…" → "Registering on Aptos…" (wallet
prompt) → "Uploading to Shelby…" → "Done!". Step 2 must confirm on-chain before
step 3, or the upload will be rejected.

## List blobs

```typescript
const { data: blobs, isLoading } = useAccountBlobs({
    account: walletAddress,
    pagination: { limit: 50, offset: 0 },
});
```

## Read / play — no SDK needed

Construct the URL and use it as the `<video>` `src`. The browser streams via
Range requests, so seeking works with no extra code.

```
https://api.shelbynet.shelby.xyz/shelby/v1/blobs/{account_address}/{blob_name}
```

```tsx
<video
    src={`https://api.shelbynet.shelby.xyz/shelby/v1/blobs/${account}/${blobName}`}
    controls
/>
```

## Bun / WASM caveat

Bun is supported. The encoding step (`createDefaultErasureCodingProvider`) runs
WASM internally for Clay coding. Bun's WASM support is solid but has occasional
edge cases — if you hit a runtime error _during encoding specifically_, that is
the likely cause; running that step under Node is the usual fix. For a Next.js
app this is almost never an issue because Next handles bundling.

## When unsure

If a requested capability is not covered above (e.g. deleting a blob, updating,
batch upload, a different read endpoint), say so plainly and ask the user to
confirm against the Shelby docs instead of fabricating a method.
