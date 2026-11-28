import { balance, DEMO, quote } from "./quote.ts";

const [command, arg] = process.argv.slice(2);
try {
  let result;
  if (command === "quote") {
    const { header, ...offer } = await quote(arg ?? DEMO);
    result = offer;
  } else if (command === "balance") {
    result = await balance(arg);
  } else throw Error("Utilisation : npm run wallet -- quote [URL] | balance ADRESSE");
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Erreur wallet");
  process.exitCode = 1;
}

