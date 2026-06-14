"use client";

import { useState } from "react";
import { WalletConnect } from "@/components/WalletConnect";
import { VideoUpload } from "@/components/VideoUpload";
import { VideoList, type SelectedBlob } from "@/components/VideoList";
import { VideoPlayer } from "@/components/VideoPlayer";

export default function Home() {
  const [selectedBlob, setSelectedBlob] = useState<SelectedBlob | null>(null);

  const blobUrl = selectedBlob
    ? `https://api.testnet.shelby.xyz/shelby/v1/blobs/${selectedBlob.account}/${selectedBlob.name}`
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-white">
      <header className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
        <h1 className="text-lg font-semibold tracking-tight">Shelby Player</h1>
        <WalletConnect />
      </header>

      <main className="flex flex-1 flex-col gap-6 p-6">
        {selectedBlob && blobUrl ? (
          <VideoPlayer
            blobUrl={blobUrl}
            blobName={selectedBlob.name}
            onClose={() => setSelectedBlob(null)}
          />
        ) : (
          <>
            <VideoUpload />
            <VideoList selected={selectedBlob} onSelect={setSelectedBlob} onDeselect={() => setSelectedBlob(null)} />
          </>
        )}
      </main>
    </div>
  );
}
