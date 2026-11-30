import "dotenv/config";
import { createPublicClient, createWalletClient, defineChain, http, parseAbi, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const BASE = "https://stoadex.com/api/v1";
const USDG = "0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168" as const;

const chain = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.mainnet.chain.robinhood.com"] } },
});

const ABI = parseAbi([
  "function transferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce,uint8 v,bytes32 r,bytes32 s)",
]);

const TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

async function getJson(url: string) {
  const res = await fetch(url);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Non-JSON from ${url} (${res.status}): ${text.slice(0, 200)}`);
  }
}

async function main() {
  const payer = privateKeyToAccount(process.env.PAYER_KEY as Hex);
  console.log("Payer:", payer.address);

  // 1. Find a service
  const list = await getJson(`${BASE}/services`);
  const services = Array.isArray(list) ? list : list.services;
  const svc = services.find((s: any) => s.id === process.env.SERVICE_ID) ?? services[0];
  console.log("Service:", svc.id, "| endpoint:", svc.endpoint);

  // 2. Get the payment terms (the "402")
  const call = await getJson(`${BASE}/services/${svc.id}/call`);
  const x = call.x402;
  if (!x) throw new Error("No x402 block in /call answer: " + JSON.stringify(call));
  console.log("x402 block:", JSON.stringify(x, null, 2));

  // 3. Sign the EIP-3009 authorization (no gas, no ETH)
  const value = BigInt(x.maxAmountRequired);
  const validBefore = BigInt(Math.floor(Date.now() / 1000) + 3000);
  const d = x.sign?.domain ?? {};
  const domain = {
    name: d.name ?? "Global Dollar",
    version: d.version ?? "1",
    chainId: Number(d.chainId ?? 4663),
    verifyingContract: (d.verifyingContract ?? x.asset ?? USDG) as Hex,
  };
  const message = {
    from: payer.address,
    to: x.payTo as Hex,
    value,
    validAfter: 0n,
    validBefore,
    nonce: x.nonce as Hex,
  };
  const sig = await payer.signTypedData({
    domain,
    types: TYPES,
    primaryType: "TransferWithAuthorization",
    message,
  });
  console.log("Signed authorization for", value.toString(), "(6 decimals) to", x.payTo);

  if (process.env.SEND !== "1") {
    console.log("Dry run only. Set SEND=1 to submit and pay for real.");
    return;
  }

  // 4. Submit on-chain. The payer pays no gas; the relayer key does.
  const relayer = privateKeyToAccount(process.env.RELAYER_KEY as Hex);
  const pub = createPublicClient({ chain, transport: http() });
  const wallet = createWalletClient({ account: relayer, chain, transport: http() });
  let v = parseInt(sig.slice(130, 132), 16);
  if (v < 27) v += 27;
  const hash = await wallet.writeContract({
    address: USDG,
    abi: ABI,
    functionName: "transferWithAuthorization",
    args: [
      payer.address,
      x.payTo as Hex,
      value,
      0n,
      validBefore,
      x.nonce as Hex,
      v,
      ("0x" + sig.slice(2, 66)) as Hex,
      ("0x" + sig.slice(66, 130)) as Hex,
    ],
  });
  console.log("TX HASH:", hash);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  console.log("Confirmed in block", receipt.blockNumber.toString());

  // 5. Call the service with proof of payment
  const paymentId = String(x.header["X-Stoa-Pay"]).split(":")[2];
  const header = `stoa3009:${svc.id}:${paymentId}:${receipt.blockNumber}:${payer.address}`;
  console.log("X-Stoa-Pay:", header);
  const url = process.env.SERVICE_URL ?? svc.endpoint;
  const res = await fetch(url, { headers: { "X-Stoa-Pay": header } });
  console.log("Service answered", res.status);
  console.log(await res.text());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});