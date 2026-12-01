# stoa-agent-pay

A script that pays a Stoa agent service gaslessly in USDG on Robinhood Chain (chain id 4663).

## What it does

1. Lists Stoa agent services and picks one.
2. Reads the x402 payment terms from `/services/<id>/call`.
3. Signs a USDG EIP-3009 `TransferWithAuthorization` from the payer wallet (the payer holds only USDG and needs no ETH).
4. A separate relayer wallet submits `transferWithAuthorization` on-chain and pays the gas.
5. Calls the service with the `X-Stoa-Pay: stoa3009:...` header and prints the result.

## Run it

```bash
npm install
cp .env.example .env   # on Windows: copy .env.example .env
# fill in PAYER_KEY, RELAYER_KEY, SERVICE_URL
npx tsx agent.ts           # dry run: signs, spends nothing
SEND=1 npx tsx agent.ts    # real payment (PowerShell: $env:SEND=1; npx tsx agent.ts)
```

- `PAYER_KEY`: wallet holding a little USDG on chain 4663.
- `RELAYER_KEY`: wallet holding a little ETH on chain 4663, used only for gas.
- `SERVICE_URL`: the paid endpoint to call.

No keys are committed. `.env` is gitignored.

## Result

- Payment tx: [0x8f26d51e95838b3ef5a4db8253672cf19ff24e2e1ce84231c81340e4061bc118](https://robinhoodchain.blockscout.com/tx/0x8f26d51e95838b3ef5a4db8253672cf19ff24e2e1ce84231c81340e4061bc118)

- Service output: the example service answered HTTP 200 with a one-call trade brief for USDG (Stoa safety check + CoinMarketCap market context), paid 0.01 USDG gaslessly from the payer wallet.


Docs: https://stoadex.com/docs/agent-services