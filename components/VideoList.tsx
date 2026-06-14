"use client";

import { useState } from "react";
import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { Aptos, AptosConfig, Network } from "@aptos-labs/ts-sdk";
import { ShelbyBlobClient } from "@shelby-protocol/sdk/browser";
import { useAccountBlobs } from "@shelby-protocol/react";
import { isVideo, formatBytes } from "@/lib/utils";

const aptosClient = new Aptos(new AptosConfig({ network: Network.TESTNET }));

export type SelectedBlob = {
  name: string;
  account: string;
};

interface VideoListProps {
  onSelect: (blob: SelectedBlob) => void;
  onDeselect: () => void;
  selected: SelectedBlob | null;
}

function SkeletonCard() {
  return (
    <div className="flex items-center justify-between rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="h-3.5 w-2/3 animate-pulse rounded bg-zinc-700" />
        <div className="h-2.5 w-1/3 animate-pulse rounded bg-zinc-700/60" />
      </div>
      <div className="ml-3 h-6 w-14 shrink-0 animate-pulse rounded-md bg-zinc-700" />
    </div>
  );
}

export function VideoList({ onSelect, onDeselect, selected }: VideoListProps) {
  const { connected, account, signAndSubmitTransaction } = useWallet();

  // blobNameSuffix of the card in "confirm delete" state
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  // blobNameSuffix of the card currently being deleted (tx in flight)
  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    data: blobs,
    isLoading,
    error,
    refetch,
    isFetching,
  } = useAccountBlobs({
    account: account?.address.toString() ?? "",
    pagination: { limit: 50, offset: 0 },
    enabled: connected && !!account,
  });

  if (!connected || !account) return null;

  const videos = blobs?.filter((b) => !b.isDeleted && isVideo(b.blobNameSuffix));

  async function handleDelete(blobNameSuffix: string) {
    setConfirmDelete(null);
    setDeleting(blobNameSuffix);
    setDeleteError(null);
    try {
      const payload = ShelbyBlobClient.createDeleteBlobPayload({ blobName: blobNameSuffix });
      const tx = await signAndSubmitTransaction({ data: payload });
      await aptosClient.waitForTransaction({ transactionHash: tx.hash });
      // If the deleted blob was playing, close the player
      if (selected?.name === blobNameSuffix) onDeselect();
      await refetch();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : String(err));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-widest text-zinc-400">
          Your Videos
          {videos && videos.length > 0 && (
            <span className="ml-2 rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-normal text-zinc-500">
              {videos.length}
            </span>
          )}
        </h2>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white disabled:opacity-40"
        >
          <svg
            className={`h-3 w-3 ${isFetching ? "animate-spin" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h5M20 20v-5h-5M4 9a9 9 0 0115-3.873M20 15a9 9 0 01-15 3.873"
            />
          </svg>
          Refresh
        </button>
      </div>

      {deleteError && (
        <div className="mb-4 rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-2.5 text-xs text-red-400">
          Delete failed: {deleteError}
        </div>
      )}

      {isLoading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-900/50 bg-red-950/20 px-4 py-3 text-sm text-red-400">
          Failed to load videos: {error.message}
        </div>
      )}

      {!isLoading && !error && videos?.length === 0 && (
        <p className="text-sm text-zinc-500">No video blobs found. Upload one above.</p>
      )}

      {videos && videos.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((blob) => {
            const accountStr = blob.owner.toString();
            const blobNameStr = blob.name.toString();
            const suffix = blob.blobNameSuffix;
            const isSelected = selected?.name === suffix && selected?.account === accountStr;
            const isConfirming = confirmDelete === suffix;
            const isBeingDeleted = deleting === suffix;

            return (
              <div
                key={blobNameStr}
                className={`rounded-lg border px-4 py-3 transition-colors ${
                  isBeingDeleted
                    ? "border-zinc-700 bg-zinc-800 opacity-50"
                    : isSelected
                      ? "border-violet-500 bg-violet-950/40"
                      : "border-zinc-700 bg-zinc-800 hover:border-zinc-600"
                }`}
              >
                {/* Name + size */}
                <div className="mb-2 min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-200" title={suffix}>
                    {suffix}
                  </p>
                  {blob.size > 0 && (
                    <p className="mt-0.5 text-xs text-zinc-500">{formatBytes(blob.size)}</p>
                  )}
                </div>

                {/* Actions row */}
                {isConfirming ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-zinc-400">Delete?</span>
                    <button
                      onClick={() => handleDelete(suffix)}
                      className="rounded-md bg-red-700 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-red-600"
                    >
                      Confirm
                    </button>
                    <button
                      onClick={() => setConfirmDelete(null)}
                      className="rounded-md border border-zinc-600 px-2.5 py-1 text-xs text-zinc-400 transition-colors hover:border-zinc-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onSelect({ name: suffix, account: accountStr })}
                      disabled={isBeingDeleted}
                      className="shrink-0 rounded-md bg-violet-600 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-40"
                    >
                      {isSelected ? "▶ Playing" : "▶ Play"}
                    </button>
                    <button
                      onClick={() => {
                        setDeleteError(null);
                        setConfirmDelete(suffix);
                      }}
                      disabled={isBeingDeleted}
                      title="Delete video"
                      className="rounded-md border border-zinc-700 p-1 text-zinc-500 transition-colors hover:border-red-700 hover:text-red-400 disabled:opacity-40"
                    >
                      {isBeingDeleted ? (
                        <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5M4 9a9 9 0 0115-3.873M20 15a9 9 0 01-15 3.873" />
                        </svg>
                      ) : (
                        <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
                        </svg>
                      )}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
