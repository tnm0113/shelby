---
name: shelby-domain
description: >-
    Domain glossary and requirements/acceptance-criteria templates for the Shelby
    streaming-film demo. Use this WHENEVER writing or reviewing user stories,
    requirements, specs, scope decisions, or acceptance criteria for anything
    involving Shelby, blobs, video upload/playback, Petra/Aptos wallets, or the
    connect→upload→list→play journey. Also use it to keep terminology consistent
    and to stop scope from drifting from "learning demo on testnet" toward
    production features. Lean on it before drafting any story or AC so the whole
    team shares one vocabulary and one definition of done.
---

# Shelby Domain & Requirements (BA)

Keeps business analysis grounded in what Shelby can actually do and what this
project is actually for. Use the glossary for consistent language and the
templates for stories and acceptance criteria the Tester can lift directly.

## Project scope guardrail (read first)

This is a **learning demo on testnet**, not a production system. Before
accepting any requirement, check it against this boundary:

- In scope: connect a Petra wallet (testnet), upload a raw video to Shelby,
  list your own uploaded videos, play one back in the browser.
- Out of scope (do not write stories for these without an explicit decision to
  expand): transcoding/adaptive bitrate, a CDN, a Go backend or Node sidecar,
  a database/catalog, creator monetization, multi-user discovery, auth beyond
  wallet connection, blob deletion/editing.

If a stakeholder requests something out of scope, flag it as a future-phase item
rather than folding it into the demo silently.

## Glossary (canonical terms)

- **Shelby Protocol** — decentralized blob storage by Jump Crypto + Aptos Labs;
  optimized for read-heavy workloads. Mental model: "decentralized S3 for reads."
- **Blob** — an immutable stored object (here, a raw video file). Upload once,
  read many; no update-in-place.
- **Blob name / address** — a blob is addressed by
  `{aptos_account_address}/{blob_name}`. Names may contain `/`.
- **Expiration** — every blob has a user-set expiry (chosen at upload time). A
  blob is not permanent by default.
- **Commitment / Merkle root** — cryptographic fingerprint of the encoded blob,
  generated client-side and registered on-chain. Don't describe it as "a hash of
  the file"; it's derived from the erasure-coded data.
- **Clay erasure coding** — Shelby's internal redundancy scheme. The SDK handles
  it; it is never something the user or the app implements.
- **Register (on-chain)** — the Aptos transaction that records a blob's
  commitments before its bytes are uploaded. Requires a wallet signature.
- **Upload (to RPC)** — sending the raw bytes to the Shelby RPC server, which
  distributes them to storage providers. Happens after register confirms.
- **Paid-reads model** — reads are economically metered; Shelby's design charges
  for retrieval, not just storage. Relevant to cost stories even in the demo.
- **shelbynet** — the testnet Shelby currently runs on. There is no mainnet.
- **APT** — Aptos token used for gas (transaction fees).
- **ShelbyUSD** — token used to pay for storage. Distinct from APT; often the
  slowest thing to obtain (request via Discord), so call it out in setup stories.
- **Petra** — the Aptos browser wallet used to connect and sign. Must be set to
  testnet.

## Misuse watch-list (common wording errors to correct)

- Calling an upload "instant" — it is three steps, one of which is an on-chain
  confirmation the user must sign and wait for.
- Treating a blob as editable or deletable — it is immutable and expires.
- Assuming playback is "free" or "served from our server" — it streams directly
  from Shelby's blob URL under the paid-reads model.
- Saying "the file is hashed" — commitments come from erasure-coded data, not a
  plain file hash.

## User-story template

```
As a <role>,
I want <capability>,
so that <outcome>.

Scope check: [ ] within demo scope  [ ] future phase (needs decision)
Depends on: <wallet connected? tokens funded? prior blob exists?>
```

## Acceptance-criteria template (Given/When/Then)

Write AC in Gherkin so the Tester can turn it straight into checks. Always
account for the async, on-chain nature of uploads.

```
Scenario: <name>
  Given <precondition, e.g. a Petra wallet connected on testnet with APT + ShelbyUSD>
  And <other state, e.g. a selected mp4 under the size limit>
  When <action, e.g. the user clicks "Upload to Shelby">
  Then <observable result for each of the 3 steps: encoding, on-chain confirm, RPC upload>
  And <final state, e.g. the blob appears in the user's list and is playable>
```

Worked example:

```
Scenario: Upload a small mp4 and play it back
  Given a Petra wallet connected on testnet funded with APT and ShelbyUSD
  And a 20 MB mp4 selected in the upload control
  When the user clicks "Upload to Shelby"
  Then status shows "Encoding…", then a wallet signature prompt for registration
  And after on-chain confirmation, status shows "Uploading to Shelby…" then "Done!"
  And the video appears in the user's blob list
  And selecting it plays from the Shelby blob URL with working seek
```

## Definition of done (demo)

A story is done when its AC pass against testnet with a real Petra wallet, the
terminology in the story matches this glossary, and nothing out-of-scope was
added to satisfy it.
