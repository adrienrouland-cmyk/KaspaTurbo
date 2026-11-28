"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import * as api from "./api";

type Store = {
  ready: boolean;
  wallet: api.MasterWallet | null;
  agents: api.AgentRecord[];
  error: string | null;
  createWallet: () => Promise<void>;
  deploy: (req: api.DeployRequest, parentId?: string) => Promise<api.AgentRecord>;
  setStatus: (id: string, status: "live" | "paused") => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

/** App-wide state: master wallet + fleet, loaded from the backend (or demo mode). */
export function TurboProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [wallet, setWallet] = useState<api.MasterWallet | null>(null);
  const [agents, setAgents] = useState<api.AgentRecord[]>([]);
  const [error, setError] = useState<string | null>(null);

  const revision = useRef(0);

  useEffect(() => {
    // /app?demo=reset brings the demo back to "first connection"
    // /app?demo=ready starts with the master wallet already created (screenshots, pitch)
    const demo = new URLSearchParams(window.location.search).get("demo");
    if (demo === "reset") api.resetDemo();
    const boot = demo === "ready" && api.API_MODE === "demo" ? api.getMasterWallet().then((w) => w ?? api.createMasterWallet()) : Promise.resolve(null);
    let active = true;
    let loading = false;
    async function refresh() {
      if (!active || loading) return;
      loading = true;
      const current = revision.current;
      try {
        const [w, a] = await Promise.all([api.getMasterWallet(), api.listAgents()]);
        if (active && current === revision.current) {
          setWallet(w);
          setAgents(a);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Refresh failed");
      } finally {
        loading = false;
        if (active) setReady(true);
      }
    }
    const visibleRefresh = () => { if (!document.hidden) void refresh(); };
    void boot.then(refresh).catch((e: Error) => { if (active) { setError(e.message); setReady(true); } });
    const live = api.API_MODE === "live";
    const timer = live ? window.setInterval(visibleRefresh, 6000) : undefined;
    if (live) document.addEventListener("visibilitychange", visibleRefresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", visibleRefresh);
    };
  }, []);

  const createWallet = useCallback(async () => {
    setError(null);
    try {
      const created = await api.createMasterWallet();
      revision.current++;
      setWallet(created);
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  }, []);

  const deploy = useCallback(async (req: api.DeployRequest, parentId?: string) => {
    const agent = await api.deployAgent(req, parentId);
    revision.current++;
    setAgents((a) => [...a.filter(row => row.id !== agent.id), agent]);
    setWallet(await api.getMasterWallet());
    return agent;
  }, []);

  const setStatus = useCallback(async (id: string, status: "live" | "paused") => {
    const updated = await api.setAgentStatus(id, status);
    revision.current++;
    setAgents((a) => a.map((x) => (x.id === id ? updated : x)));
  }, []);

  return <Ctx.Provider value={{ ready, wallet, agents, error, createWallet, deploy, setStatus }}>{children}</Ctx.Provider>;
}

export function useTurbo() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useTurbo must be used inside <TurboProvider>");
  return s;
}
