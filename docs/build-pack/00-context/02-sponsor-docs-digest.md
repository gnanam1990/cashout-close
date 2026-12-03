# Sponsor and network contracts

## CoinMarketCap

Base URL `https://pro-api.coinmarketcap.com`. Authenticate server-side with `X-CMC_PRO_API_KEY`. Startup pricing lists 450,000 monthly credits and 600 requests/minute. Account-specific limits and exact spend are checked by S01. Startup historical price conversion is documented for one month. Non-USD fiat historical conversion has five-minute specificity. The app applies its own maximum 300 seconds between requested and returned sample times, including base and quote timestamps. Quotes may land on either side of the event. Expose the signed offset in evidence. [Pricing](https://coinmarketcap.com/api/pricing/) · [Conversion](https://coinmarketcap.com/api/documentation/pro-api-reference/tools/price-conversion-v2.md)

| Endpoint | Scope | Request and expected fields |
|---|---|---|
| GET /v2/tools/price-conversion | Required benchmark | amount=1, id=3408 or confirmed asset ID, convert=UAH, time=UTC ISO instant. On ID request inspect data.id, data.amount, data.last_updated, data.quote.UAH.price and last_updated, and status.error_code / credit_count. Bounded lossless JSON decimal parsing. |
| GET /v1/fiat/map | Verify supported fiat | Match symbol and ID exactly. Freeze mapping in policy after verification. Handle missing or duplicate mapping explicitly. |
| GET /v1/cryptocurrency/map | Day-one asset coverage | Use symbol=USDC to verify issuer-agnostic CMC asset identity, ambiguity and first/last historical data. Freeze ID after review. |
| GET /v1/key/info | Day-one plan and credits | Read key-wide status and entitlement. Keep raw reply out of public demo evidence. |
| GET /v3/cryptocurrency/quotes/historical | Candidate fallback or series | id, convert, time_start, time_end and explicitly valid interval. Validate actual timestamp, fiat key and plan shape. Label as historical series, apply same staleness and policy constraints, and never turn a daily bar into a minute estimate. |

CMC status can include a numeric or string error code. Accept 200 only with success status and validated data. 400 means request/mapping error. 401 means missing or invalid credential. 403 can indicate eligibility or environment permissions. 429 activates bounded retry and shared rate control using Retry-After where valid. Transport, 5xx and malformed payloads fail with typed details and safe visible status. Store bounded normalized fields and the digest of the observed response. Approval of longer-term retention and exposed quote fields is S05. Capture `status.credit_count` for per-operation usage and reconcile key-wide separately. [API conventions](https://coinmarketcap.com/api/documentation/guides/standards-and-conventions) · [Changelog](https://coinmarketcap.com/api/documentation/changelog/) · [Fiat map](https://coinmarketcap.com/api/documentation/pro-api-reference/tools/fiat-id-map.md) · [Key info](https://coinmarketcap.com/api/documentation/pro-api-reference/tools/key-info.md) · [Asset map](https://coinmarketcap.com/api/documentation/pro-api-reference/cryptocurrency/cryptocurrency-id-map.md) · [Historical quotes](https://coinmarketcap.com/api/documentation/pro-api-reference/cryptocurrency/quotes-historical.md)

CMC already ships historical and latest conversion, aggregate quotes, market dashboards, rankings, portfolios, alerting, MCP, a keyless API, and agent-facing market research. Use the market data and identity surfaces as infrastructure. This product owns finance evidence, reconciliation and approvals. No CMC AI, wallet, trading, DEX or RWA endpoint is required. Changelog review confirmed that November RWA changes are outside this workflow. The keyless conversion route exists at `/public-api/v2/tools/price-conversion`. Its observed result appears in the feasibility register.

## Stellar and fiat

| Constant | Value |
|---|---|
| Stellar public Horizon | https://horizon.stellar.org |
| Public network passphrase | Public Global Stellar Network ; September 2015 |
| Testnet Horizon | https://horizon-testnet.stellar.org |
| Testnet passphrase | Test SDF Network ; September 2015 |
| Stellar classic mainnet USDC | asset_code USDC, issuer GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN |
| Stellar classic amounts | 7 decimal places as integer units, separate from Circle EVM USDC decimals |
| Demo fiat | UAH, 2 minor-unit decimal places |

Fetch `GET /transactions/{hash}` and `GET /transactions/{hash}/operations?order=asc&limit=200&cursor=...` through the configured host. Validate hash, success, paging token, operation ID, classic `payment` type, asset code and issuer, from, to, amount and created_at. Reconstruct paging from the opaque paging token on the allowlisted host. Validate production asset allowlists and demo chain references on Day 1. Use the transaction fee only as separate ledger evidence if collected, never as a local cash-out fee. Test uses isolated data and a separate asset registry. The user or source provider owns any existing payment; the app reads it. [Stellar operations reference](https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-a-transactions-operations) · [Circle issuer list](https://developers.circle.com/stablecoins/usdc-contract-addresses) · [Stellar asset documentation](https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets)

The partner interface is a versioned import contract in this pack. Review a real export schema during pilot onboarding. No MoneyGram or NGO API entitlement or fields are assumed.
