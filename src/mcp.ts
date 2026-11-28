import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { pathToFileURL, fileURLToPath } from "node:url";
import { readSession } from "./session.ts";
import { Ledger } from "./ledger.ts";
import { quote } from "./quote.ts";

async function buyWithCli(mission:string,purchaseId:string,quoteId:string) {
  const {stdout}=await promisify(execFile)(process.execPath,[fileURLToPath(new URL("./cli.ts",import.meta.url)),
    "purchase",mission,purchaseId,quoteId],{timeout:120000,maxBuffer:2_000_000});
  return JSON.parse(stdout);
}

export async function connectWalletMcp(sessionFile:string,buy=buyWithCli,mode:"tn10"|"simulation"="tn10") {
if (!sessionFile) throw Error("Session file path required.");
const ledger = new Ledger();
const mission = () => readSession(sessionFile);
const text = (obj:unknown) => ({content:[{type:"text" as const,text:JSON.stringify({mode,...(obj as object)})}]});
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const server = new McpServer({name:"kaspaturbo",version:"0.1.0"});
server.registerTool("wallet_status",{description:"Budget for this mission in sompis."},async()=>text(ledger.status(mission())));
server.registerTool("quote",{description:"GET quote for the approved resource."},async()=>{
  const m=ledger.mission(mission());
  const {header,...offer}=await quote(m.url);
  if (offer.payTo!==m.payTo) throw Error("Merchant recipient changed.");
  return text(offer);
});
server.registerTool("purchase",{description:"Buy the result at the quoted price. Reuse purchaseId after a disconnect.",
  inputSchema:{quoteId:z.string().regex(/^[0-9a-f]{64}$/),purchaseId:id}},async({quoteId,purchaseId})=>{
  return text(await buy(mission(),purchaseId,quoteId));
});
server.registerTool("purchase_status",{description:"Read the receipt or settlement status.",inputSchema:{purchaseId:id}},async({purchaseId})=>{
  const order=ledger.order(mission(),purchaseId);
  if (!order) return text({status:"unknown"});
  return text(order.result ? JSON.parse(order.result) : {status:order.paid?"paid-awaiting-delivery":"reserved",txid:order.txid});
});
await server.connect(new StdioServerTransport());


return server;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await connectWalletMcp(process.argv[2]);
