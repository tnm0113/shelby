"use client";

import { useRef, useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { Aptos, AptosConfig, Network } from "@aptos-labs/ts-sdk";
import {
  createDefaultErasureCodingProvider,
  generateCommitments,
  expectedTotalChunksets,
  ShelbyBlobClient,
  ERASURE_CODE_PARAMS,
  type BlobCommitments,
} from "@shelby-protocol/sdk/browser";
import { useShelbyClient } from "@shelby-protocol/react";
import { classifyError, formatBytes, type ErrorKind } from "@/lib/utils";

const aptosClient = new Aptos(new AptosConfig({ network: Network.TESTNET }));

const SIZE_WARN_BYTES = 100 * 1024 * 1024; // 100 MB

type Status =
  | { phase: "idle" }
  | { phase: "encoding" }
  | { phase: "registering" }
  | { phase: "uploading"; uploadedBytes: number; totalBytes: number }
  | { phase: "done"; blobUrl: string }
  | { phase: "error"; message: string; kind: ErrorKind; retryFrom: "register" | "upload" | null };


export function VideoUpload() {
  const { connected, account, signAndSubmitTransaction } = useWallet();
  const shelbyClient = useShelbyClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>({ phase: "idle" });

  // Persisted between retries so we don't re-encode
  const encodedRef = useRef<{ data: Uint8Array; commitments: BlobCommitments } | null>(null);

  if (!connected || !account) return null;

  const busy =
    status.phase === "encoding" ||
    status.phase === "registering" ||
    status.phase === "uploading";

  async function runUpload(startFrom: "encode" | "register" | "upload") {
    if (!file || !account) return;

    try {
      let data: Uint8Array;
      let commitments: BlobCommitments;

      if (startFrom === "encode" || !encodedRef.current) {
        // Step 1 — Encode
        setStatus({ phase: "encoding" });
        data = new Uint8Array(await file.arrayBuffer());
        const provider = await createDefaultErasureCodingProvider();
        commitments = await generateCommitments(provider, data);
        encodedRef.current = { data, commitments };
      } else {
        ({ data, commitments } = encodedRef.current);
      }

      if (startFrom !== "upload") {
        // Step 2 — Register on Aptos
        setStatus({ phase: "registering" });
        const payload = ShelbyBlobClient.createRegisterBlobPayload({
          account: account.address,
          blobName: file.name,
          blobMerkleRoot: commitments.blob_merkle_root,
          numChunksets: expectedTotalChunksets(commitments.raw_data_size),
          expirationMicros: (Date.now() + 1000 * 60 * 60 * 24 * 30) * 1000,
          blobSize: commitments.raw_data_size,
          encoding: ERASURE_CODE_PARAMS.ClayCode_16Total_10Data_13Helper.enumIndex,
        });

        try {
          const tx = await signAndSubmitTransaction({ data: payload });
          await aptosClient.waitForTransaction({ transactionHash: tx.hash });
        } catch (err) {
          const { message, kind } = classifyError(err);
          setStatus({ phase: "error", message, kind, retryFrom: "register" });
          return;
        }
      }

      // Step 3 — Upload to Shelby RPC
      setStatus({ phase: "uploading", uploadedBytes: 0, totalBytes: data.byteLength });
      try {
        await shelbyClient.rpc.putBlob({
          account: account.address,
          blobName: file.name,
          blobData: data,
          onProgress: (p) =>
            setStatus({
              phase: "uploading",
              uploadedBytes: p.uploadedBytes,
              totalBytes: p.totalBytes,
            }),
        });
      } catch (err) {
        const { message, kind } = classifyError(err);
        setStatus({ phase: "error", message, kind, retryFrom: "upload" });
        return;
      }

      const blobUrl = `https://api.testnet.shelby.xyz/shelby/v1/blobs/${account.address}/${file.name}`;
      setStatus({ phase: "done", blobUrl });
    } catch (err) {
      const { message, kind } = classifyError(err);
      setStatus({ phase: "error", message, kind, retryFrom: null });
    }
  }

  const sizeWarning = file && file.size > SIZE_WARN_BYTES;

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:p-6">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-zinc-400">
        Upload Video
      </h2>

      {/* File picker */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            setStatus({ phase: "idle" });
            encodedRef.current = null;
          }}
        />
        <button
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-40"
        >
          {file ? "Change file" : "Choose file"}
        </button>
        {file && (
          <span className="text-sm text-zinc-400">
            <span className="font-medium text-zinc-200">{file.name}</span>{" "}
            <span className="text-zinc-600">({formatBytes(file.size)})</span>
          </span>
        )}
      </div>

      {sizeWarning && (
        <p className="mb-4 rounded-lg border border-amber-800/50 bg-amber-950/30 px-3 py-2 text-xs text-amber-400">
          ⚠ This file is {formatBytes(file.size)}, which may be slow on testnet. Files under 100 MB
          work best for demo purposes.
        </p>
      )}

      {/* Upload button */}
      <button
        onClick={() => runUpload("encode")}
        disabled={!file || busy}
        className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Upload to Shelby
      </button>

      {/* Status */}
      {status.phase !== "idle" && (
        <div className="mt-4 rounded-lg bg-zinc-800 px-4 py-3 text-sm">
          {status.phase === "encoding" && (
            <span className="text-zinc-300">⏳ Encoding file...</span>
          )}
          {status.phase === "registering" && (
            <span className="text-zinc-300">
              ✍️ Registering on Aptos — approve the transaction in your wallet
            </span>
          )}
          {status.phase === "uploading" && (
            <div className="space-y-2">
              <span className="text-zinc-300">
                ⬆️ Uploading to Shelby...{" "}
                <span className="text-zinc-500">
                  {formatBytes(status.uploadedBytes)} / {formatBytes(status.totalBytes)}
                </span>
              </span>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-700">
                <div
                  className="h-full rounded-full bg-violet-500 transition-all"
                  style={{
                    width:
                      status.totalBytes > 0
                        ? `${Math.round((status.uploadedBytes / status.totalBytes) * 100)}%`
                        : "0%",
                  }}
                />
              </div>
            </div>
          )}
          {status.phase === "done" && (
            <div className="space-y-1">
              <p className="text-emerald-400">✓ Done!</p>
              <p className="break-all text-xs text-zinc-500">{status.blobUrl}</p>
              <a
                href={status.blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-violet-400 underline hover:text-violet-300"
              >
                View blob
              </a>
            </div>
          )}
          {status.phase === "error" && (
            <div className="space-y-3">
              <p className="text-red-400">⚠ {status.message}</p>
              {status.kind === "funding" && (
                <div className="space-y-1 text-xs text-zinc-400">
                  <p className="font-medium text-zinc-300">To get testnet tokens:</p>
                  <ul className="list-inside list-disc space-y-0.5">
                    <li>
                      APT (gas):{" "}
                      <a
                        href="https://aptos.dev/en/network/faucet"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-violet-400 underline hover:text-violet-300"
                      >
                        Aptos Testnet Faucet
                      </a>
                    </li>
                    <li>
                      ShelbyUSD:{" "}
                      <a
                        href="https://docs.shelby.xyz"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-violet-400 underline hover:text-violet-300"
                      >
                        Shelby Faucet (docs)
                      </a>
                    </li>
                  </ul>
                </div>
              )}
              {status.retryFrom && status.retryFrom !== null && (
                <button
                  onClick={() => runUpload(status.retryFrom!)}
                  className="rounded-md bg-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-600"
                >
                  {status.retryFrom === "register"
                    ? "Retry registration (skip re-encoding)"
                    : "Retry upload (skip re-encoding)"}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
