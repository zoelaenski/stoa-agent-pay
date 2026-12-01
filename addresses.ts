import "dotenv/config";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";

console.log("Payer:  ", privateKeyToAccount(process.env.PAYER_KEY as Hex).address);
console.log("Relayer:", privateKeyToAccount(process.env.RELAYER_KEY as Hex).address);