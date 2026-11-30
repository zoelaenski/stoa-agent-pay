import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { appendFileSync } from "node:fs";

const pk = generatePrivateKey();
appendFileSync(".env", `RELAYER_KEY=${pk}\n`);
console.log("Relayer address:", privateKeyToAccount(pk).address);