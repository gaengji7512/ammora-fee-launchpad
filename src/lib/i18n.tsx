"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

const en = {
  "app.name": "Splitpad",
  "app.tagline": "Launch a token. Split every fee.",
  "app.subtitle":
    "A fee-sharing launchpad built on Ammora's ALC launch curve and AFS vaults, on GIWA Sepolia (chain 91342).",
  "app.testnet": "Testnet only",
  "app.testnetNote":
    "GIWA Sepolia is a test network. Contract addresses, tokens and balances here carry no mainnet value.",

  "nav.launch": "Launch",
  "nav.trade": "Trade",
  "nav.vault": "Fee vault",
  "nav.protocol": "SDK & contracts",

  "wallet.connect": "Connect wallet",
  "wallet.connecting": "Connecting…",
  "wallet.connected": "Connected",
  "wallet.wrongNetwork": "Switch network",
  "wallet.switch": "Switch to GIWA Sepolia",
  "wallet.switching": "Switching…",
  "wallet.noProvider": "No injected wallet found. Install MetaMask or another EIP-1193 wallet.",
  "wallet.disconnect": "Disconnect",
  "wallet.balance": "ETH balance",

  "rpc.label": "RPC",
  "rpc.checking": "Checking…",
  "rpc.ok": "Online",
  "rpc.down": "Unreachable",
  "rpc.block": "block",
  "rpc.refresh": "Refresh",

  "common.copy": "Copy",
  "common.copied": "Copied",
  "common.close": "Close",
  "common.empty": "Nothing here yet.",
  "common.required": "Required",
  "common.optional": "Optional",
  "common.amount": "Amount",
  "common.recipient": "Recipient",
  "common.token": "Token",
  "common.you": "you",
  "common.address": "Address",
  "common.status": "Status",
  "common.ready": "Ready",
  "common.notReady": "Not ready",
  "common.issues": "Issues",
  "common.gas": "Est. gas",
  "common.preflight": "Preflight",
  "common.sign": "Sign & submit",
  "common.signing": "Waiting for wallet…",
  "common.mining": "Confirming…",
  "common.done": "Done",
  "common.failed": "Failed",
  "common.reset": "Reset",
  "common.explorer": "Explorer",
  "common.advanced": "Advanced",
  "common.refreshState": "Refresh",
  "common.percent": "Percent",
  "common.weight": "Weight",
  "common.share": "Share",
  "common.claimable": "Claimable",
  "common.days": "days",

  "launch.title": "Fee-split token launch",
  "launch.subtitle":
    "Token metadata and a Creator/Partner split become a new immutable Config and a live ALC curve. Nothing is signed until you review the SDK preflight.",
  "launch.tokenSection": "Token",
  "launch.name": "Token name",
  "launch.namePlaceholder": "Splitpad Demo",
  "launch.symbol": "Symbol",
  "launch.symbolPlaceholder": "SPLIT",
  "launch.description": "Description",
  "launch.descriptionPlaceholder": "What is this token for?",
  "launch.economicsSection": "Curve & graduation",
  "launch.template": "Config template",
  "launch.templateHint":
    "Fee schedule, LP lock policy and migration mode are inherited from this on-chain Config. Supply, curve and recipients are re-authored for your launch.",
  "launch.saleSupply": "Sale supply (tokens)",
  "launch.targetWeth": "Graduation target (WETH)",
  "launch.preset": "Preset",
  "launch.presetHint":
    "Presets are validated against the SDK curve builder. Edit the numbers to shape your own curve.",
  "launch.splitSection": "Creator / Partner split",
  "launch.splitHint":
    "Share of trading fees left after the fixed 20% Protocol share. Before graduation fees go straight to the Creator and the Partner wallet; after graduation they stay with the LP position created at migration.",
  "launch.creatorShare": "Creator share of the non-Protocol fees",
  "launch.partnerWallet": "Partner fee wallet",
  "launch.leftoverWallet": "Leftover token receiver",
  "launch.sameAsCreator": "Use my wallet",
  "launch.feePreview": "If 1 WETH of trading fees were collected",
  "launch.protocol": "Protocol",
  "launch.creator": "Creator",
  "launch.partner": "Partner",
  "launch.afterGraduation": "After graduation, the same 1 WETH sits with the LP position (claimed by its owner).",
  "launch.econPreview": "Derived Config",
  "launch.totalSupply": "Total supply",
  "launch.migrationBase": "Migration base",
  "launch.migrationQuote": "Migration quote",
  "launch.startPrice": "Start price",
  "launch.gradPrice": "Graduation price",
  "launch.tokenDecimals": "Token decimals",
  "launch.creatorShareBps": "Creator share",
  "launch.stepConfig": "1 · Register Config",
  "launch.stepConfigNote":
    "The SDK builds the complete Config, asserts every V4 policy rule, simulates the registration on GIWA and returns calldata. Your wallet signs it.",
  "launch.stepLaunch": "2 · Create launch curve",
  "launch.stepLaunchNote":
    "With a Config id, the SDK plans the launch transaction and predicts the token and curve addresses before you sign.",
  "launch.preflightConfig": "Run Config preflight",
  "launch.register": "Sign Config registration",
  "launch.preflightLaunch": "Run launch preflight",
  "launch.createLaunch": "Sign token launch",
  "launch.resultTitle": "Your launch",
  "launch.resultToken": "Token",
  "launch.resultCurve": "ALC curve",
  "launch.resultConfig": "Config id",
  "launch.tradeNow": "Open trading",
  "launch.vaultNow": "Create fee vault",
  "launch.blockedTemplate": "Config #6 is quarantined by Ammora and cannot be used for new launches.",
  "launch.needWallet": "Connect a wallet to run preflights that need your address.",
  "launch.emptyName": "Enter a token name and symbol first.",
  "launch.invalidSupply": "Enter a valid sale supply.",
  "launch.invalidTarget": "Enter a valid graduation target in WETH.",
  "launch.simulated": "Simulation passed",
  "launch.expectedConfigId": "Expected Config id",
  "launch.configHash": "Simulated Config hash",
  "launch.predictedToken": "Predicted token",
  "launch.predictedCurve": "Predicted curve",
  "launch.metadataNote":
    "Name, symbol and description are stored on-chain as a base64 JSON data URI in the launch metadata.",
  "launch.splitPresets": "Quick split",

  "trade.title": "ALC curve trading",
  "trade.subtitle":
    "Every quote is read from the live curve with SDK integer math. Slippage becomes a minimum output the contract enforces.",
  "trade.curve": "Curve address",
  "trade.buy": "Buy",
  "trade.sell": "Sell",
  "trade.amountIn": "You pay",
  "trade.amountOut": "You receive",
  "trade.slippage": "Slippage tolerance",
  "trade.quote": "Get quote",
  "trade.quoting": "Quoting…",
  "trade.minReceived": "Minimum received",
  "trade.fee": "Curve fee",
  "trade.price": "Spot price",
  "trade.progress": "Graduation progress",
  "trade.state": "Curve state",
  "trade.status0": "Trading",
  "trade.status1": "Trading (near graduation)",
  "trade.status2": "Ready to migrate",
  "trade.status3": "Migrated",
  "trade.notTradeable": "This curve is not tradeable (ready to migrate or migrated). Swaps revert on-chain.",
  "trade.approveFirst": "Approving spend is a separate transaction the plan asks for.",
  "trade.execute": "Sign swap",
  "trade.needCurve": "Enter the curve address you launched (or any live ALC curve).",
  "trade.reserves": "Reserves",
  "trade.baseReserve": "Base reserve",
  "trade.quoteReserve": "Quote reserve",
  "trade.allowPartial": "Allow partial fill at the graduation boundary",

  "vault.title": "Multi-wallet fee vault",
  "vault.subtitle":
    "An AFS vault is immutable: one fee token, 2–5 recipients and fixed weights. Fees arrive by funding the vault, and each recipient signs their own claim.",
  "vault.create": "Create vault",
  "vault.manage": "Manage vault",
  "vault.feeToken": "Fee token",
  "vault.baseToken": "Associated base token",
  "vault.baseTokenHint": "The launch token this vault collects fees for. WETH is fine for a standalone test vault.",
  "vault.recipients": "Recipients & weights",
  "vault.addRecipient": "Add recipient",
  "vault.removeRecipient": "Remove",
  "vault.totalWeight": "Total weight",
  "vault.createPreflight": "Run vault preflight",
  "vault.createSign": "Sign vault creation",
  "vault.predicted": "Predicted vault",
  "vault.existing": "Existing vault at this salt",
  "vault.tokenPolicy": "Token policy",
  "vault.policySupported": "Fee token supported",
  "vault.policyKind": "Kind",
  "vault.vaultAddress": "Vault address",
  "vault.load": "Load vault",
  "vault.owner": "Owner",
  "vault.liability": "Live liability",
  "vault.totalFunded": "Total funded",
  "vault.totalClaimed": "Total claimed",
  "vault.fund": "Fund vault",
  "vault.fundHint":
    "Funding pulls an exact amount you approve; the vault credits each recipient by weight.",
  "vault.fundSign": "Sign funding",
  "vault.claim": "Claim my share",
  "vault.claimSign": "Sign claim",
  "vault.claimPreview": "Claim preview",
  "vault.recipientNotYou": "This wallet is not a recipient of that vault.",
  "vault.claimZero": "No claimable balance yet.",
  "vault.index": "#",
  "vault.weightedShare": "Weight share",
  "vault.claimed": "Claimed",
  "vault.weightsError": "Weights must be positive integers.",
  "vault.recipientsError": "Add 2 to 5 recipients with valid addresses.",
  "vault.maxRecipients": "A vault supports at most 5 recipients.",
  "vault.sourceNote":
    "An AFS vault holds one fee token and does not harvest launch fees by itself. Fees arrive through direct funding (shown below) or a separately configured, owner-approved claim source. Direct funding is the path this app implements.",

  "preflight.title": "SDK preflight & calldata",
  "preflight.empty": "Run a preflight to see the SDK plan here.",
  "preflight.philosophy":
    "The SDK plans and validates; only your wallet signs. Every transaction below is simulated against GIWA state before you see it.",
  "preflight.tabPlan": "Plan",
  "preflight.tabCalldata": "Calldata",
  "preflight.tabConfig": "Config",
  "preflight.copyCalldata": "Copy calldata",
  "preflight.to": "To",
  "preflight.value": "Value",
  "preflight.dataSize": "Data size",
  "preflight.gasUnits": "Gas units",
  "preflight.block": "Read block",

  "protocol.title": "How this app talks to Ammora",
  "protocol.sdk": "SDK",
  "protocol.deployment": "Deployment slot",
  "protocol.chain": "Chain",
  "protocol.startBlock": "Start block",
  "protocol.contracts": "Reviewed contracts",
  "protocol.blocked": "Quarantined Config",
  "protocol.blockedText":
    "Ammora's graduation-readiness notice blocks Config #6 on this registry for new launches, even if enabled: the policy can sell all base inventory and fail migration. This app never offers it as a template.",
  "protocol.flow": "Planning lifecycle",
  "protocol.flow1": "Describe intent — token metadata, supply, graduation target and split.",
  "protocol.flow2": "Resolve live state — template Config, registry id, quote asset, gas.",
  "protocol.flow3": "Quote and constrain — curve segments, minimum base out, slippage, deadline.",
  "protocol.flow4": "Inspect approvals — token, spender and exact amount.",
  "protocol.flow5": "Simulate, sign, resolve — your wallet signs, the app decodes the receipt.",
  "protocol.notAudited":
    "Ammora is beta testnet software. Nothing here is a mainnet release or an audit.",

  "template.testObservation": "Config #10 · test observation",
  "template.smallTest": "Config #4 · small test policy",
  "template.largeTest": "Config #2 · large test policy",

  "status.idle": "Idle",
  "status.planning": "Planning",
  "status.planned": "Plan ready",
  "status.signing": "Signing",
  "status.mining": "Confirming",
  "status.confirmed": "Confirmed",
  "status.error": "Error",
} as const;

export type MessageKey = keyof typeof en;

const ko: Partial<Record<MessageKey, string>> = {
  "app.tagline": "토큰을 런치하고, 수수료를 나누세요.",
  "app.subtitle":
    "Ammora의 ALC 런치 커브와 AFS 볼트로 만든 수수료 분배형 런치패드 — GIWA Sepolia(체인 91342).",
  "app.testnet": "테스트넷 전용",
  "app.testnetNote":
    "GIWA Sepolia는 테스트 네트워크입니다. 이곳의 컨트랙트·토큰·잔액은 메인넷 가치가 없습니다.",

  "nav.launch": "런치",
  "nav.trade": "거래",
  "nav.vault": "수수료 볼트",
  "nav.protocol": "SDK·컨트랙트",

  "wallet.connect": "지갑 연결",
  "wallet.connecting": "연결 중…",
  "wallet.connected": "연결됨",
  "wallet.wrongNetwork": "네트워크 전환",
  "wallet.switch": "GIWA Sepolia로 전환",
  "wallet.switching": "전환 중…",
  "wallet.noProvider": "주입형 지갑이 없습니다. MetaMask 등 EIP-1193 지갑을 설치하세요.",
  "wallet.disconnect": "연결 해제",
  "wallet.balance": "ETH 잔액",

  "rpc.label": "RPC",
  "rpc.checking": "확인 중…",
  "rpc.ok": "정상",
  "rpc.down": "응답 없음",
  "rpc.block": "블록",
  "rpc.refresh": "새로고침",

  "common.copy": "복사",
  "common.copied": "복사됨",
  "common.close": "닫기",
  "common.empty": "아직 내용이 없습니다.",
  "common.required": "필수",
  "common.optional": "선택",
  "common.amount": "수량",
  "common.recipient": "수취인",
  "common.token": "토큰",
  "common.you": "나",
  "common.address": "주소",
  "common.status": "상태",
  "common.ready": "준비됨",
  "common.notReady": "준비 안 됨",
  "common.issues": "문제",
  "common.gas": "예상 가스",
  "common.preflight": "프리플라이트",
  "common.sign": "서명 후 전송",
  "common.signing": "지갑 응답 대기 중…",
  "common.mining": "확인 중…",
  "common.done": "완료",
  "common.failed": "실패",
  "common.reset": "초기화",
  "common.explorer": "익스플로러",
  "common.advanced": "고급 설정",
  "common.refreshState": "새로고침",
  "common.percent": "비율",
  "common.weight": "가중치",
  "common.share": "지분",
  "common.claimable": "클레임 가능",

  "launch.title": "수수료 분배형 토큰 런치",
  "launch.subtitle":
    "토큰 정보와 Creator/Partner 분배 비율로 새 불변 Config와 ALC 커브를 만듭니다. SDK 프리플라이트를 확인하기 전에는 아무것도 서명되지 않습니다.",
  "launch.tokenSection": "토큰",
  "launch.name": "토큰 이름",
  "launch.symbol": "심볼",
  "launch.description": "설명",
  "launch.economicsSection": "커브·졸업 목표",
  "launch.template": "Config 템플릿",
  "launch.templateHint":
    "수수료 스케줄, LP 잠금 정책, 마이그레이션 방식은 온체인 Config에서 상속합니다. 공급량·커브·수취인은 이번 런치에 맞게 새로 작성됩니다.",
  "launch.saleSupply": "판매 공급량 (토큰)",
  "launch.targetWeth": "졸업 목표 (WETH)",
  "launch.preset": "프리셋",
  "launch.presetHint": "프리셋은 SDK 커브 빌더로 검증된 값입니다. 숫자를 직접 수정해 커브를 조정할 수 있습니다.",
  "launch.splitSection": "Creator / Partner 분배",
  "launch.splitHint":
    "고정 20% Protocol 몫을 제외한 거래 수수료의 분배 비율입니다. 졸업 전에는 Creator와 Partner 지갑으로, 졸업 후에는 마이그레이션 LP 포지션의 수수료가 됩니다.",
  "launch.creatorShare": "비-Protocol 수수료 중 Creator 몫",
  "launch.partnerWallet": "Partner 수수료 지갑",
  "launch.leftoverWallet": "잔여 토큰 수취 지갑",
  "launch.sameAsCreator": "내 지갑 사용",
  "launch.feePreview": "거래 수수료 1 WETH가 발생하면",
  "launch.protocol": "프로토콜",
  "launch.creator": "크리에이터",
  "launch.partner": "파트너",
  "launch.afterGraduation": "졸업 후에는 같은 1 WETH가 LP 포지션(소유자가 클레임)에 쌓입니다.",
  "launch.econPreview": "도출된 Config",
  "launch.totalSupply": "총 공급량",
  "launch.migrationBase": "마이그레이션 베이스",
  "launch.migrationQuote": "마이그레이션 쿼트",
  "launch.startPrice": "시작 가격",
  "launch.gradPrice": "졸업 가격",
  "launch.tokenDecimals": "토큰 소수점",
  "launch.creatorShareBps": "Creator 몫",
  "launch.stepConfig": "1 · Config 등록",
  "launch.stepConfigNote":
    "SDK가 완전한 Config를 만들고 V4 정책 규칙을 검증한 뒤 GIWA에서 시뮬레이션하여 calldata를 반환합니다. 서명은 지갑이 합니다.",
  "launch.stepLaunch": "2 · 런치 커브 생성",
  "launch.stepLaunchNote":
    "Config ID가 있으면 SDK가 런치 트랜잭션을 계획하고 서명 전에 토큰·커브 주소를 예측합니다.",
  "launch.preflightConfig": "Config 프리플라이트 실행",
  "launch.register": "Config 등록 서명",
  "launch.preflightLaunch": "런치 프리플라이트 실행",
  "launch.createLaunch": "토큰 런치 서명",
  "launch.resultTitle": "내 런치",
  "launch.resultToken": "토큰",
  "launch.resultCurve": "ALC 커브",
  "launch.resultConfig": "Config ID",
  "launch.tradeNow": "거래 화면 열기",
  "launch.vaultNow": "수수료 볼트 만들기",
  "launch.blockedTemplate": "Config #6은 Ammora가 신규 런치에 사용할 수 없도록 차단했습니다.",
  "launch.needWallet": "주소가 필요한 프리플라이트를 실행하려면 지갑을 연결하세요.",
  "launch.emptyName": "먼저 토큰 이름과 심볼을 입력하세요.",
  "launch.invalidSupply": "올바른 판매 공급량을 입력하세요.",
  "launch.invalidTarget": "WETH 단위의 올바른 졸업 목표를 입력하세요.",
  "launch.simulated": "시뮬레이션 통과",
  "launch.expectedConfigId": "예상 Config ID",
  "launch.configHash": "시뮬레이션된 Config 해시",
  "launch.predictedToken": "예상 토큰",
  "launch.predictedCurve": "예상 커브",
  "launch.metadataNote":
    "이름·심볼·설명은 런치 메타데이터에 base64 JSON data URI로 온체인 저장됩니다.",
  "launch.splitPresets": "빠른 분배",

  "trade.title": "ALC 커브 거래",
  "trade.subtitle":
    "모든 견적은 SDK 정수 연산으로 라이브 커브에서 읽어옵니다. 슬리피지는 컨트랙트가 강제하는 최소 수령량이 됩니다.",
  "trade.curve": "커브 주소",
  "trade.buy": "매수",
  "trade.sell": "매도",
  "trade.amountIn": "지불",
  "trade.amountOut": "수령",
  "trade.slippage": "슬리피지 허용치",
  "trade.quote": "견적 조회",
  "trade.quoting": "견적 계산 중…",
  "trade.minReceived": "최소 수령량",
  "trade.fee": "커브 수수료",
  "trade.price": "현재 가격",
  "trade.progress": "졸업 진행률",
  "trade.state": "커브 상태",
  "trade.status0": "거래 중",
  "trade.status1": "거래 중 (졸업 임박)",
  "trade.status2": "마이그레이션 준비됨",
  "trade.status3": "마이그레이션 완료",
  "trade.notTradeable": "이 커브는 거래할 수 없습니다(마이그레이션 준비 또는 완료). 스왑은 온체인에서 revert됩니다.",
  "trade.approveFirst": "플랜이 요구하면 승인(Approve)은 별도 트랜잭션으로 진행됩니다.",
  "trade.execute": "스왑 서명",
  "trade.needCurve": "런치한 커브 주소(또는 살아있는 ALC 커브)를 입력하세요.",
  "trade.reserves": "준비금",
  "trade.baseReserve": "베이스 준비금",
  "trade.quoteReserve": "쿼트 준비금",
  "trade.allowPartial": "졸업 경계에서 부분 체결 허용",

  "vault.title": "멀티 지갑 수수료 볼트",
  "vault.subtitle":
    "AFS 볼트는 불변입니다. 하나의 수수료 토큰, 2~5개 수취인, 고정 가중치. 볼트에 입금하면 수취인별로 자기 몫을 직접 클레임합니다.",
  "vault.create": "볼트 생성",
  "vault.manage": "볼트 관리",
  "vault.feeToken": "수수료 토큰",
  "vault.baseToken": "연결 베이스 토큰",
  "vault.baseTokenHint": "이 볼트가 수수료를 모으는 런치 토큰입니다. 단독 테스트 볼트라면 WETH도 됩니다.",
  "vault.recipients": "수취인·가중치",
  "vault.addRecipient": "수취인 추가",
  "vault.removeRecipient": "삭제",
  "vault.totalWeight": "가중치 합",
  "vault.createPreflight": "볼트 프리플라이트 실행",
  "vault.createSign": "볼트 생성 서명",
  "vault.predicted": "예상 볼트",
  "vault.existing": "해당 salt의 기존 볼트",
  "vault.tokenPolicy": "토큰 정책",
  "vault.policySupported": "수수료 토큰 지원",
  "vault.policyKind": "종류",
  "vault.vaultAddress": "볼트 주소",
  "vault.load": "볼트 불러오기",
  "vault.owner": "소유자",
  "vault.liability": "미지급 부채",
  "vault.totalFunded": "누적 입금",
  "vault.totalClaimed": "누적 클레임",
  "vault.fund": "볼트 입금",
  "vault.fundHint": "승인한 정확한 수량만 입금되며, 볼트가 가중치대로 수취인에게 배분합니다.",
  "vault.fundSign": "입금 서명",
  "vault.claim": "내 몫 클레임",
  "vault.claimSign": "클레임 서명",
  "vault.claimPreview": "클레임 미리보기",
  "vault.recipientNotYou": "이 지갑은 해당 볼트의 수취인이 아닙니다.",
  "vault.claimZero": "아직 클레임할 금액이 없습니다.",
  "vault.index": "#",
  "vault.weightedShare": "가중치 비율",
  "vault.claimed": "클레임 완료",
  "vault.weightsError": "가중치는 양의 정수여야 합니다.",
  "vault.recipientsError": "올바른 주소의 수취인을 2~5개 입력하세요.",
  "vault.maxRecipients": "볼트 수취인은 최대 5개입니다.",
  "vault.sourceNote":
    "AFS 볼트는 하나의 수수료 토큰만 담고, 런치 수수료를 스스로 수거하지 않습니다. 수수료는 직접 입금(아래) 또는 소유자가 승인한 별도 소스 설정으로 들어옵니다. 이 앱이 구현한 경로는 직접 입금입니다.",

  "preflight.title": "SDK 프리플라이트·calldata",
  "preflight.empty": "프리플라이트를 실행하면 SDK 플랜이 여기에 표시됩니다.",
  "preflight.philosophy":
    "SDK는 계획·검증만 하고, 서명은 지갑만 합니다. 아래 모든 트랜잭션은 지갑으로 넘기기 전에 GIWA 상태로 시뮬레이션됩니다.",
  "preflight.tabPlan": "플랜",
  "preflight.tabCalldata": "Calldata",
  "preflight.tabConfig": "Config",
  "preflight.copyCalldata": "calldata 복사",
  "preflight.to": "수신 주소",
  "preflight.value": "전송 값",
  "preflight.dataSize": "데이터 크기",
  "preflight.gasUnits": "가스 단위",
  "preflight.block": "조회 블록",

  "protocol.title": "이 앱이 Ammora와 통신하는 방식",
  "protocol.sdk": "SDK",
  "protocol.deployment": "배포 슬롯",
  "protocol.chain": "체인",
  "protocol.startBlock": "시작 블록",
  "protocol.contracts": "검증된 컨트랙트",
  "protocol.blocked": "격리된 Config",
  "protocol.blockedText":
    "Ammora의 졸업 준비 공지에 따라 이 레지스트리의 Config #6은 활성화 여부와 무관하게 신규 런치에 사용할 수 없습니다. 전체 베이스 재고를 판매해 마이그레이션이 실패할 수 있는 정책입니다. 이 앱은 해당 Config를 템플릿으로 제시하지 않습니다.",
  "protocol.flow": "계획 라이프사이클",
  "protocol.flow1": "의도 정의 — 토큰 메타데이터, 공급량, 졸업 목표, 분배 비율.",
  "protocol.flow2": "라이브 상태 조회 — 템플릿 Config, 레지스트리 ID, 쿼트 자산, 가스.",
  "protocol.flow3": "견적·제약 — 커브 세그먼트, 최소 수령량, 슬리피지, 마감 시각.",
  "protocol.flow4": "승인 점검 — 토큰, spender, 정확한 수량.",
  "protocol.flow5": "시뮬레이션·서명·확인 — 지갑이 서명하고 앱이 영수증을 해석합니다.",
  "protocol.notAudited": "Ammora는 베타 테스트넷 소프트웨어입니다. 이 앱은 메인넷 배포나 감사가 아닙니다.",

  "template.testObservation": "Config #10 · 테스트 관측값",
  "template.smallTest": "Config #4 · 소규모 테스트 정책",
  "template.largeTest": "Config #2 · 대규모 테스트 정책",

  "status.idle": "대기",
  "status.planning": "계획 중",
  "status.planned": "플랜 준비됨",
  "status.signing": "서명 중",
  "status.mining": "확인 중",
  "status.confirmed": "확인됨",
  "status.error": "오류",
};

type Language = "en" | "ko";

type I18nContextValue = {
  lang: Language;
  setLang: (lang: Language) => void;
  toggle: () => void;
  t: (key: MessageKey) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");

  useEffect(() => {
    const stored = window.localStorage.getItem("splitpad.lang");
    if (stored === "ko" || stored === "en") setLangState(stored);
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    window.localStorage.setItem("splitpad.lang", next);
  }, []);

  const toggle = useCallback(() => {
    setLangState((current) => {
      const next: Language = current === "en" ? "ko" : "en";
      window.localStorage.setItem("splitpad.lang", next);
      return next;
    });
  }, []);

  const t = useCallback(
    (key: MessageKey) => {
      if (lang === "ko") return ko[key] ?? en[key];
      return en[key];
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, toggle, t }), [lang, setLang, toggle, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useI18n must be used inside I18nProvider");
  return context;
}
