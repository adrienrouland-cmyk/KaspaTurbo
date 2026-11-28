import type { Metadata } from "next";
import { Sidebar } from "@/components/app/Sidebar";
import { TurboProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Turbo Finance · App",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-root relative isolate min-h-svh p-2.5 sm:p-4">
      <div aria-hidden className="app-backdrop" />
      <div className="glass-frame flex min-h-[calc(100svh-20px)] flex-col gap-4 rounded-[26px] p-3 sm:min-h-[calc(100svh-32px)] sm:rounded-[30px] lg:flex-row lg:items-start lg:gap-3 lg:p-3">
        <TurboProvider>
          <Sidebar />
          <main className="min-w-0 flex-1 rounded-[22px] lg:bg-white/25 lg:p-6 lg:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.55)] xl:p-8">
            {children}
          </main>
        </TurboProvider>
      </div>
    </div>
  );
}
