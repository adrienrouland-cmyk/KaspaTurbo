import Link from "next/link";
import { TurboLockup } from "@/components/brand/TurboMark";

export default function Landing() {
  return (
    <main className="relative isolate min-h-svh overflow-hidden bg-noir">
      {/* Background: dithered coins, anchored right, fading into black on the left */}
      <div
        aria-hidden
        className="absolute inset-y-0 right-0 -z-10 w-full overflow-hidden md:w-[62%] [mask-image:linear-gradient(to_top,transparent_30%,black_62%)] md:[mask-image:linear-gradient(to_right,transparent,black_40%)]"
      >
        <div
          className="bg-drift absolute inset-0 bg-cover bg-center md:bg-right"
          style={{ backgroundImage: "url(/bg-coins.webp)" }}
        />
      </div>

      <header className="flex items-center justify-between px-[max(20px,env(safe-area-inset-left))] py-6 md:px-12">
        <Link href="/" aria-label="Turbo Finance home">
          <TurboLockup />
        </Link>
        <Link href="/app" className="btn-open">
          Open app <span aria-hidden>→</span>
        </Link>
      </header>

      <section className="flex min-h-[calc(100svh-86px)] flex-col justify-end px-[max(20px,env(safe-area-inset-left))] pb-[12vh] md:justify-center md:px-12 md:pb-0">
        <div className="max-w-3xl">
          <h1 className="rise rise-2 text-[clamp(3rem,9vw,7.5rem)] font-medium leading-[0.92] tracking-[-0.045em] text-balance">
            The agentic
            <br />
            <span className="metal">Payment OS.</span>
          </h1>
          <p className="rise rise-3 mt-7 max-w-md text-lg leading-relaxed text-alu md:text-xl">
            Let your agents pay your bills.
          </p>
        </div>
      </section>

      <footer className="absolute inset-x-0 bottom-0 flex justify-between px-[max(20px,env(safe-area-inset-left))] py-5 font-mono text-[11px] tracking-wide text-acier md:px-12">
        <span>© 2026 Turbo Finance</span>
        <span className="hidden sm:inline">Build AI on Kaspa · EPITA</span>
      </footer>
    </main>
  );
}
