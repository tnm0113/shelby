---
name: shelby-testing
description: >-
    Test strategy, end-to-end flow, and edge-case catalog for the Shelby demo
    video player. Use this WHENEVER writing or reviewing tests, QA checklists, bug
    reports, or test plans that touch wallet connection, blob upload/list/playback,
    on-chain confirmations, or testnet behavior. Also use it when deciding how to
    test against a flaky testnet (mock vs. real Petra, waiting on confirmations,
    idempotency). Consult it before writing any test for Shelby features so async
    and Web3-specific failure modes are covered rather than assumed away.
---

# Shelby Testing (Tester / QA)

Testing a Web3 app is different from testing a normal web app: actions are
asynchronous, span an external chain, cost tokens, and run against an unstable
testnet. This skill captures what to test and how, so tests are realistic
instead of flaky or falsely green.

## Core testing realities

- **Uploads are 3 async steps**: encode (client) → register (on-chain, signed) →
  upload bytes (RPC). A test that asserts success right after clicking "upload"
  is wrong — it must wait for the on-chain confirmation and the RPC put.
- **Chain confirmation has variable latency.** Never use fixed `sleep`; poll for
  the transaction/blob state with a generous timeout.
- **A registered blob is not instantly readable.** There can be a gap between
  on-chain confirmation and the bytes being retrievable from the blob URL. Test
  playback with a retry/poll, not a single immediate GET.
- **Blobs are immutable and expire.** No update or delete to test; do test that
  re-uploading the same name behaves as a distinct blob, and consider expiry.
- **Reads are paid (paid-reads model).** Retrieval can fail for funding reasons,
  not just network reasons — distinguish these in failures.
- **Testnet is flaky.** Treat intermittent failures as a first-class case:
  retries, clear error states, and not letting a testnet hiccup read as an app
  bug (or vice versa).

## Mock vs. real wallet — choose per layer

- **Unit / component tests:** mock `useWallet()` and the Shelby client. Assert
  the app calls the 3 steps in order, surfaces the right status at each, and
  handles a rejected signature. Fast and deterministic — most coverage lives here.
- **E2E happy path:** real Petra on testnet with a funded account (APT +
  ShelbyUSD). Slow and occasionally flaky, so keep these few and high-value, and
  make confirmation waits poll-based.
- Do not try to fully E2E every edge case through a real wallet — drive most
  edge cases through mocked clients that simulate the failure.

## E2E flow to cover (connect → upload → list → play)

1. Connect: Petra modal opens, connecting on testnet shows the shortened
   address; disconnect clears it.
2. Upload: select a valid video → encode status → signature prompt → on-chain
   confirm → RPC upload → "Done!". Poll for completion.
3. List: `useAccountBlobs` shows the newly uploaded blob for the connected
   account (and not others').
4. Play: selecting the blob streams from the Shelby blob URL; seeking works
   (Range requests); playback survives a page reload (state from network, not
   localStorage).

Use Playwright for the browser E2E; budget explicit waits for the chain step.

## Edge-case catalog

- **Wallet:** not installed; on the wrong network (mainnet instead of testnet);
  user rejects the signature mid-upload; disconnect during an in-flight upload;
  account with zero APT (gas fails) or zero ShelbyUSD (storage payment fails).
- **File:** very large file (encoding time, memory, timeouts); empty/0-byte
  file; unsupported type; a name containing `/`; duplicate name re-upload.
- **Upload steps:** register confirms but RPC upload fails; encode succeeds but
  signature rejected; network drop between steps; resubmitting after a partial
  failure (idempotency — does retrying create a duplicate or resume?).
- **List:** empty state (no blobs yet); pagination past `limit`; a blob that is
  registered but bytes not yet uploaded.
- **Playback:** play a blob whose bytes aren't retrievable yet; expired blob;
  seek before enough data is buffered; corrupt/partial blob; a blob URL for an
  address the user doesn't own.
- **Read economics:** retrieval fails due to insufficient read payment vs. a
  genuine network error — these must be distinguishable in the UI/logs.

## Async assertion pattern

```
// BAD: asserts before the chain has confirmed
await clickUpload();
expect(status).toBe("Done!");

// GOOD: poll with timeout for each async boundary
await clickUpload();
await waitFor(() => expect(status).toBe("Registering on Aptos…"));
await approveSignatureInPetra();
await waitFor(() => expect(status).toBe("Done!"), { timeout: 120_000 });
await waitFor(async () => expect(await blobIsPlayable(url)).toBe(true),
  { timeout: 60_000, interval: 3_000 });
```

## Manual demo-readiness checklist

Before showing the demo: fresh wallet connects on testnet; a small mp4 uploads
end-to-end; it appears in the list; it plays and seeks; a reload keeps the list;
a rejected signature shows a clean error (not a crash); an unfunded account shows
a helpful message rather than a raw exception.
