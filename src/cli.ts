import { balance, DEMO, quote } from "./quote.ts";

import { Ledger } from "./ledger.ts";

const [command, arg, recipient, limit] = process.argv.slice(2);
try {
  let result;
  if (command === "quote") {
    const { header, ...offer } = await quote(arg ?? DEMO);
    result = offer;
  } else if (command === "balance") {
    result = await balance(arg);
  } else if (command === "purchase") {
    const { purchase } = await import("./purchase.ts");
    result = await purchase(arg, recipient, limit);
  } else if (command === "approve") {
    const offer = await quote(arg);
    if (!offer.payable || offer.payTo !== recipient)
      throw Error("Check merchant address and quote compatibility.");
    const ledger = new Ledger();
    result = {
      mission: ledger.approve(offer.url, recipient, limit),
      budgetSompi: limit,
    };
    ledger.db.close();
  } else if (command === "status") {
    const ledger = new Ledger();
    result = ledger.status(arg);
    ledger.db.close();
  } else
    throw Error(
      "Usage: wallet quote [URL] | balance ADDRESS | approve URL PAY_TO LIMIT | status MISSION | purchase MISSION PURCHASE_ID QUOTE_ID",
    );
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Wallet error");
  process.exitCode = 1;
}
