# Splitpad — Fee-split launchpad on Ammora

A production-shaped, wallet-connected launchpad for **Ammora** on **GIWA Sepolia (chain ID 91342)**.
It creates a token on Ammora's ALC launch curve with a **Creator / Partner fee split**, and it
creates **immutable multi-wallet fee vaults (AFS/DFS)** for splitting collected fees 2–5 ways.

Built for the **Ammora Season 2 builder mission** with the public `@ammora-protocol/sdk@0.3.9`.

> **Testnet only.** GIWA Sepolia is Ammora's public test network. These addresses, tokens and
> balances carry no mainnet value. Ammora has not announced a mainnet deployment or an audit.

---

## 1. What the app actually does

Every state change is planned by the SDK, simulated against live GIWA state, and then signed by
the user's wallet. The app never holds a private key and never submits a transaction on its own.

| Screen | What happens | SDK surface |
| --- | --- | --- |
| **Launch** | Token name/symbol/description, sale supply, graduation target, template Config, and a **Creator/Partner split slider** (`creatorShareOfNonProtocolBps`, 0–10000). Live preview: Protocol 20% / Creator / Partner of every 1 WETH of trading fees. | `deriveConfig` (built on `buildSingleSegmentCurve`, `concentratedDepositQuote`, `assertAmmoraV4Config`), `getAmmoraV4ConfigAtBlock`, `verifyAmmoraPortableDeploymentAtBlock`, `AmmoraPortableLifecyclePlanner.planConfigRegistration`, `AmmoraPortableLaunchPlanner.planCreate`, `decodeAmmoraPortableLifecycleEvents` |
| **Trade** | Reads the live curve, quotes a buy/sell with integer math, shows the enforced minimum received from your slippage tolerance, then approves and swaps. | `AmmoraV4LaunchCurveClient.getState / quoteExactInput / planSwapExactInput / getMigrationProgressAtBlock`, `planERC20Approvals` |
| **Fee vault** | 2–5 recipients with integer weights → immutable AFS vault. Read total funded/claimed/liability and per-recipient claimable, fund the vault with an exact approved amount, and claim your own index. | `AFSFactoryClient.planCreateVault`, `AFSClient.getState / planCappedDirectFundingWithApproval / getClaimPreview / planClaim` |
| **SDK & contracts** | Reviewed deployment addresses, registry `nextConfigId`, lifecycle, and the quarantined legacy Config. | deployment catalog from the SDK |

The **SDK preflight & calldata** panel at the bottom of every screen shows the exact plan object,
the target contract, value, gas units and the raw calldata that your wallet is about to sign.

### Fee-split semantics (important)

* The Ammora protocol keeps a **fixed 20%** of launch-curve trading fees (`AMMORA_PROTOCOL_TRADING_FEE_SHARE_BPS = 2000`).
  A launch Config cannot change that.
* `creatorShareOfNonProtocolBps` splits **the remaining 80%** — not trading volume. `7000` means the
  Creator receives 70% of the non-Protocol share and the Partner wallet receives 30%.
* Before graduation these fees are claimable by the Creator and the Partner. After graduation the
  same fees accrue to the LP position created at migration (owned per the Config's LP allocation).
* The split is immutable: changing it means deploying a **new Config** (this app does that for you).

### Legacy Config #6 is blocked

Ammora's graduation-readiness notice quarantines `chain 91342 / registry 0x6d043014972b87406C4757a5f2d655A24e0b0aF9 /
Config 6 / hash 0x6048908774397e0691bb0e19f72dabb790eb0d892d6081d3622b39e7f738e667` **even if enabled**,
because its policy can sell the entire base inventory and fail migration. This app never lists it as a
template and shows the quarantine on the launch and protocol screens. (Verified on-chain at build time:
Config 6 exists, `enabled = false`, hash matches.)

### Fee vault reality check

An AFS vault holds **one fee token** and **immutable weights**. It does **not** harvest launch fees by
itself: fees arrive through direct funding (what this app implements) or a separately configured,
owner-approved claim source (`DFSClient.planAtomicFundingWithPreflight` — not implemented in the UI).
The vault-cancel/recover path is a governance procedure, so treat a vault as permanent.

---

## 2. Stack

* Next.js **16.4.6** (App Router, Turbopack) · React **19.2** · strict TypeScript
* Tailwind CSS 3.4
* `viem` 2.33 (wallet + reads) and `@ammora-protocol/sdk` **0.3.9** (math 0.3.0)
* No wallet SDK dependency: the app talks to any injected EIP-1193 wallet (MetaMask, Rabby, …)
* Same-origin JSON-RPC proxy at `/api/rpc` so the browser never needs CORS from the public RPC and
  the upstream endpoint stays server-side.

```
src/
  app/                 layout, page, globals.css, /api/health, /api/rpc
  components/          Header, LaunchPanel, TradePanel, VaultPanel, ProtocolPanel, PreflightPanel, ui
  lib/                 chain, ammora (deployment + contracts), launch (Config derivation),
                       wallet (EIP-1193), app-state, i18n (EN/KO), format
```

---

## 3. GIWA Sepolia network settings

| Item | Value |
| --- | --- |
| Network name | GIWA Sepolia |
| Chain ID | `91342` (`0x164ce`) |
| Currency | ETH (18 decimals) |
| RPC | `https://sepolia-rpc.giwa.io` (override with `GIWA_RPC_URL`) |
| Explorer | `https://sepolia-explorer.giwa.io` |
| Wrapped native (quote) | `0x4200000000000000000000000000000000000006` |

Ammora reads at a **12-block confirmation window** (`finality.kind = confirmations`). The app uses
`head − 12` for every template read and planner context, exactly as the SDK examples do.

### Reviewed Ammora deployment used by this app

Slot **`v4-auto-route-20260917`** (`giwaSepoliaAutoRouteDeployment`, protocol version 4):

| Role | Address |
| --- | --- |
| Launch factory | `0x35353a2Dab7426EcCAe6f5FB267702a542ab68fA` |
| Config registry | `0x6d043014972b87406C4757a5f2d655A24e0b0aF9` |
| Fee policy | `0x17B44C14F640fD429740FA3220f47a567c62725C` |
| Graduation adapter | `0xF1A0f23036Aae88EEcecd1D9205Dd78c388fe263` |
| First-buy executor | `0x1a19a3b0e69b33db3a2f9b2487866b4be04dd451` |
| Concentrated factory / position manager | `0x9eBD78f3839996014238728b4c9C2f2A4e6759Cb` / `0x089163706d9956d7baeCeDF4eAb4aD6CcE7Ca2D6` |
| Compounding factory | `0x303EaA3BcF86283CBfe3f0E01290C11452bF91cf` |
| Fee-sharing factory (AFS) | `0xb6131d1f86321c3de61f0e92fe136fa82e078927` |
| Token policy registry | `0xADD644Af3a868Ef4165e04CA5eac280ab5819bE3` |

The portable **atomic launch** manifest (`giwaSepoliaAtomicLaunchDeployment`) is verified against live
bytecode before every registration/launch plan, which is why each preflight does a handful of
`eth_getCode` reads.

---

## 4. Run locally

```bash
npm ci            # or: npm install
npm run dev       # http://localhost:3000
```

Then open the site, press **Connect wallet**, and approve the prompt that adds/switches to GIWA Sepolia.
Get test ETH from the GIWA faucet if the wallet is empty.

Optional environment variables (`.env.local`):

```bash
# Upstream JSON-RPC used by /api/rpc (server-side only)
GIWA_RPC_URL=https://sepolia-rpc.giwa.io
```

Production build / checks:

```bash
npx tsc --noEmit  # 0 errors
npm run build     # static prerender + route build
npm run start     # serve the production build
```

### A first end-to-end run

1. **Launch tab** → pick a template (`#10` is the default test-observation policy), keep the preset
   `1,000,000 tokens / 0.01 WETH`, move the split slider (e.g. 70/30), set the Partner and leftover
   wallets (defaults to your address).
   The **Derived Config** card shows total supply, start/graduation price and migration budgets.
2. **Run Config preflight** → the SDK simulates the registration on GIWA and returns the expected
   Config id, the simulated Config hash and calldata. Review them in the preflight panel.
3. **Sign Config registration** → one transaction. It costs gas only.
4. **Run launch preflight** → the SDK predicts the token and curve address.
5. **Sign token launch** → the curve is live; the token address appears on the right.
6. **Trade tab** → the launched curve is pre-filled. Quote a buy, then sign the approval + swap if
   the plan asks for one.
7. **Fee vault tab** → add 2–5 recipients with weights, preflight, sign. Then open **Manage**, fund
   the vault with an exact amount and claim as each recipient.

---

## 5. Deploy to Vercel

The app is a standard Next.js App Router project with no databases, workers or cron jobs.

**One click:** push this folder to a Git repository, then open
`https://vercel.com/new` → *Import* → select the repo → **Deploy** (framework auto-detected, no build
overrides needed). Optionally add `GIWA_RPC_URL` under *Settings → Environment Variables*.

**CLI:**

```bash
npm i -g vercel
vercel            # preview deployment
vercel --prod     # production deployment
```

The deployed app talks to GIWA through `/api/rpc`, so it works on any host that supports Node runtime
routes (Vercel Edge is not used — `runtime = "nodejs"` on the proxy route).

---

## 6. Verification performed

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | 0 errors |
| `npm run build` | success (Next 16.4.6, `/`, `/api/health`, `/api/rpc`) |
| `next dev` + `GET /` | HTTP 200, server-rendered markup contains the launch form, split slider, preflight panel |
| `GET /api/health` | `{"status":"ok","app":"splitpad","sdk":"0.3.9","chainId":91342}` |
| `POST /api/rpc` (`eth_blockNumber`) | live GIWA block returned |
| SDK read path on GIWA | `getAmmoraV4ConfigAtBlock` + `planConfigRegistration` simulation → `READY` (expected config id + simulated hash + ~489k gas), `AmmoraPortableLaunchPlanner.planCreate` → predicted token/curve, `AFSFactoryClient.planCreateVault` → `ready: true` with predicted vault |

What still needs a real wallet: every `Sign …` button, because that is the only place a signature comes
from. No private keys are used anywhere in this project — the CLI examples from Ammora's repo are
deliberately **not** copied into browser code.

---

## 7. Known limits

* **One curve segment.** The Config is derived from a template with a single rising segment. Multi-segment
  authoring is available in the SDK but not exposed in the UI.
* **Concentrated graduation only.** Templates that graduate into a compounding pool are rejected with an
  explanation instead of silently rewriting coupled reserves.
* **Token decimals 6–9.** Ammora's V4 launch validator rejects 18-decimal base tokens; templates use 9.
* **No auto fee harvesting into the vault.** See §1; direct funding only.
* **Metadata is a data URI.** Name/symbol/description are stored as
  `data:application/json;base64,…` in `metadataURI`. Swap in an uploader (IPFS/Cloudinary) if you need images.
* **English/Korean UI**, English-first copy; the toggle is in the header.
* **No indexer.** Token discovery is by the address you launched; there is no feed of past launches.

---

## 8. 한국어 요약

**Splitpad**는 Ammora Season 2 빌더 미션 제출용 **수수료 분배형 런치패드**입니다.

* **GIWA Sepolia(91342) 전용**이며, 지갑 연결 시 네트워크를 자동 추가·전환합니다.
* **런치**: 토큰 이름/심볼/설명 + 판매 공급량 + 졸업 목표(WETH) + **Creator/Partner 수수료 분배 슬라이더**.
  슬라이더는 고정 20% Protocol 몫을 제외한 나머지를 나누며, 1 WETH 수수료 기준으로 Protocol/Creator/Partner
  금액이 실시간 미리보기로 표시됩니다. Config 등록과 토큰 런치는 **두 번의 서명**으로 진행되고,
  각 단계마다 SDK가 GIWA 상태로 시뮬레이션한 플랜·calldata를 패널에서 확인할 수 있습니다.
* **거래**: ALC 커브에서 매수/매도 견적을 실시간 조회하고, 슬리피지로 최소 수령량을 표시한 뒤 승인+스왑합니다.
* **수수료 볼트(AFS/DFS)**: 수취인 2~5명과 가중치로 불변 볼트를 만들고, 기존 볼트의 총입금/미지급/수취인별
  클레임 가능액을 조회하며, 정확한 금액만 입금(Fund)하고 각자 자기 몫을 클레임합니다.
* Ammora가 신규 런치에 사용을 금지한 **레거시 Config #6**은 UI에서 차단·경고합니다.
* 실행: `npm ci && npm run dev`. 배포: Vercel에 그대로 Import하거나 `vercel --prod`.

라이선스: MIT (Ammora SDK는 MIT, 이 앱 코드는 자유롭게 사용 가능).
