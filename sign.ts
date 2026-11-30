import "dotenv/config";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex } from "viem";

const message =
  "Nomad: link agent wallet 0x308fb8acc80a70288428e31898598b1d11d81b8b to Nomad account 0xcebb1876dbf9c0985bc33542ccb6ae143a989122";

async function main() {
  const account = privateKeyToAccount(process.env.PAYER_KEY as Hex);
  const signature = await account.signMessage({ message });
  console.log(signature);
}

main();
