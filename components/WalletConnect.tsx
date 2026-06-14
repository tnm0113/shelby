"use client";

import { useWallet } from "@aptos-labs/wallet-adapter-react";
import { useState, useRef, useEffect } from "react";
import { shorten } from "@/lib/utils";

export function WalletConnect() {
  const { connected, account, connect, disconnect, wallets } = useWallet();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  if (connected && account) {
    return (
      <div className="flex items-center gap-3">
        <span className="font-mono text-sm text-zinc-300">
          {shorten(account.address.toString())}
        </span>
        <button
          onClick={() => disconnect()}
          className="rounded-lg border border-zinc-600 px-3 py-1.5 text-sm text-zinc-300 transition-colors hover:border-zinc-400 hover:text-white"
        >
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="rounded-lg bg-violet-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-violet-500"
      >
        Connect Wallet
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-56 rounded-xl border border-zinc-700 bg-zinc-900 p-2 shadow-xl">
          {wallets.length === 0 && (
            <p className="px-3 py-2 text-sm text-zinc-400">
              No wallets detected
            </p>
          )}
          {wallets.map((wallet) => (
            <button
              key={wallet.name}
              onClick={() => {
                connect(wallet.name);
                setOpen(false);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-200 transition-colors hover:bg-zinc-800"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={wallet.icon} alt={wallet.name} className="h-6 w-6 rounded" />
              {wallet.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
