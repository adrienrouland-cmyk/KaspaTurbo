import Link from "next/link";
import { IconBell, IconPlus, IconSearch } from "./Icons";

export function PageHeader({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div>
        <p className="kicker">{kicker}</p>
        <h1 className="mt-2 text-[clamp(2rem,4vw,2.75rem)] font-medium leading-none tracking-[-0.035em]">{title}</h1>
        {sub && <p className="mt-2.5 text-[15px] text-[#5b5f66]">{sub}</p>}
      </div>
      <div className="flex items-center gap-2">
        <label className="glass-soft flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-full px-4 text-[13px] text-acier md:w-64 md:flex-none">
          <IconSearch />
          <input
            className="min-w-0 flex-1 bg-transparent text-noir outline-none placeholder:text-acier"
            placeholder="Search agents, bills, tx…"
            aria-label="Search"
          />
          <kbd className="hidden rounded-md bg-white/70 px-1.5 py-0.5 font-mono text-[10px] text-acier sm:inline">⌘K</kbd>
        </label>
        <button className="icon-btn glass-soft relative" aria-label="Notifications">
          <IconBell />
          <span className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-turbo" />
        </button>
        <Link href="/app/deploy" className="btn-open hidden sm:inline-flex">
          <IconPlus />
          Deploy agent
        </Link>
      </div>
    </header>
  );
}
