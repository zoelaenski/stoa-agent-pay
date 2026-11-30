import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { appendFileSync, existsSync } from "node:fs";

if (existsSync(".env")) {
  console.log(".env already exists, not overwriting");
  process.exit(1);
}

const pk = generatePrivateKey();
appendFileSync(".env", `PAYER_KEY=${pk}\n`);
console.log("Payer address:", privateKeyToAccount(pk).address);