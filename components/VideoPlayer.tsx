"use client";

import { useState } from "react";

interface VideoPlayerProps {
  blobUrl: string;
  blobName: string;
  onClose: () => void;
}

export function VideoPlayer({ blobUrl, blobName, onClose }: VideoPlayerProps) {
  const [copied, setCopied] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);

  async function copyUrl() {
    await navigator.clipboard.writeText(blobUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleVideoError(e: React.SyntheticEvent<HTMLVideoElement>) {
    const el = e.currentTarget;
    let msg = "Failed to load video.";
    if (el.networkState === el.NETWORK_NO_SOURCE) {
      msg = "Video could not be loaded — the blob may have expired or been deleted.";
    } else if (el.error?.code === MediaError.MEDIA_ERR_NETWORK) {
      msg = "Network error while loading video. Check your connection and try again.";
    } else if (el.error?.code === MediaError.MEDIA_ERR_DECODE) {
      msg = "Video format not supported by your browser.";
    }
    setVideoError(msg);
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex min-w-0 items-center gap-3">
        <button
          onClick={onClose}
          className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 19l-7-7 7-7"
            />
          </svg>
          <span className="hidden sm:inline">Back to list</span>
          <span className="sm:hidden">Back</span>
        </button>
        <h2
          className="min-w-0 truncate text-sm font-medium text-zinc-200"
          title={blobName}
        >
          {blobName}
        </h2>
      </div>

      {/* Player or error */}
      {videoError ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-6 py-12 text-center">
          <svg
            className="h-10 w-10 text-zinc-600"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <circle cx="12" cy="12" r="10" />
            <path strokeLinecap="round" d="M12 8v4M12 16h.01" />
          </svg>
          <p className="text-sm text-zinc-400">{videoError}</p>
          <button
            onClick={() => setVideoError(null)}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 transition-colors hover:border-zinc-500 hover:text-white"
          >
            Try again
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-black">
          {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
          <video
            key={blobUrl}
            src={blobUrl}
            controls
            autoPlay
            onError={handleVideoError}
            style={{ width: "100%", maxHeight: "70vh", display: "block" }}
          />
        </div>
      )}

      {/* URL bar */}
      <div className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 sm:px-4 sm:py-2.5">
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-zinc-500">
          {blobUrl}
        </span>
        <button
          onClick={copyUrl}
          className="shrink-0 rounded-md border border-zinc-700 px-2.5 py-1 text-xs text-zinc-400 transition-colors hover:border-zinc-500 hover:text-white"
        >
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
    </div>
  );
}
