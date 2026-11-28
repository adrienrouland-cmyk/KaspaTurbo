"use client";

import { useEffect, useState } from "react";

/** Network chip in the sidebar. Demo: DAA score advances at Kaspa's 10 blocks/s; wire to a node RPC later. */
export function KaspaPulse() {
  const [daa, setDaa] = useState(412_806_340);

  useEffect(() => {
    const id = setInterval(() => setDaa((d) => d + 5), 500);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="glass-soft rounded-2xl p-3.5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-[13px] font-medium">
          <span className="pulse-dot size-1.5 rounded-full bg-[#2fb37a]" />
          Kaspa · Testnet 10
        </span>
        <span className="font-mono text-[10.5px] text-acier">10 BPS</span>
      </div>
      <p className="mt-2 font-mono text-[11px] text-acier">
        DAA <span className="tabular text-noir">{daa.toLocaleString("en-US")}</span>
      </p>
    </div>
  );
}
