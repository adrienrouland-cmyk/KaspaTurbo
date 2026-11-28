import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { Ledger } from "../src/ledger.ts";
import { readSession, bindChildSession } from "../src/session.ts";
import { purchase } from "../src/purchase.ts";
import { quote } from "../src/quote.ts";
import { runWalletAgent } from "../src/codex-run.ts";
import { rebroadcast } from "./rebroadcast.ts";

const [role, sessionFile, checkout] = process.argv.slice(2);
const ledger = new Ledger();
const mandate = readSession(sessionFile);
const mission = ledger.mission(mandate);
const server = new McpServer({ name: "turbo-" + role, version: "1" });
const text = (data: unknown) => ({
  content: [{ type: "text" as const, text: JSON.stringify(data) }],
});
if (role === "parent" && !mission.parent) {
  server.registerTool(
    "launch_researcher",
    {
      description:
        "Allocate 3 TKAS and start a separate Codex researcher who can buy the approved report once.",
      inputSchema: { task: z.string().min(1).max(2000) },
    },
    async ({ task }) => {
      const child = ledger.delegate(mandate, "research", "300000000");
      bindChildSession(sessionFile, "research", child);
      const worker = await runWalletAgent(
        "research",
        [
          fileURLToPath(import.meta.url),
          "child",
          sessionFile + ".children/research.session",
          checkout,
        ],
        ["wallet_status", "quote", "purchase_report"],
        "You are the delegated researcher. Use the research MCP wallet tools to check your budget, get the quote and buy the report once. Use its contents to answer the task. Include price, fee, remaining budget and transaction ID. If settlement is pending, retry the same purchase_report. Task: " +
          task,
      );
      const order = ledger.order(child, "acquisition-report");
      const receipt = order?.result && JSON.parse(order.result);
      if (
        !worker.calls.includes("purchase_report") ||
        receipt?.status !== "delivered"
      )
        throw Error("Researcher did not complete delivery: " + worker.message);
      return text({
        researcher: worker,
        txid: receipt.txid,
        remaining: ledger.status(child).available,
      });
    },
  );
} else if (role === "child" && mission.parent) {
  const offer = async () => {
    const q = await quote(mission.url);
    if (
      q.payTo !== mission.payTo ||
      q.amount !== "20000000" ||
      q.fee !== "300000" ||
      !q.payable ||
      q.merchantMode !== "tn10"
    )
      throw Error(
        "Route, price or network differs from the authorized TN10 report.",
      );
    return q;
  };
  server.registerTool(
    "wallet_status",
    { description: "Read your own TKAS research budget in sompis." },
    async () => {
      const { available, spent, reserved } = ledger.status(mandate);
      const allocation = ledger.db
        .prepare("SELECT allocation FROM delegations WHERE child=?")
        .get(mandate);
      return text({
        role: "researcher",
        network: "kaspa:testnet-10",
        allocatedSompi: String(allocation?.allocation),
        availableSompi: available,
        spentSompi: spent,
        reservedSompi: reserved,
      });
    },
  );
  server.registerTool(
    "quote",
    { description: "Get the approved report's quote ID, price and fee." },
    async () => {
      const { header, ...q } = await offer();
      return text(q);
    },
  );
  server.registerTool(
    "purchase_report",
    {
      description:
        "Pay for and retrieve the report. Repeating this tool recovers the same order.",
      inputSchema: { quoteId: z.string().regex(/^[0-9a-f]{64}$/) },
    },
    async ({ quoteId }) => {
      const id = "acquisition-report";
      const q = await offer();
      const prior = ledger.order(mandate, id);
      if (quoteId !== q.id && quoteId !== prior?.quoteId)
        throw Error("Unexpected quote ID.");
      const boundQuote = prior?.quoteId ?? q.id;
      let result;
      try {
        result = await purchase(mandate, id, boundQuote);
      } catch (error) {
        const saved = ledger.order(mandate, id);
        if (
          !saved?.proof ||
          !/Settlement (pending|unconfirmed)/.test(String(error))
        )
          throw error;
        await rebroadcast(checkout, saved);
        result = await purchase(mandate, id, boundQuote);
      }
      return text({
        ...result,
        reusedDeliveredReceipt: Boolean(prior?.result),
        remainingSompi: ledger.status(mandate).available,
      });
    },
  );
} else throw Error("The agent role does not match its spending mandate.");
await server.connect(new StdioServerTransport());
