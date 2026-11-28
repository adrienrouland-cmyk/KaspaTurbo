"use client";

import { useState } from "react";
import { shortAddr } from "@/lib/api";
import { useTurbo } from "@/lib/store";
import { TurboMark } from "@/components/brand/TurboMark";
import { IconCheck, IconPlus } from "./Icons";

export const KAS_EUR = 0.088; // demo rate, replace with a price feed

export function Spinner() {
  return <span aria-hidden className="inline-block size-3.5 animate-spin rounded-full border-[1.5px] border-current border-r-transparent" />;
}

/** First connection: create the master wallet. Afterwards: "Account 1" banner with address and balance. */
export function WalletBar() {
  const { ready, wallet, createWallet, error } = useTurbo();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!ready) return <div className="glass h-[74px] animate-pulse !rounded-[18px]" aria-hidden />;

  if (!wallet) {
    return (
      <section className="glass flex flex-col gap-4 !rounded-[20px] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-noir text-craie">
            <TurboMark size={26} small />
          </span>
          <div>
            <h2 className="text-[17px] font-medium tracking-[-0.01em]">Welcome to Turbo. Start with your master wallet.</h2>
            <p className="mt-0.5 text-[13.5px] text-[#5b5f66]">Your treasury on Kaspa. Every agent wallet and mandate is funded from it.</p>
            {error && <p className="mt-1 text-[12.5px] text-[#c2453a]">Could not create the wallet: {error}</p>}
          </div>
        </div>
        <button
          className="btn-open h-11! justify-center px-5! text-[15px]!"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await createWallet();
            } catch {
              // the store keeps the message and the card shows it
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? (
            <>
              <Spinner /> Creating on Kaspa…
            </>
          ) : (
            <>
              <IconPlus /> Create your master wallet
            </>
          )}
        </button>
      </section>
    );
  }

  return (
    <section className="glass flex flex-wrap items-center gap-x-6 gap-y-3 !rounded-[18px] px-4 py-3.5 sm:px-5">
      <span className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-noir text-craie">
          <TurboMark size={20} small />
        </span>
        <span className="text-[15px] font-medium">{wallet.label}</span>
      </span>
      <button
        className="flex items-center gap-2 rounded-full bg-white/60 px-3 py-1.5 font-mono text-[12px] text-[#4a4d53] transition hover:bg-white"
        title={wallet.address}
        onClick={() => {
          navigator.clipboard?.writeText(wallet.address);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
      >
        {shortAddr(wallet.address)}
        <span className="text-acier">{copied ? <IconCheck size={12} /> : "copy"}</span>
      </button>
      <span className="ml-auto flex items-baseline gap-3">
        <span className="text-[20px] tabular tracking-[-0.02em]">
          {(wallet.network && error) || wallet.balanceSompi === null ? "—" : wallet.balanceKas.toLocaleString("en-US", { maximumFractionDigits: 4 })}{" "}
          <span className="text-[13px] text-acier">{wallet.network?.includes("testnet") ? "TKAS" : "KAS"}</span>
        </span>
        <span className="font-mono text-[11.5px] text-acier">
          {wallet.network ? <a href={`https://api-tn10.kaspa.org/addresses/${wallet.address}/balance`} rel="noreferrer" target="_blank" className="underline underline-offset-4">{error || wallet.balanceSompi === null ? "Balance unavailable · check TN10" : "Verify balance on TN10 ↗"}</a> : `≈ €${((wallet.balanceKas * KAS_EUR) / 1000).toFixed(1)}K`}
        </span>
      </span>
    </section>
  );
}
