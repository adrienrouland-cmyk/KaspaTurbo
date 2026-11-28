"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TurboLockup } from "@/components/brand/TurboMark";
import { IconDatabase, IconGrid, IconPulse, IconRocket, IconSettings, IconVault } from "./Icons";
import { KaspaPulse } from "./KaspaPulse";

const MAIN = [
  { href: "/app", label: "Dashboard", Icon: IconGrid },
  { href: "/app/deploy", label: "Launch & deploy", Icon: IconRocket },
  { href: "/app/visualizer", label: "Visualizer", Icon: IconPulse },
];

const SOON = [
  { label: "Data", Icon: IconDatabase },
  { label: "Treasury", Icon: IconVault },
];

export function Sidebar() {
  const path = usePathname();
  const isActive = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

  return (
    <aside className="flex shrink-0 flex-col gap-4 lg:sticky lg:top-7 lg:h-[calc(100svh-56px)] lg:w-[248px] lg:gap-0 lg:pb-1">
      <div className="flex items-center justify-between px-2 pt-1 lg:px-3 lg:pt-3">
        <Link href="/" aria-label="Turbo Finance home">
          <TurboLockup size={28} />
        </Link>
      </div>

      {/* mobile: horizontal pills; desktop: vertical list */}
      <nav aria-label="App" className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:mx-0 lg:mt-10 lg:flex-col lg:overflow-visible lg:px-0">
        <p className="kicker hidden px-3 pb-2 lg:block">Main</p>
        {MAIN.map(({ href, label, Icon }) => (
          <Link key={href} href={href} className="nav-item shrink-0" aria-current={isActive(href) ? "page" : undefined}>
            <Icon />
            {label}
          </Link>
        ))}

        <p className="kicker hidden px-3 pb-2 pt-7 lg:block">Next up</p>
        {SOON.map(({ label, Icon }) => (
          <span key={label} className="nav-item max-lg:hidden!" aria-disabled="true">
            <Icon />
            {label}
            <span className="ml-auto rounded-full bg-white/60 px-2 py-0.5 font-mono text-[10px] tracking-wide text-acier">SOON</span>
          </span>
        ))}
      </nav>

      <div className="mt-auto hidden flex-col gap-2 lg:flex">
        <span className="nav-item" aria-disabled="true">
          <IconSettings />
          Settings
        </span>
        <KaspaPulse />
      </div>
    </aside>
  );
}
