"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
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

  useEffect(() => {
    // /app?demo=reset brings the demo back to "first connection"
    // /app?demo=ready starts with the master wallet already created (screenshots, pitch)
    const demo = new URLSearchParams(window.location.search).get("demo");
    if (demo === "reset") api.resetDemo();
    const boot = demo === "ready" && api.API_MODE === "demo" ? api.getMasterWallet().then((w) => w ?? api.createMasterWallet()) : Promise.resolve(null);
    boot
      .then(() => Promise.all([api.getMasterWallet(), api.listAgents()]))
      .then(([w, a]) => {
        setWallet(w);
        setAgents(a);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setReady(true));
  }, []);

  const createWallet = useCallback(async () => {
    setError(null);
    try {
      setWallet(await api.createMasterWallet());
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  }, []);

  const deploy = useCallback(async (req: api.DeployRequest, parentId?: string) => {
    const agent = await api.deployAgent(req, parentId);
    setAgents((a) => [...a, agent]);
    setWallet(await api.getMasterWallet());
    return agent;
  }, []);

  const setStatus = useCallback(async (id: string, status: "live" | "paused") => {
    const updated = await api.setAgentStatus(id, status);
    setAgents((a) => a.map((x) => (x.id === id ? updated : x)));
  }, []);

  return <Ctx.Provider value={{ ready, wallet, agents, error, createWallet, deploy, setStatus }}>{children}</Ctx.Provider>;
}

export function useTurbo() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useTurbo must be used inside <TurboProvider>");
  return s;
}
