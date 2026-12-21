# v0.6.98 (2026-12-21)

Upstream decolua/9router v0.6.3 (79 commits, 347 files) migrated into the fork — the biggest upstream drop yet: a full liquid-glass UI redesign, per-key usage limits and a rewritten key editor, three new OAuth plan providers, and a large Claude/Codex lane hardening pass. Every fork-only mod survives (xray managed pool + proxy-group rotation, strict-proxy fail-closed, masked-key security, usage dashboard, budget/API-key hashing, archive encryption, RTK, disabled-model gate, session-sticky routing, CVE-pinned undici WebSocket, setup-code login).

## Features
- **Per-key usage limits and expiry** (upstream v0.6.1): every API key can carry a spend limit (USD or tokens, daily/monthly/never reset) and an expiry date. The chat path checks them before any credential lookup — an expired key answers 401, an over-limit key 429 with `retry-after`; spend is summed from the usage window keyed by the raw key. The Endpoint page gained a rewritten key editor (name, note, limits, access) plus a live limit meter.
- **Liquid-glass dashboard redesign** (upstream v0.6.x): a glass token system in `globals.css` (`lg-glass`, `lg-inset`, `lg-pane`, wallpapers, scrim layers), redesigned usage tables with grouped rows ranked by displayed values, restyled charts with animation off + capped bar sizes, glass pickers/segmented controls, a Material Symbols icon-font subset pipeline (`icons:subset`, cuts the shipped font weight), and mobile layout polish. The fork's contrast-correct `primary-foreground` token and coral accent stay.
- **New OAuth plan providers** (upstream v0.6.x): **Google AI Ultra plan** rides Gemini Interactions with device sign-in and shows its plan quota in usage; **ChatGPT plan** (workgpt-style executor with OAuth wiring); **OpenCode Console** sign-in for Go and Zen (bearer rides `accessToken`, API keys still win); **OpenDesign** device sign-in + control-key quota. The fork's own providers (ds2api, genspark-web, RPC gemini-web, orcarouter, totu-ai, TOTU auto-fetch) keep their registry slots; the three upstream additions were renumbered p158-p160 under the fork scheme.
- **Claude Code TLS wire to first-party Anthropic** (upstream): OAuth Claude traffic to official Anthropic endpoints rides the Claude Code TLS/header wire via `claudeTlsClient` (wreq-js impersonation, `proxyCapable` adapter that drives the proxy tunnel itself, with a cert-error fallback to the native path that owns the insecure retry).
- **Claude signed-thinking across turns** (upstream): a thinking store + signature format handling keeps encrypted reasoning replayable across turns and signature-format changes.
- **Separate compaction model for Claude Code** (upstream): a gateway-private header selects the model Claude Code uses for conversation compaction; both the requested and compaction targets are key-access-authorized before bypass/combo expansion.
- **Cursor AgentService proxy + IDE session refresh** (upstream) with new Grok models; **MiniMax live model discovery** (M4 on direct API keys, M3.1-Flash on MiniMax China); **Desearch web search** provider; **Grok speech synthesis and file transcription**; **kimi platform API keys** route to the platform endpoint; **Mistral Vibe allowance** rides `metadata.call_source`.
- **Token-saver custom prompt presets**: the user system prompt becomes a preset list with example conversations (`customPromptConfig`), migrated transparently from the legacy single-prompt setting.
- **Live usage topology**: an `activity` SSE event (driven by the per-request pending handles) flashes providers on the dashboard independently of the heavier period stats; topology node measurements survive activity updates and connections sync with live chat requests. The stream protocol moved to period-independent live pushes (the client fetches period data via REST), and the fork's single-source active-request snapshot + no-connection free-provider rows are preserved inside it.

## Fixes
- **Proxy dispatcher keep-alive** (upstream): CONNECT tunnels through the proxy get the same capped keep-alive as the direct agent, and a stale-socket replay (direct or tunneled) lands on a no-keep-alive dispatcher — the fork's refcounted dispatcher cache + SOCKS support keeps its architecture, with the caps threaded through it (also for the SOCKS connector).
- **429 locks release on usage recovery** (upstream): when the usage endpoint proves a reset, the local model locks release; **Claude usage locks** recover the same way (`claudeQuotaRecovery`), and a background refresh no longer strands a lock.
- **Codex lane**: queued requests stay failover-safe until an upstream overload actually arrives (no empty-200 to the client), `uniqueItems` and regex-lookaround tool-schema keywords are stripped, image token usage returns to clients, and the stalled-SSE idle timeout covers JSON buffering (`responsesJsonIdleTimeout`).
- **Kiro**: OpenAI reasoning effort maps to thinking budgets; catalog refresh sends `TokenType` for API-key/external-IdP credentials.
- **Ollama multi-byte UTF-8** survives stream chunk boundaries (per-stream `TextDecoder` with `stream:true`).
- **STT/TTS**: config-driven TTS uses `ttsConfig` models and passes the body voice; speech goes through the OpenRouter endpoint; a successful speech request clears unavailable-account state; Gemini Live audio uploads decode containers to PCM before the session opens — riding the npm undici WebSocket (CVE-2026-85024 pin) instead of the global one.
- **Endpoint**: API keys get editable name + note (validated lengths), connection cards count OAuth connections, new connection names prefill with the next free index, and model tests no longer block on a restricted first key.
- **Auth**: per-key budget checks, strict-proxy failure classification, session-sticky selection and the fork's masked-key handling all survive the merge; `getKeyAccessContext` now enforces limits with the raw client key (usage rows key by the raw key) while the dashboard meter attributes spend through the row's `keyHash`.
- **Post-review hardening**: `/api/keys` gained route-level smoke tests after a review caught the merged route answering 500 from an undefined variable; `checkKeyLimits` meters strictly by the raw client key (the keyless fallback could read 0 spend off a masked value — fail-open); the runtime-dir lazy loader keeps its bundler-proof `nativeImport` on all three load sites; the archive round-trip test pins the new note/limit/expiry columns positionally.

## Fork adaptations
- `trackPendingRequest` adopted upstream's per-request handle API (`{finish, touch}` + activity events + `getActiveProviders`); the fork's `markRequestError` export survives for the pre-track translate-failure path, and xray filter probes skip the pending slot entirely (null handle, all `pending?.` sites no-op).
- The fork's masked-key security model now covers upstream's new surfaces: `getApiKeyPeriodUsage` accepts a `keyHash` and attributes spend by hashing the window's distinct keys; the key editor, CLI tool cards and `ApiKeySelect`'s new draft picker all filter masked display values out of credential positions.
- 12 fork test mocks updated from the release-closure `trackPendingRequest` shape to the null-safe handle API; `login/page.js` keeps the one-time setup-code flow inside upstream's refreshed form; i18n literal files union the fork's TOTU/auto-fetch strings with upstream's new glass/combo/token-saver keys.
- Upstream's `README.md` not adopted (per standing fork policy); `package.json`/`cli/package.json` keep fork engines and deps while taking the security bumps (ws ^8.23.2, node-forge ^1.4.4, cross-spawn/dompurify/minimatch overrides, wreq-js ^3.3.0, subset-font) and the `icons:subset` script.

# v0.6.97 (2026-12-10)

A cache-accounting release. The gateway now reports what the provider actually cached, keeps a conversation on the account that already caches it, and stops translating away the key a client sends. The visible effect is that a warm prompt shows its cached tokens on every transport, not only while streaming, and a session keeps the same upstream account between turns.

## Fixes
- **Forced SSE to JSON keeps the cache counters**: `streamToJsonConverter` preserves the whole `usage` object instead of copying only the three totals, and `sseToJsonHandler` reads `input_tokens_details.cached_tokens` through `extractUsageFromResponse` + `canonicalizeUsage`. The prompt count stays cache-inclusive and the cache counters are subsets, so a 32,169-token prompt with 32,000 cached reports `prompt_tokens: 32169` and `cached_tokens: 32000` instead of 0 or 64,169. The same numbers now reach the client (`prompt_tokens_details`), the usage database and `requestDetails`.
- **`prompt_cache_key` survives translation**: the Responses-to-Chat and Responses-format converters deleted the key, so a client that sent one lost it before the upstream call. It is preserved in both directions; the provider strip list still removes it where an upstream rejects unknown fields.
- **A combo no longer invents a session**: the combo branch resolved its sticky-model session through the general resolver, which falls back to a random id when the client sends nothing. It now uses the routing resolver, which returns null instead, so a stateless caller rotates deterministically instead of writing a new sticky entry per request.

## Features
- **Session-sticky account routing**: a new `session-sticky` strategy hashes the session over the sorted account ids, so the same conversation keeps the account that holds its warm prefix cache while different conversations spread across accounts. It performs no write on the request path, and falls back to the existing round-robin behaviour when a request carries no session signal. The strategy is available globally on the profile page and per provider on the provider page and its connections card.
- **Session-sticky combos**: a round-robin combo now starts from a model derived from the combo and session, leaving the global rotation counter untouched, so a conversation stops changing model mid-flight.
- **Session id on the DONE line**: every `DONE` log line carries a short session id next to the cache counts, which makes a drifting prefix visible per conversation without a new database column.

## Tests
- `auth-session-sticky` covers same-session stability, distribution across sessions, failover when the chosen account is excluded, the no-session fallback and a per-provider override.
- `responses-prompt-cache-key-3216` asserts preservation in both converters; `openai-responses-nonstream` keeps its two regression tests for cache-inclusive prompt accounting; `combo-routing` adds the session-sticky start model, the untouched global counter and the no-session path.
- The four affected files pass 26/26. A full `tests/unit` run fails the same 25 files as the pre-change tree, so no new failures were introduced.

# v0.6.96 (2026-12-09)

Upstream decolua/9router v0.5.128 (41 commits, 131 files) migrated into the fork, plus one commit the previous migration's range missed. Claude OAuth now presents one coherent client identity, Antigravity requests are fingerprinted like the native IDE and answer a repeated 429 locally, Azure gained per-connection deployment pools, and OAuth connections can be refreshed in place.

## Features
- **Azure deployment pools**: a connection can advertise several deployments (`deploymentMode: "pool"`) and selection routes a request to the connection that owns the requested model, falling back to the legacy single-deployment behaviour when no pool claims it. The add/edit connection dialogs carry the pool fields and `/v1/models` lists every active pool's deployments.
- **Reconnect an OAuth connection in place**: the provider page, OAuth modal and edit modal can re-run a login against an existing connection id, so the fresh tokens land on the same row and its name, priority, active flag, proxy and other settings survive. The OAuth route refuses an id owned by another provider.
- **Dashboard language is persisted in the browser** instead of being read from a cookie at render time (`src/i18n/preference.js`), and the profile page, switcher and header all read the same preference.
- **RTK: pytest and go test filters** keep failing assertions verbatim while compressing the passing bulk, and the pipeline gained upstream-safe normalization plus a Read-result exemption.
- **Claude pricing follows the published rates** synced from models.dev, including the 100K long-context tier and 1-hour cache writes billed at 2x input; the local pricing rows win over the static tables.
- **Model catalogs**: GLM-5.4 (1M window, thinking cannot be disabled), Nvidia `minimax-m3.1-flash` with the OpenAI thinking format, Command Code GLM-5.4 seeded so it reaches `/api/models` and the combo selector, OpenCode Go "Jev System One", and custom catalog gateways now publish their limits.

## Fixes
- **Claude OAuth identity**: device id and account uuid are pinned per connection (not per access token), the gateway User-Agent and billing line are always rebuilt, non-Claude-Code clients get the Claude Code identity line, and parameter combinations Anthropic rejects are dropped (forced `tool_choice` with thinking on, `top_k`, invalid `top_p`). A request-scoped failure (model-level 429, entitlement refusal, transport error) no longer cools the credential or rotates the account, while the fork's proxy-pool rotation still runs first.
- **Antigravity**: identity rewrites for Claude Code, Codex and ZCode fingerprints plus a dropped empty system part; persisted Gemini tool signatures restored on replay; inline text attachments preserved; `requestId`/labels mirror the native IDE; sampling params stripped for Gemini 4; Claude tool-result turns normalized so a `tool_result` follows its `tool_use`. A repeated bare 429 `RESOURCE_EXHAUSTED` is now answered locally from a per-request budget instead of re-sending the same rejected envelope, and stream readiness is proven by the first SSE event.
- **Codex**: fail over on a startup overload before the stream is committed, and recover model locks whose usage limit was reset outside 9router — a consumed reset credit also clears the local locks it frees.
- **RTK**: lossy filters no longer drop content the model needs, and padded numbered lines are not mistaken for `git status --porcelain` output.
- **Search**: a deployment-configured endpoint may be internal. The SSRF guard takes `trustedOrigins` alongside the fork's `allowPrivate`, and both exemptions also bypass the connect-time re-validating agent — otherwise the layer-4 lookup would reject the address the exemption just allowed.
- **Providers**: CodeBuddy emits exactly one valid SSE completion, ChatGPT-web sends auth headers when downloading a generated image, Firecrawl scrapes through v2, MiniMax sets its response header timeout for both regions, Ollama Cloud reports unreported limits and its NDJSON streaming is exempt from the non-SSE guard, Kiro treats `auto` as vision-capable and survives a token-refresh network error, Zed rejects random bytes from the PKCS#1 v1.5 fallback, Gemini keeps tool schema property names, Nvidia coerces string-typed schema constraints, and Nvidia drops MiniMax's native thinking object.
- **Translator**: a no-input Claude tool call is closed with `{}` in the OpenAI stream; CC native tool names stay unsuffixed when cloaking.
- **TLS**: the default curve list offers classical fallbacks (`X25519:P-256:P-384`) because Node 22/OpenSSL 3.6 sends the PQ-hybrid group that some DPI resets.

## Fork merge notes
- Six conflicts, all composed rather than picked: `combo.js` (fork member-prefix provider resolution + upstream Claude classification), `profile/page.js` (fork printable-ASCII passphrase gate + upstream locale preference), `ProviderLimits/index.js` (upstream quota availability logic + fork `translate`), `codex-reset-credits/route.js` (union of imports), `ssrfGuard.js` (both exemptions, as above) and `sse/handlers/chat.js` (fork rotation block kept, upstream request-scoped Claude return placed after it).
- `46acf3c6` was not part of the previous v0.5.123 migration, so the patch base is `5ae63d22` and its Antigravity rewrites are included.
- `README.md` is deliberately untouched: the fork does not follow upstream's README.

## Tests
- Full suite: 6424 tests, 6255 passed, 48 failed, 14 expected-fail, 106 skipped. Every remaining failure is in the pre-v0.6.96 baseline; five suites the migration touched (`golden-url-header`, `background-token-refresh`, `model-catalog-scope`, `model-test-routing`, `provider-test-models-routing`) now pass.
- New/upstream-touched suites: 519 of 521 pass (`claude-header-forwarding`'s two gotScraping cases are pre-existing).
- Fork adaptations kept the suites honest: the Azure and Codex-recovery suites mock the fork's `isStrictProxyFailure`, the inline-data suite returns the fork's idempotent pending release, and two new suites tolerate Windows keeping the sqlite handle open during teardown.
- Baselines: `providers-baseline` regenerated (only upstream's intentional Claude fingerprint bump), `alias` and `oauth-urls` byte-equal, `golden-url-header` regenerated (184/184).
- `npm run build` (webpack, Next 16.4.6): pass.

# v0.6.95 (2026-11-30)

Quota accounting for the free-lane model filter: an exhausted OpenCode free-tier bucket no longer writes per-node verdicts, and the no-auth proxy card stops showing "None" while a dead pool binding keeps failing every request closed.

## Fixes
- **Free-tier quota is not a node verdict (measured 261130)**: a `freeChatProbe` run on `oc/deepseek-v4.1-flash-free` wrote 1,110 "probe timed out / node failed" rows in 15 hours. The cause was upstream quota, not the nodes: eight free models (`hy4-flash-free`, `mimo-v2.6-flash-free`, `deepseek-v4.1-flash-free`, `big-pickle`, `iceman-free`, `beam-free`, `flint-40b-free`, `nemotron-3.5-lightning-free`) all answered `429 FreeUsageLimitError` with one shared countdown from the same exit IP, and a fresh session id per request changed nothing. `isFreeLaneQuotaExhausted` now classifies that 429, the runner aborts the run without recording a result, and the scheduled loop skips until the response's `retry-after` (`getFreeLaneQuotaResetAt()`); manual runs still probe on demand. Both probe paths (spawn and api mode) carry `retryAfterSec` forward from the upstream header.
- **No-auth proxy card told the truth about nothing**: the card only lists `isActive` pools, so a bound-but-inactive pool (`providerStrategies.opencode.proxyPoolId` pointing at an offline `v2go-xray-managed`) rendered as "None (direct)" while every request failed closed with `503 Strict proxy pool ... exhausted`. The bound id now appears as `<id> (inactive)` with a hint that requests fail closed until it returns.

## Tests
- `xray-filter-free-lane-guard` grew to 15 cases: quota classifier (free vs keyed lane, chat probe vs tunnel check), `retry-after` parsing, header passthrough on the probe result, and a run-level abort that asserts zero verdicts plus the scheduled-loop skip.
- Adjacent suites green: 299 xray tests, eslint clean on every touched file. `xray-config-identity-upsert` fails only under a 40-worker full-suite run and passes alone (pre-existing load flakiness, unrelated).

# v0.6.94 (2026-11-30)

Free-lane probe and usage-stream fixes: the xray model filter no longer blacklists a whole subscription when the shared OpenCode free lane is saturated, and the usage dashboard stream no longer aggregates all history on every update or ships a stale active-request snapshot.

## Fixes
- **Free-lane probe starvation (prod evidence 261130)**: a model-filter run with `freeChatProbe` on `oc/deepseek-v4.1-flash-free` probed 1,245 configs while the lane's 3-child queue was saturated. Every probe timed out at its 20s bound, was recorded as a per-node failure ("Probe timed out after 20000ms"), and kept a live pending slot, so the usage topology animated with nobody making requests and the user's own free-lane traffic got 502 `OpenCode free lane saturated`. `isProbeInfraError` now also matches the busy-lane wording, api-mode probes return `infraError` like spawn-mode ones, and `isFreeLaneProbeStarvation` aborts the run on a free-lane chat-probe timeout instead of recording a verdict no probe measured (tunnel checks with `freeChatProbe` off still treat a timeout as node evidence).
- **Background probes are not live traffic**: `handleChatCore` no longer takes a pending slot for `x-9r-internal: xray-model-filter` traffic, so filter runs never light the usage topology. Same policy the chat handler already applies to its traffic-quiet gate.
- **Usage stream period**: `/api/usage/stream` always called `getUsageStats()` with its `all` default, so every update event aggregated the entire history (a 110MB install walks ~200k rows) regardless of the window on screen. The route now takes `?period=<today|24h|7d|30d|60d|all>` and the client reconnects when the period changes.
- **Stale live fields in the full push**: the stream enqueued the `activeRequests`/`recentRequests` it had snapshotted before the heavy aggregation, and that message lands after the lightweight push (last message wins on the client) — a request finishing mid-aggregation could keep its topology beam lit. The live fields are re-read right before the enqueue.
- **Provider clarity**: Recent Requests shows the provider under the model, because one model id can be served by two providers (keyed lane vs OpenCode Free).

## Tests
- `xray-filter-free-lane-guard` grew to 11 cases: busy-lane classifier, api-mode `infraError`, starvation classifier, and a run-level abort that asserts zero verdicts are recorded (3 new cases verified discriminating — they fail on pre-fix `manager.js`).
- New `usage-stream-period` (3 cases: period passthrough, unknown-period fallback, fresh-live-fields win — all fail on the previous route).
- Adjacent suites green: 296 xray tests, 34 usage tests; eslint clean on every touched file.

# v0.6.93 (2026-11-30)

Usage-topology pending-state fixes: the /dashboard/usage topology no longer animates with no requests in flight, and free-lane (noAuth) providers no longer light up on unrelated traffic.

## Fixes
- **Stuck pending entry (Bug A)**: `trackPendingRequest`'s finish path cleared the 60s force-stop timer unconditionally, so with two concurrent same-key requests the first finish disarmed the still-running sibling's safety net — one abandoned request (hung upstream, timed-out xray probe) then wedged the pending count > 0 forever and the topology animated indefinitely. Finishes now re-arm the timer while siblings remain; the timeout callback deletes keys (and emptied `byAccount` parents) instead of zeroing them.
- **SSE contradictory pairs (Bug B)**: the `/api/usage/stream` quick push (`getActiveRequests`) included the byModel fallback that surfaces no-connection/free-lane entries while the full/REST push (`getUsageStats`) built `activeRequests` from `byAccount` only. Every update event delivered both messages, so the frontend flapped those providers in/out of the active set and its own 60s force-stop never settled. Both paths now share one `buildActiveRequestsSnapshot()` builder; `getUsageStats` also seeds the shared connectionMap cache so account names agree across messages.
- **Double-finish underflow (release tokens)**: a request could decrement the shared counter twice (transform `flush` racing client `onDisconnect`), absorbing a sibling's slot and recreating the wedge with a different trigger. Starts now return an idempotent per-request release closure; all finish sites in chatCore/stream release through the token threaded via `handleStreamingResponse → createSSEStream`. The finish-without-start translate-failure path became a dedicated `markRequestError()`.
- **Probe abandonment**: `withProbeTimeout` gained an `onTimeout` hook; both xray model-filter probe sites (spawn + api mode) abort the abandoned `handleChatCore` at the deadline via a threaded `abortSignal`, so a hung probe no longer holds its pending slot and socket for up to a minute.
- **Regression caught by the new isolated E2E**: the release-token refactor had dropped the pending stats event on the start path (topology never lit when a request began); the start path emits it again.
- Pre-existing, unrelated failure left flagged: `tests/unit/db-sqlite-vs-lowdb.test.js` proxyPools sort assertion contradicts the repo's `createdAt ASC` ordering (P7).

## Tests
- `usage-active-requests` grew 3 → 11 cases: connection-scoped timeout cleanup, double-finish absorption, late-finish non-resurrection, finish-without-start no-op, connectionId-mismatch self-heal, REST/SSE parity (the two new Bug A/B cases verified discriminating — fail on pre-fix code).
- New isolated E2E harness (`repro-261129/e2e-topology-pending.mjs`, throwaway DATA_DIR + mock OpenAI-compatible upstream): 11/11 — lifecycle visibility, sibling-stays-tracked after first finish, 60s force-stop of a hung sibling, no resurrection, REST/SSE parity, empty-at-rest residue.
- Adjacent suites re-run green: 22 suites / 255 tests (chatCore, streaming, xray probe, usage).

# v0.6.92 (2026-11-25)

Upstream decolua/9router v0.5.119 → v0.5.123 migration (34 commits, effective range `db83e88b..5ae63d22`, 152 files, +7396/−478) ported via surgical 3-way apply; 5 conflicted files hand-merged with every fork mod preserved (proven by a divergence-identity check: 28/39 fork-diverged files show byte-identical fork-vs-upstream deltas before and after). Plus the toolchain adoption the user opted into.

## Upstream features
- **New providers with gateway-quota usage tracking**: OpenDesign Go (control-plane key → `amr-api`, workspaces/wallet preflight+balance, `usage/opendesign.js`) and DeepRelay (quota tracker, `usage/deeprelay.js`); `synthetic.js` usage reworked onto the shared gateway-quota shape (`/v2/quotas`-style accounting) (db83e88b). QwenCloud split out of `alitp-intl` with Alibaba Token Plan dual-endpoint + usage accounting (dbe446d0). Registry renumbered fork-style: p155 opendesign-go, p156 deeprelay, p157 qwencloud.
- **Kiro**: CreateResponse (`/v1/responses`) fallback when chat 429s with `USER_REQUEST_RATE_EXCEEDED` (#5631; new `utils/kiroCreateResponse.js`, executor wiring) (0957919c); Kiro identifies as IDE 1.4.154 on every call incl. token refresh (new `shared/kiroIdentity.js` + `config/kiroClient.js`) (ada236da + 1da78e2b).
- **Antigravity**: Gemini 4 Hydrogen with long-decode support (`utils/geminiLongDecode.js`) and prompt-rejection recovery (109e4816); Hermes system-prompt lines that trigger fake 429 RESOURCE_EXHAUSTED are stripped (bb399170); OpenClaw header rewritten to Antigravity identity (c779db2b); fingerprint bumped to Hub 2.33.0 with the live IDE client identity and UA shape preserved (05fa58b8 + 6b8b7ceb); lead-generation requests carry the official identity prompt (e37cb78e); Gemini 4 / Claude 5.5 model ids + thinking tiers corrected (767d7aeb).
- **Model catalogs**: Codex GPT 6.2 Sol + Astra (374e17b8); Kimi K3.1 Code context limits (7d32657c); Nvidia hosted Nemotron 3 Ultra advertises tools + 1M window (ba3bba47) and gains live embedding models with `input_type` support (new `config/embeddingParams.js`) (a851a89c); Mistral emits string `text_delta` for array content chunks + Large 4 limits pinned (213558f1); combo-seat context limits respect thinking-level overrides and `/v1/models` gains an opencode live free-model resolver (4e548583).
- **Cloudflare/SystemOne**: clef, clef-omni, clairic models with custom `upstreamModelId` support (46f488b1); Cloudflare result envelope unwrapped (35b920c6); deprecated CF models pruned (ecb4d49e).
- **ElevenLabs TTS**: refreshed model list, live model route (`/api/media-providers/tts/elevenlabs/models`), OpenAI `voice` field honored (72ad720c).
- **Token-saver**: REA allow-prompt toggle — new `translator/concerns/systemPrompt.js` strips/keeps the system prompt per setting (fdd942de).
- **CLI tools**: Pi model input/reasoning/thinking-level configuration (new `shared/utils/piModels.js`, `GenericCliToolCard` rework) (1ca07616); commandcode + claude live catalogs offered in the model pickers (9fb84c94).
- **Usage dashboard**: billion/trillion token counts formatted compactly (shared `tokenDisplay.js`) (6e3c16a1); client billing header kept out of the cached Claude system prompt (971ae638); qoder image uploads signed with multipart length (ef55a10c).
- **Proxy pools**: Cloudflare worker uploaded as a hand-built multipart body (new `src/lib/cloudflare-worker-upload.js`) — fixes broken deploys through proxies that mangle FormData (f5f3d396).
- Upstream i18n sweep: leftover Vietnamese comments/strings translated to English (c0feb3a0).

## Fork interplay (hand-merges)
- `chatCore.js`: fork's `onStreamError` (xray observability) and upstream's new `reaAllowEnabled` are threaded together in the signature — both callers (chat handler) pass both.
- `validate/route.js`: the fork's `/usage` probe for opencode-go (no token cost, no false-invalid on exhausted plans) keeps its mechanism and now also sends upstream's `x-opencode-session` header derived from the key hash (bf5c4192) so validate looks like a normal session.
- Registry maintains the fork −2 numbering offset; alias baseline gains the `nous` row the fork had been missing since the v0.5.104 migration, plus the three new provider rows.

## Toolchain (user decision)
- `next` un-pinned from 16.3.4 → `^16.4.6` (installs 16.4.6; the 16.3.5-era reason for the pin — missing `@next/swc-win32-x64-msvc` — no longer holds, binary verified present and the webpack build passes on Windows). `@next/third-parties` ^16.4.6, `eslint-config-next` 16.4.6, `node-forge` ^1.4.3 (root+cli), new overrides `minimatch ^11.0.1` + `brace-expansion ^5.0.13` (e180e752). `tests` vitest stays on the fork's ^5.1.0 line (upstream bumped their 4.x line; irrelevant here).

## Verification
- Full suite (vitest 5.1.0): pre-migration 5963 tests / 51 failed; post-migration 6237 tests (+274 upstream tests) / 48 failed. Failing-file set identical to the pre-migration baseline minus golden-url-header (snapshots regenerated: 184/184). The no-regression gate's 3 flags (mimo-free.live bootstrap, xai-oauth ×2) are live-service tests that also failed pre-migration — environmental, not regressions. 36/36 new + upstream-touched suites green with zero adaptation (both `vi.mock` uses are module-top-level).
- Baselines: providers-baseline regenerated (111 providers, verify byte-for-byte equal); alias-baseline 142 tokens (verify equal); oauth-urls equal.
- `npm run build` (webpack, next 16.4.6) passes; standalone assets + opencodeBunSidecar copied.

# v0.6.91 (2026-11-14)

Xray model filter observability — "why did it fail" is now answerable on the dashboard, without SSH + sqlite. Follows v0.6.90's fix of the silent filter abort; the first full prod run (82 tested / 0 usable) exposed the reporting gap.

## Fixes
- **strictProxy annotation is idempotent** (phase 1): an error crossing nested strict catch layers (the opencode probe path: directFetch bridge → outer fetch caller) no longer double-prefixes `[ProxyFetch] Proxy required but failed (strictProxy=true):` — every annotate site guards on the already-set `proxyInfra` flag. Refusal wordings survive untouched; non-strict path unchanged. Unit-pinned.

## Features
- **Error-class taxonomy + breakdown chips** (phase 2): every filter result classifies into a stable 10-class taxonomy (`usable`, `quota-429`, `edge-ban`, `tunnel`, `upstream-net`, `tunnel-check`, `upstream-http`, `timeout`, `spawn`, `other`) with explicit first-match precedence (ETIMEDOUT cause-text inside tunnel messages buckets as `tunnel` exactly once; managedRotation's `cloudflare edge ip block` never reads as a model-gate rejection). The running banner shows live chips; the idle badge renders the `lastFinishedRun` snapshot (background auto-runs can no longer silently replace what you're reading), plus an `aborted after N — M untested` chip. The completion watcher nulls the frozen POST-start snapshot (stale-badge fix).
- **Persistent results API** (phase 3): `GET /api/xray/configs/model-filter/results` — rows + summary views over `xrayModelFilterResults ⋈ xrayConfigs`. Soft-deleted configs never resurrect (`deletedAt IS NULL` everywhere); `isActive` param; `exitIp` is opt-in (`?includeExitIp=1`); server-side pagination (≤200); search LIKE-escaped; summary = one ordered scan classifying FULL error text in JS. SQL fragments and the JS classifier are two views of one taxonomy in `modelFilterErrors.js` — fragment(cls) = base AND NOT(any earlier base), pairwise-disjoint by construction, proven on real sqlite (the NULL-vs-three-valued-logic trap in the first draft is pinned by tests).
- **Run log viewer modal** (phase 4): "Last run" mode is scoped by the finished run's `startedAt` so its per-class counts match the chips; "All verdicts" is explicitly labeled as spanning runs incl. auto-rotation. Class chips, debounced server-side search, clamped pagination with page reset on dataset change, per-row + TSV copy, exitIp column behind an explicit toggle, live counters footer, and an AbortController + fetch-sequence guard so rapid toggles never show stale data. The dead inline results table (never populated — fire-and-forget POST since 11796d20) is removed. Servers-table badges now show the error class + full probe-time tooltip (badge payload gains `errorClass`, additive, raw error text stays out).

## Verification
- 5 suites / 59 tests green from `tests/` (vitest ^5.1.0): classifier table + precedence pins, real-sqlite parity (every corpus row matches exactly one fragment; JS ≡ SQL), tombstone/exitIp/pagination/search pins, strict-proxy single-prefix pins.
- `detect_changes` per phase; risk assessed (proxyAwareFetch CRITICAL hub — message-only diff; runModelFilterJob HIGH — additive state; dashboard page HIGH — UI wiring).

# v0.6.90 (2026-11-13)

Xray model filter could never test more than 2-3 of ~1300 servers per run — diagnosed live on prod, root-caused to a three-layer misclassification, fixed end to end.

## Root cause (prod 261113, reproduced)
"Test all servers" finished in ~5s with `tested: 3` and status **"done"**. Chain: the filter probes dead nodes on purpose → the bun lane's sidecar fetch dies on the dead route (`The socket connection was closed unexpectedly`) → the lane retried it and wrapped the failure as `OPENCODE_FREE_LANE_UNAVAILABLE` (a LANE fault) → the filter's `isProbeInfraError` matched the wording and set `infraAbort`, skipping the remaining ~1294 configs → `runModelFilterJob` recorded the run as plain "done" without surfacing the abort reason. Every run died the same way minutes after "Clear Cache" reset the cache — hence "1/3 tested, the rest untested".

## Fixes
- **Sidecar tags its own fetch-stage death** (`phase: "upstream"` on the error header): a dead node / socks reset / connection refused is per-route evidence, distinct from internal script failures.
- **New `OpenCodeFreeLaneUpstreamError`** in the lane manager: pass-through (no bounded retry — the retry would hit the identical dead route), no lane-error record (the lane is healthy; the status card must not wave a stale "lane down"). Executor surfaces it as `502 noRetry` WITHOUT the lane-unavailable alert/wording.
- **`abortedReason` on the filter status**: a genuine infra abort still stops the run (by design), but the reason now lands on `modelFilterState` and the dashboard toast reports "aborted after N tested: …" instead of a green "done".
- Genuinely lane-level failures (bun runtime down, unmapped proxy) keep the old behavior unchanged — real infra still aborts, still pages.

## Verification
- New pins: sidecar protocol `{error, phase:"upstream"}` + exit 5; lane pass-through with ONE child and no lane-error record; executor passthrough (no alert, no infra wording, noRetry); end-to-end probe of a dead node classifies NOT-infra (the regression that aborted runs); run-level `abortedReason` lands on job result + status. 12 opencode/xray suites: 79/79 green. detect_changes: expected symbols only (additive change; core transport paths untouched).

# v0.6.89 (2026-11-13)

Post-migration review round: three code-reviewer passes (transport/opencode hand-merge, providers/registry/UI, upstream-completeness audit) over v0.6.88. The completeness audit confirmed all 39 upstream commits landed with zero losses; the transport review found three real defects in the hand-merge interactions — all runtime-reproduced, all fixed here.

## Fixes
- **Overload 429s no longer burn the stable session**: the fork's old in-adapter 429 hooks evicted on ANY 429 — including the transient "inference service is overloaded" 429 that the new retry loop explicitly classifies as not-session-related — so every overload burst older than the 10-min cooldown rotated a perfectly healthy session (session churn the fork's own comments call quota-harmful under per-session accounting). The hooks are gone; the retry loop's session branch is now the single eviction point: body-classified, cooldown-gated, and value-matched across both session stores.
- **Hinted/translated sessions actually re-mint after a session-class 429 (#5559 on the real path)**: the same hooks used to write the rotation cooldown BEFORE the retry loop could evaluate it, so `forgetOpencodeSession` was unreachable for 429s (only 403s reached it) and a flagged per-conversation session stuck until TTL. The upstream test suite never noticed because it mocks `BaseExecutor`, so the hooks never ran; a new real-path suite (`opencode-session-rotation-real-path`) drives the executor through the real base + real `proxyAwareFetch` and pins both behaviors (overload keeps one session across retries AND later requests; FreeUsageLimitError re-mints the hinted id).
- **strictProxy failures no longer strip adapter error contracts**: all three strict-proxy catch sites annotated the original error (message + `proxyInfra`) instead of replacing it with a fresh `Error` — the free lane's fail-fast `noRetry`/`statusCode`/`code` guards and cause chains now survive, so a lane-down under a strict pool no longer rides 3 extra base retries (the exact regression class `surfaceLaneUnavailable`'s `noRetry` exists to prevent), and the double-wrapped message is gone.
- **vitest pinned to ^5.1.0** as a devDependency: the runner was previously ambient (`npx` cache roulette) — newer majors break the `vi.mock`-inside-`it()` pattern and older ones break fake-timer reuse (`quota-auto-ping`). The forwarding suite's mocks were hoisted to module top level (upstream's in-`it()` pattern only collects on vitest 3.x; 4+/5 reject it at collection). A `comment_vitest` field documents the run-from-`tests/` requirement (the alias config lives there).
- `modelScoped` documented in the errorConfig rule-shape comment (advisory flag; model-scoped locking is architectural via `modelLock_<model>` — parity with upstream).

## Verification
- New real-path suite: 2 tests (overload session stability + hinted-session re-mint). 12 affected suites re-run: 75/75 green (overload-retry, wreq-routing ×2, bun-lane, tls-client, strict-env, qoder-proxy-replay, token-refresh ×2, nvidia-params, usage-route-lease). Full suite re-run under the pinned runner (5922 tests): 53 failed / 5748 passed vs the v0.6.88 baseline's 55 / 5745 — the failing set is known-fails plus rotating load flakes; every NEW-vs-baseline entry was re-verified in isolation (green), and the one real incompatibility (forwarding's in-`it()` mocks under 5.1.0) is the hoist fixed above.

# v0.6.88 (2026-11-13)

Upstream decolua/9router v0.5.116 → v0.5.119 migration (39 commits, upstream range `1339107e..1855aa44`) ported via surgical 3-way apply; 6 conflicted files hand-merged with every fork mod preserved. Plus a card display truthfulness fix from the filter sessions.

## Upstream features
- **OpenCode free-lane load shedding matched to the CLI**: a 429 "The inference service is overloaded" that lands after the TLS gate is now retried with backoff (8 attempts, 800ms→4s, abort-aware) instead of surfacing; every other 429/403 hands the session-drop path — the spent/flagged session id is dropped so the next request re-mints instead of 429ing until restart (#5559, 989b1eec).
- **Claude live model list + auto-updating CLI version**: new `utils/claudeCliVersion.js` resolves the latest `@anthropic-ai/claude-code` from npm (6h cache, background refresh, `CLAUDE_CLI_VERSION` pin, floor 2.1.322); `proxyAwareFetch` rewrites outgoing `claude-cli/x.y.z` headers from it; the cloaking billing header follows; the dashboard lists live Claude models via the OAuth bearer + `oauth-2025-04-20` beta (43bc940e + 10b0afa4).
- **New providers**: `synthetic.new` (apikey, usage + key validation via `/v2/quotas`) and SenseNova Intl (`token.sensenova.ai` — separate keys/catalog from the CN site) (ebe398a9 + 402230ed + 14b27dc7).
- **CommandCode live catalog**: the public catalog resolves models for the dashboard and `/v1/models` (registry static list trimmed accordingly); `google/gemini-4-carbon` + `claude-fable-5-2` added (fa73c938 + 60a1b365).
- **Model refresh**: Claude Fable 5.2 + Haiku 5.5 (adaptive-only thinking; Fable 5.1 retired from the catalogs), Gemini 4 Carbon, Codex CLI 0.167.1, xiaomi-tokenplan catalog sync, gemini-4 real pricing (8aef7480 + 12e7930e + 4c7804ef + aaf9b65f + 5e54377b).
- **thinking_levels on `/v1/models`** so clients build effort selectors from the gateway; opencode settings generate effort `variants` per model (7abc190d).
- **clinepass quota tracker** on the usage-limits dashboard (OAuth WorkOS JWT or plain API key) (5f925cf9); **MiniMax desktop lease usage** on the connection (201e81fb); request details display Claude `output_tokens` (fe0d1a29).
- **Proxy pools**: status filter + visible-range selection with shift-click ranges (12256f72); SearXNG shows in the Web Search picker — no-auth providers are no longer implicitly "free-tier" (3a936d13).

## Upstream fixes
- **wreq proxy carry (#5275 follow-up)**: the resolved proxy reaches the wreq-js transport (sessions keyed by proxy identity) and strictProxy fails closed on the adapter path (a76c2afc) — the fork already shipped this as `directFetchProxyBridge`; upstream's observability ported.
- **Single `[DONE]` sentinel** in passthrough streams — an unterminated upstream `data: [DONE]` no longer glues onto the framed one (#5592, 9ae6e147); **zstd only advertised when the runtime can decode it** (#5539, 97b2c545); **undici FormData for STT** multipart (Next's polyfill serializes as text/plain) (ec165e1c).
- **Claude**: `tool_reference` blocks inside `tool_result` renamed when cloaking; quota auto-ping catches resets missed between ticks; bare `claude-*` ids route to Claude OAuth when no anthropic connection is active (f4f5f183 + ce1e0c3c + 29f3db11).
- NVIDIA NIM hardened against parameter rejection and degraded clusters (model-scoped 15min lock on "degraded"; catalog + capabilities refresh — 2275bc0d); CommandCode/Qoder/Fal/muse-web key + cookie validation fixes; codex-image edits hit the native `images/edits` endpoint with a terra fallback; antigravity tolerates `~optional` in tool schemas; Zed Anthropic wire always emits `tool_result.is_error`; explicit input IDs in forms; engine floors declared (`engines.node`).

## Fork-merge decisions
- **undici stays 8.12.x** (user decision): upstream reverted to ^7.30.2 for Node <22.15 support; the fork keeps ^8.12.3 (installed 8.12.4) and declares the honest floor `engines.node >=22.15.0` (root + CLI) instead. The revert's code diff is comments-only, so nothing else diverges.
- **opencode executor hand-merge**: the fork's bun-lane `freeLaneFetch` (stdio transport, fail-fast lane errors, cooldown rotation) stays the directFetch; upstream's overload retry wraps `run()` so BOTH lanes gain the retry; session-class rejections drop through upstream's value-matched `forgetOpencodeSession` **gated by the fork's 10-min rotation cooldown** — a fully quota-capped exit IP cannot turn every request into a re-mint.
- **proxyFetch**: upstream's `proxyCapable` branch NOT ported (dead code next to the fork's `directFetchProxyBridge`); the bridge path now accepts BOTH flag shapes (`options.directFetchProxyBridge` from base.js or a `proxyBridge` function flag for direct callers) and gains upstream's `PROXY ROUTING VERIFIED` debug line + strictProxy fail-close; the credential-free `x-9r-proxy-via` transport proof added to the fork's wreq client.
- **Registry renumbering**: upstream p154/p155 (sensenova-intl, synthetic) imported as fork p153/p154 — fork customs keep p131-135, nace stays p152.
- **errorConfig**: upstream's nvidia "degraded" rule ported into the fork's `providers: [...]` array schema.
- **Tests**: upstream's 3 wreq-proxy suites adapted to the fork mechanism (proxyBridge flag, `{ proxyUrl }` ctx, raw-URL session keying documented as stricter identity isolation); the overload-retry suite runs verbatim (the cooldown-gated drop is transparent to it); `nvidia-params` converted from node:test to vitest; `usage-route-lease` mocks the fork's strict-proxy gate helper. known-fails gains the under-documented second gotScraping case (the fork disabled got-scraping long ago).

## Fixes
- **`children N/M` denominator follows settings, not the last request**: the badge's denominator came from `lane.maxConcurrency` — a snapshot of the cap used by the LAST lane request — so right after raising the cap (e.g. 3 → 5) the card kept showing `x/3` until some request happened to land. The denominator is now the settings value (what a NEW request will actually use; settings are read per request), falling back to the lane snapshot while settings load. The numerator (`busy`) was already live-correct — `0` simply means no child is running at poll time.

# v0.6.87 (2026-11-13)

Small card-truthfulness fix from the first real filter sessions: the dashboard kept waving a lane failure long after the lane recovered.

## Fixes
- **`lane.lastError` clears on a successful round-trip**: the sticky error was only ever written (never cleared outside tests), so after one dead node the "Last lane error" line stayed on the card indefinitely — reading as "still broken" while children were actively serving. A successful attempt (first or retry) now clears it; the per-kind unavailable alerts keep their own 1h-dedupe history.

## Verification
- Fail-fast test extended: two failed attempts record the error, then a successful lane request clears `lastError`/`lastErrorAt`, with the slot fully released before the next test. 9 lane/PoW/build suites green (57 tests).

# v0.6.86 (2026-11-13)

First real filter runs on a CLI deploy (75 tested / 12 usable) exposed two follow-ups: a false-fail race that can mark healthy nodes as failed, and the same foreign-cwd gap in the DeepSeek PoW worker that the sidecar had.

## Fixes
- **Exit-before-flush race in the lane's first-line read**: the child's `exit` event can be delivered before the stdout stream hands over its buffered data — short-lived children (a filter run's rapid small probes) surfaced it as a false `bun child exited before headers (code 0)` even though the header was in the pipe the whole time. With "Delete failures" on, that could prune usable configs. The rejection now defers to stdout actually ending (deadline still bounds it); genuinely empty stdout still fails fast with the exit code.
- **DeepSeek PoW worker resolution hardened**: cwd-only → cwd + `<entry-dir>/app/open-sse/lib` (npm CLI layout) + `<entry-dir>/open-sse/lib` (bare standalone), and a miss throws with every candidate tried — same class of fix as the bun-lane sidecar (worker is runtime-loaded and never traced; foreign-cwd launches like systemd/pm2 missed the only candidate).

## Verification
- Deterministic race test: adversarial ordering (exit event first, then the buffered header + end) resolves the header; empty-stdout exit still rejects with the code; fast full exchanges ride the lane end-to-end. PoW resolution suite: cwd-first back-compat, CLI layout, bare-standalone layout, tried-list error. Sidecar packaging (v0.6.85's copy + assert) now covered in cli-build-artifacts too. 10 lane/pow/build suites green (60 tests).

# v0.6.85 (2026-11-13)

The v0.6.84 sidecar fix covered standalone/Docker deploys but missed the npm CLI tarball — a CLI deploy shipped without `open-sse/services/opencodeBunSidecar.mjs`, so the lane refused every free-lane request with `bun sidecar script not found`. That is what "0/2 usable" on the Model Proxy Filter really was: the real-chat probe aborts on lane-down (app-side infra) without writing results, so the usable count stayed empty.

## Fixes
- **CLI packaging ships the sidecar**: `cli/scripts/build-cli.js` now copies `open-sse/services/opencodeBunSidecar.mjs` into the bundle (`app/open-sse/services/`) with a build-time assert — the same belt-and-braces pattern as the DeepSeek PoW worker (runtime-loaded, never traced/bundled).
- **Resolution candidate for the CLI layout**: the lane also tries `<server-entry-dir>/app/open-sse/services/` (entry = `cli.js` → `<pkg>/app/...`), covering systemd/pm2-style launches whose cwd differs from the package app dir; the cwd candidate still covers the normal launch (next-server runs with cwd = `<pkg>/app`).
- The typed refuse's `tried:` list picks up the new candidate automatically.

## Verification
- Sidecar-resolution suite extended: the npm-CLI-layout candidate resolves and is the spawned script (no other candidate wins). 7 lane-side suites green (40 tests). `copyOpencodeBunSidecar`/`assertOpencodeBunSidecar` smoke-tested against a temp bundle dir.
- CLI deploy sanity: after hand-placing the sidecar, a real chat request returned the upstream 429 FreeUsageLimitError instead of the lane 502 — the chain (sidecar → bun → v2 gate) is proven end-to-end; probe results pending exit-IP quota reset.

# v0.6.84 (2026-11-13)

Hotfix for the first real deploy of the bun lane: a bare-standalone runtime spawned bun at a sidecar path that did not exist there, and bun exited 1 without our protocol header - reading as a mystery "bun child exited before headers (code 1)" on the card. Plus the manual bun install path asked for during that deploy.

## Features
- **"Install bun now" button** (free-lane card, shown only when bun is missing): POSTs `/api/opencode-free-lane/prewarm` (GET-free like every mutation route) to run the digest-pinned installer up front instead of waiting for the first free-model request to download it mid-chat. Idempotent when bun is already installed, and the installer is single-flight, so a double-click or a racing first chat request shares one download. Failures surface inline on the card (`Install failed: ...`).

## Fixes
- **Sidecar resolution hardened**: candidates now include the server-entry dir (`dirname(argv[1])` - repo root under `node custom-server.js`, `.next/standalone` under a bare standalone run) on top of the module dir and cwd; `scripts/copy-standalone-assets.mjs` now copies `opencodeBunSidecar.mjs` into the standalone output (mirroring the Docker deploy's `COPY /app/open-sse`); and when NO candidate exists the lane refuses up front with the typed unavailable error listing every path tried - never spawns bun at a missing path again.
- **Child stderr surfaces**: a pre-header exit now carries bun's own stderr (up to ~300 chars) in the lane error and `lane.lastError` - the dashboard card shows the actual diagnosis instead of a bare exit code.

## Verification
- New suites: sidecar resolution (typed not-found + tried list, env override verbatim, slot never leaks on the refuse path) and stderr surfacing (real crashing child, marker text lands in the lane error + lastError). 7 lane-side suites green (39 tests). Standalone copy verified on the built output.

# v0.6.83 (2026-11-13)

Completes the bun-lane settings surface: the free-lane knobs get their dashboard card.

## Features
- **"OpenCode free lane" card** (Xray dashboard, between Model Filter and Servers): engine kill-switch select (`bun` / `legacy`), max-concurrent-children select (1-16 presets, unlisted persisted values still shown), and live lane status badges refreshed every 15s from `GET /api/opencode-free-lane` (bun installed/version, children busy/max, queued, unavailable-alert time, wire snapshot version, last lane error, R8 known-refused models). Operator notes are rendered inline: ~22MB steady / ~70MB spawn-peak RAM per child (keep <=5 on ~1GB VPS), changes apply to new requests without restart, and upstream per-exit-IP quota means extra concurrency shortens queues but does not buy upstream throughput.

## Verification
- Production `next build` green (156/156 pages; pre-existing unrelated traced-file warnings on oauth/tunnel routes only). Lane suites 32/32. Card fields cross-checked 1:1 against the status route payload.

# v0.6.82 (2026-11-13)

Follow-up to the v0.6.81 bun lane: the free-lane concurrency cap becomes a user setting instead of a hard-coded 3.

## Features
- **`opencodeFreeLaneMaxConcurrency` (default 3, clamped 1..16)**: max concurrent bun-lane children. RAM scales linearly (~22MB steady / up to ~70MB spawn-peak per child) — keep <=5 on an 836MB VPS; bigger boxes can raise it. Read per request, so changes apply to new requests immediately without a restart; a settings read failure fails open to 3. Surfaced by `GET /api/opencode-free-lane` `lane.maxConcurrency`. Saturated lanes still fail fast with the BUSY-typed 503 (info alert) — raising the cap only changes when that happens, not what happens.

## Verification
- Lane suites 32/32 (2 new: cap=1 honored with BUSY queueing + settings-failure fail-open to 3); all feature suites green.

# v0.6.81 (2026-11-13)

The OpenCode Free (noAuth) lane now ships its traffic through per-request Bun stdio children replicating the v2 CLI wire exactly - the lane that the v2 free-tier gate was actively refusing (Node TLS fingerprint) becomes the primary engine, with a one-key kill-switch back to the old path.

## Features
- **Bun stdio free lane (default ON)**: chat traffic for chat-format free models routes through `opencodeFreeLaneFetch` - one short-lived `bun` child per request (`open-sse/services/opencodeBunSidecar.mjs`), stdout carrying a JSON header line then the raw SSE passthrough, abort = kill child (quota-safe by construction), semaphore <= 3 with a bounded waiter queue. Bun 1.4.0 is downloaded on demand by a digest-pinned installer (`src/lib/runtime/bunInstaller.js`, shared staging/atomic-swap/rollback helpers with the xray installer). The wire itself is CLI-identical: an embedded, minimal-and-scrubbed snapshot (`open-sse/providers/opencodeWire.snapshot.json`, P0-proven 7.7KB composition, 5/5 vs the live gate) supplies the harness system prompt, tool manifest and identity headers; the caller system message is dropped and snapshot tools win the dedupe. Request-side render hard-fails on leftover placeholders.
- **Fail-fast, no silent fallback**: two failed lane attempts (5s budget) -> typed `OPENCODE_FREE_LANE_UNAVAILABLE` HTTP 503; a socks proxy without a verifiable xray HTTP inbound -> distinct unmapped-proxy 503 (the new `resolveXrayHttpProxyUrl` derives the paired inbound at socks+1, TCP-verifies it, negative-caches 30s). Both alert (`opencode-bun-lane-unavailable`, 1h dedupe; unmapped = info). The probe infra classifier treats lane-down as app-side infra so the model filter aborts instead of failing every node.
- **Engine kill-switch**: settings key `opencodeFreeLaneEngine` = `bun` (default) or `legacy` restores the exact pre-bun-lane path (`opencodeTlsFetch`). The 3 responses/messages-format free models (`muse-spark-1.2/1.3-contributor-free`, `union-alpha`) stay legacy regardless - the v2 gate refuses their shaping (R8, observable via `GET /api/opencode-free-lane` `lane.modelsKnownRefused`).
- **Observability**: `GET /api/opencode-free-lane` (read-only): engine, bun install state/version, lane occupancy + last error, snapshot `{clientVersion, sourceSha, capturedAt}`, `lastUnavailableAlertAt`, known-refused models. Snapshot sync is detect-only (24h tick pings the upstream npm metadata; drift raises `opencode-wire-drift`, never writes at runtime). Operational note: that tick reveals the install IP to opencode.ai (SEC-5) - documented in `docs/ARCHITECTURE.md`.

## Fixes (found by the P7 replay against the live gate)
- **Cancel-crash**: consumer cancel left trailing child stdout hitting a closed stream controller - uncaught crash. Guarded push + closed flag.
- **stdin belt time bomb**: the sidecar belt-exited on stdin close; env transport closes stdin at spawn by design, so live streams could die at an arbitrary point (200s with empty bodies). Belt removed; orphan protection stays with the idle/total watchdogs.
- **Exit-before-flush truncation**: the lane closed the stream on child exit-0, but exit can beat pending pipe data on Windows - 200 with an empty stream. Clean exits now defer closing to stdout end.

## Verification
- Lane suites 24/24 green (child protocol under real node children, manager streaming/semaphore/abort, executor integration, probe e2e with the real lane + spawn capture); all gate-named pre-existing opencode suites (`opencode-session`, `opencode-fingerprint`, `opencode-free-*`, `opencode-go-*`) green. Full suite: failure list baseline-identical to pre-feature HEAD (verified on a worktree for the 3 ambiguous files; the rest are documented Windows/env noise).
- Mode A replay (fixture -> real lane -> live gate): 3/3 PASS on the first set (200 + first SSE chunk, paced, fresh session per run, cancel each run); two later sets surfaced the three fixes above; the final set stopped per plan R4 on a per-IP quota 429 (replay cadence, not wire drift - same IP served 200s with the identical snapshot minutes earlier). Replay paused; re-verify 3/3 after the quota window (`plans/261112-2130-opencode-bun-free-lane/reports/mode-a-replay.md`).
- VPS live acceptance checklist: pending, not reachable from the dev machine (`plans/261112-2130-opencode-bun-free-lane/reports/vps-acceptance.md`).

# v0.6.80 (2026-11-12)

"Usable" for free-lane models can now mean what it says: an opt-in toggle makes the xray model filter send a REAL chat completion per tested node for noAuth free providers (OpenCode Free), instead of the v0.6.76 connectivity-only check.

## Features
- **Opt-in real-chat probe for free models** (`xrayModelFilterFreeChatProbe`, default OFF): when enabled (Xray dashboard → Model Filter → "Real chat probe for free models"), free-lane probes ride the same chat path as keyed providers (`getProviderCredentials` → `handleChatCore` with `strictProxy` through the tunnel). "Usable" then means the exit IP actually answers the model — the per-exit-IP free quota that connectivity checks cannot see (public v2go exits 429 `FreeUsageLimitError` while the tunnel itself is perfectly alive — see `plans/reports/Research-261112-opencode-free-429-per-ip-quota.md`). Upstream 429s keep the `tunnelOk` shape so prune never deletes a working node. Default behavior is unchanged; the setting costs one tiny completion of real free-tier quota per tested config.
- **Per-config stable sessions for api-mode probes** (`connectionProxyProbeTag`): api-mode routes every config through the SAME worker SOCKS URI, so a real chat probe would have collapsed all exits into one stable session — exactly the session-hopping pattern the v0.6.76 guard exists to prevent. The executor's `identityKey` now honors a per-config probe tag (highest precedence, set only by the filter) so each probed exit keeps its own session; spawn-mode is naturally isolated via its unique temp SOCKS port.

## Verification
- `xray-filter-free-lane-guard` extended (7 tests): default guard unchanged (connectivity-only, `handleChatCore` never called), opt-in rides the chat path with the probe tag + `strictProxy` wired, 429 keeps `tunnelOk`; `opencode-session` extended for `connectionProxyProbeTag` session isolation. xray area: 243 tests green; impact LOW on both probe symbols; detect_changes high-marking comes solely from the dashboard page component gaining a checkbox.

# v0.6.79 (2026-11-12)

Follow-up to the v0.6.78 VPS-killer hotfix: the free-lane filter now measures the tunnel for real, and a periodic reaper guards against live leaks between boots.

## Fixes
- **Proxy probes no longer go direct**: `src/lib/xray/tester.js` (model-filter + per-config Test latency/exit-IP probes) and `open-sse/translator/concerns/image.js` (codex image prefetch) passed their package-undici dispatcher to the patched GLOBAL fetch, which strips the option — requests silently egressed from the host. Production evidence (2026-11-10): every free-lane filter "pass" recorded the VPS's own IP as `exitIp` (false positives for dead nodes), and the image prefetcher's SSRF validated-IP pin (DNS-rebind TOCTOU guard) was silently defeated. Both now ride the package's own undici fetch — the house pattern from `proxyTest.js` / `proxyFetch.js` `rawFetch`. Regression tests assert the patched global fetch is never called (RED on the old code via the exact production mechanism); image test mocks migrated from `globalThis.fetch` to the undici module.
- **Deploy note**: old "pass" rows in `xrayModelFilterResults` were measured direct — clear the model-filter cache (Xray dashboard → Filter → Clear cache) after upgrading so the filter re-measures through the real tunnel.

## Features
- **Periodic temp-probe reaper**: `startPeriodicTempReaper()` sweeps orphaned temp-xray artifacts every 15 min. The boot reap only helps after a restart — which is exactly how the v0.6.76-77 leak stacked 364 zombie processes across one day without anything cleaning up. Bounded by design: skips ticks while a model-filter job runs (its probes legitimately own these artifacts), unlinks only temp files older than 10 min (a live probe holds its config for seconds), and never touches blue-green draining retirees (they may still be serving in-flight requests mid-operation). Wired into the boot-critical set behind a singleton guard; boot behavior unchanged (`fileMaxAgeMs=0`, draining included).

## Verification
- RED→GREEN: new regression tests failed on pre-fix code exactly via the production mechanism ("global fetch called 1×"), green after; boot-set test extended to assert the periodic reaper starts exactly once per process.
- xray/image/prefetch/concern area: 377 tests green. Full unit suite failure list byte-identical to HEAD via stash-diff (remaining failures are documented Windows/baseline environment noise); impact + detect_changes LOW with zero affected execution flows.

# v0.6.78 (2026-11-12)

Hotfix: the free-lane (noAuth, e.g. OpenCode Free) model-filter probe leaked one temp xray process per probe — accumulated 364 leaked processes in one day and hard-locked a 1GB production VPS.

## Fixes
- **Free-lane filter probe leaked its temp xray** (`testSingleConfigWithModel`, `src/lib/xray/manager.js`): v0.6.76 inserted the connectivity-only early-return BETWEEN `spawnTempConfig()` and the `try/finally { temp.cleanup() }`, so every noAuth-free probe returned without killing the temp xray it had just spawned — leaking the process, its `config.json.model-test-*.json`, and the SOCKS port reservation (spawn-mode only; api-mode unaffected). The auto model filter that runs after every subscription sync then leaked one process per probed config: on an 836MB VPS with 828 active configs (`xrayModelFilterAll: true`, model `oc/deepseek-v4.1-flash-free`), four auto-filter runs on 2026-11-10 left 364 zombie xray processes (~5.5GB committed) → swap thrash → hard lockup with total SSH loss; 366 of 512 probes in the final run also failed with "Failed to spawn temp xray" (spawn EAGAIN) as the box ran out of resources mid-run. An identical earlier accumulation (260 leftovers, box reboot) is on record from 2026-11-02. The free-lane branch now sits inside the same `try/finally` so every return path cleans up; verified with an isolated process-level repro (25/25 probes leaked before, 0/0 after; normal-provider path unchanged) and the existing `xray-filter-free-lane-guard` / `xray-model-filter-*` suites (11 green).

## Known issues (not in this release)
- Free-lane filter "pass" rows can be false positives: on the server runtime the `testProxy` probes' per-request `dispatcher` (SOCKS tunnel) is dropped by the patched global fetch, so the exit-IP check goes direct and records the host's own IP (observed: all 146 passes had `exitIp` = the VPS IP, `tester.js:12-15` documents the failure mode). The filter's free-lane verdicts should be treated as unverified until this is fixed separately.

# v0.6.77 (2026-11-09)

Upstream decolua/9router v0.5.112 → v0.5.116 migration (29 commits, upstream range `1fe586bb..1339107e`) ported via surgical 3-way apply; every fork mod on the 26 overlapping files preserved and hand-merged.

## Upstream features
- **Transport spine — DPI + dead keep-alive sockets**: undici 7.30.1 → **^8.12.3**; all direct-path fetches now ride a shared curved ClientHello Agent (`NINEROUTER_TLS_ECDH_CURVE`, default X25519, happy eyeballs RFC 8305) — `--dns-result-order=ipv4first` dropped from server spawns; keep-alive TTL capped at 4s (`FETCH_KEEPALIVE_TIMEOUT_MS`, upstream `Keep-Alive` headers can no longer stretch a socket to 600s); a pooled socket that dies before response headers is replayed once on a no-keep-alive dispatcher (`FETCH_FRESH_RETRY=off` disables), and executor retries force a fresh socket after 502/connect-timeout (963787f7 + 736be957). Fork's refcounted SOCKS-aware proxy cache, strictProxy alerts and proxyBridge keep working — proxied agents also gained the curved `requestTls`.
- **CommandCode CLI v1.88.5 data-bridge alignment + credential auto-import**: header bump, `passthroughModels`, robust `openai-to-commandcode` message conversion (tool-name resolution, error-text outputs, 64k max tokens, `reasoning_effort`/envelope fields), usage `cachedTokens`, and a new `Import from CLI` button probing `~/.commandcode/auth.json` (b114fa9f).
- **Antigravity: separate Gemini 4 Argon quota** — weekly/5h windows tracked, displayed and strike-cleared independently, with Ultra shared-pool fallback (8a833631).
- **Codex Image: GPT Image 2.6** (`gpt-image-2.6-flare`, `gpt-image-2.6-sunburst`), native OAuth image generation for simple prompts, real upstream tool failures surfaced (783c9325 + a6d3cdbf + 896ef10c).
- **SenseNova**: `sensenova-6.8-flash` and `glm-5.3` (b9c34543).
- **OpenCode Go**: endpoints moved to `opencode.ai/inference/go/*` (registry, executor, validate/test routes — the fork's token-free `/usage` probes kept and re-pointed); Claude adaptive reasoning on the Messages transport (7ef6df56 + 633c82f5).
- **Add All Active Models** now includes no-auth, alias and custom models via the new shared `selectableModels.js` picker core (69d51c0c).
- **TTS voices without dashboard auth** for edge-tts/local-device (in-process, no self-fetch 401) (a4069daf); **Jina/Tavily honor the requested output format** (93bec5d8).

## Upstream fixes
- Thinking config kept on OpenAI tool-result turns (#5171); explicit DeepSeek thinking budgets preserved on `openai-compatible-*` nodes (#5108); Claude cache markers retained for DashScope targets (#2069); all Gemini tool results + follow-up parts preserved (#2393); concrete MIME for remote Gemini images; `tool_reference` blocks naming stripped tools dropped (z.ai 400); codebuddy-intl keeps client system prompts (WAF); kiro stops splicing unserved regions into service hostnames + `KIRO_INTEGRITY_GATE=off`; launcher startup ~2.5x faster (PID-file `stopPreviousInstance`, no machine-wide process scans); CLI tarball ships `deepseek-pow-hash.js` next to the PoW worker (#5460); tray reports when it never started; runtime installs stay local under global npm hooks (`--global=false`, #5443); lazyRuntime keeps named exports through CJS chained re-exports.

## Fork-merge decisions
- **Terminal tool-name gate (#5319), both layers**: the fork's `maskTerminalToolNames` (semantic `terminal`→`term` aliases, runs first in `applyFingerprintTools`) stays authoritative; upstream's `GATED_TOOL_NAME_RE` gate inside `concealFingerprintToolNames` (alias `run_command`) is ported as defense-in-depth — no production behavior change, upstream's new tests pass verbatim.
- **proxyFetch hand-merge**: upstream's `rawFetch` (package's own undici), capped direct dispatchers, stale-socket replay and `forceFreshSocket` plumbing layered onto the fork's refcounted/SOCKS/single-flight proxy cache, strictProxy alert policies and `directFetchProxyBridge`; the fork's never-closed insecure singleton is subsumed by the capped insecure direct dispatcher.
- **lazyRuntime**: fork keeps its `new Function` native import + manual exports-map walk (upstream's `createRequire` path deliberately not taken) and gains upstream's `unwrapCjsNamespace` so CJS chained re-exports (playwright-core `chromium`) keep named exports.
- **opencode-go validation/test routes**: fork's token-free `/usage` probes kept (upstream reverted to a 1-token chat ping); URLs follow the registry's new inference endpoints.
- **undici 8**: fork's SOCKS dispatcher uses the stable custom-connector contract — verified against 8 (full suite + build).

## Verification
- Full vitest suite vs `tests/__baseline__/known-fails.txt` (failing set byte-identical, 0 new regressions); providers baseline regenerated via `scripts/snapshot-providers.mjs`; webpack build verified with undici externalized (`serverExternalPackages`) and force-shipped via `outputFileTracingIncludes`; detect_changes() scoped to expected symbols/flows.

# v0.6.76 (2026-11-02)

OpenCode Free lane: kill the self-inflicted `429 FreeUsageLimitError`. Live evidence from the production box showed even a byte-faithful request (fingerprint tools + `<env>` marker + minted-now session + pinned `2.0.26` UA) is 429'd from the home IP — the fork itself was the quota burner: the xray model filter spent real free-tier completions and hopped the process-wide stable session across every tested exit IP, while the "live UA" feature read a npm package that never carried the v2 CLI. Also fixes the model-filter 408.

## Fixes
- **Live UA feed corrected to `@opencode/cli`**: the live CLI-version lookup read `opencode-ai@latest`, but that package only carries the retired 1.x line (live 2026-11-02: `latest`=1.19.5, zero 2.x versions ever published there). The v2 CLI ships as `@opencode/cli` (bin `opencode`, github.com/anomalyco/opencode) — the fork had been stamping a v1 version into the v2 UA shape (`opencode/latest/1.19.5/cli`), exactly what the free gate rejects. Pre-v2 feed values are now refused with a debug log; resolved live today: `opencode/latest/2.2.5/cli`. The pinned `2.0.26` stays as the pre-resolve/outage fallback.
- **Model filter never probes noAuth free lanes** (api-mode and spawn-mode): each filter probe was a REAL chat completion through the tested node — a 50-node run (auto re-run after every subscription sync) burned real free-tier quota. Worse, every free-lane request in the process shares ONE stable session (the noAuth virtual connection), so the filter dragged that single session across dozens of exit IPs — the session-hopping pattern no real client produces, which the gate flags; the user's own traffic then 429s `FreeUsageLimitError` long-term. Free-lane filter probes now judge nodes by tunnel connectivity only (exit-IP fetch through the node), mirroring the dashboard Test-button policy (upstream PR #5193 / issue #5149).
- **Stable sessions are pinned per exit and self-heal on 429**: session identity now includes the resolved proxy exit (URL/entry), so a rotating pool or a filter can never hop one session across IPs. On a 429 the identity's session is rotated (10-minute cooldown) instead of sticking to the flagged session id for the whole 2h idle TTL — the flag outlives any single quota window.
- **`/api/xray/configs/model-filter` no longer 408s**: the POST awaited the entire job (minutes: N nodes × probe timeouts + traffic pauses) and got transport-killed mid-run (408 in the wild) while the job kept running server-side — the dashboard reported a failure for a healthy run. The route now starts the job and answers immediately with `{started:true}`; the dashboard's existing status poll drives progress, completion toasts, and busy state (only a running→done transition toasts, so page loads stay silent).

## Verification
- Live: UA resolution verified against npm (`opencode/latest/2.2.5/cli` from `@opencode/cli/latest`); api.json catalog syncs 33 responses-only / 50 deprecated models; current free ids (`beam-free`, `flint-40b-free`, `mimo-v2.6-flash-free`, `nemotron-3.5-*-free`, `deepseek-v4.1-flash-free`, `glm-5.3-flash-free` — muse-spark free retired) route via the live catalog.
- New suites: `xray-filter-free-lane-guard` (free-lane probe = exit-IP fetch, `handleChatCore` never called, keyed lanes unaffected), `xray-model-filter-route` (returns <2s with a never-settling job, body clamps, already-running skip, job rejections never surface as unhandled); catalog tests pin the `@opencode/cli` feed URL and the 1.x-refused/2.x-accepted flow; session tests cover exit-scoped identities and 429 rotation. OpenCode + xray area: 342 tests green.
- Isolated boot check (separate `DATA_DIR` + port): app boots clean, no regressions to the installed instance; full-suite failing set matches the known flaky baseline (499 parallel workers; failing file sets differ run-to-run even on a clean tree).

# v0.6.75 (2026-11-02)

OpenCode free-lane transport hardening, ported from the community's evidence base (upstream #5325/#5275/#5319, OmniRoute #17869) after live A/B experiments on the production box. Also ships `6848c5c9` (fix(genspark): guard frozen `import.meta.url` `__dirname` — Linux-built bundle 500s Windows routes).

## Fixes
- **TLS transport rides a REAL browser profile, resolved at runtime** (OmniRoute #17869): the free gate refuses pinned-cipher impersonations — extension order, supported groups and signature algorithms also count (upstream #5325: every impersonated profile refused while Bun itself passed). `opencodeTlsClient` now defaults to the newest `chrome_*` profile in the installed wreq-js catalog (`getProfiles()`), so the fingerprint tracks whatever the installed wreq-js ships. `OPENCODE_TLS_PROFILE=chrome_142` pins one, `legacy` restores the old cipher-list behavior (also the fallback when no catalog is readable).
- **Proxied free-lane requests keep the impersonated ClientHello** (upstream #5275): they used to silently degrade to native fetch through the proxy dispatcher and hit the TLS gate. `proxyAwareFetch` now hands the connection proxy to a `directFetch` that opts in via `proxyBridge` — wreq sessions are proxy-PINNED at creation ("Session proxy cannot be changed after creation", measured live), so the client keeps a small LRU pool (24 sessions, 5-min idle sweep) keyed by (profile, proxy). Non-bridging directFetch consumers (codex STT) are untouched — the flag is opt-in and byte-identical behavior without it. This also fixes the xray **model filter's** free-lane probes, which always egress through a proxy.
- **Declared tool names containing "terminal" are masked on both free lanes** (upstream #5319): the gate 429s any `tools[]` name with that substring (case-insensitive, name-only — history is never inspected). Both the chat/responses shapes of the opencode and zen executors alias the substring away and the existing response-side rename map restores the caller's spelling on `tool_calls` (incl. `tool_choice` retargeting).
- Dashboard free-lane connection test without spending quota: already shipped in an earlier migration (#5149) — verified present, no change.

## Verification
- Live A/B on the production box pinned the mechanics: wreq rejects per-request proxy changes (sessions are proxy-pinned), the newest shipped profile is `chrome_149`, and cipher-list vs browser-profile both still 429 from quota-walled IPs — the quota wall masks the TLS layer until an un-flagged IP window opens, so the transport fix is validated structurally (session/proxy/pool wiring covered by tests) rather than by a green request.
- New `opencode-tls-profile` suite (resolution, override, legacy fallback, proxy pinning, pool reuse/LRU/reset, bridge opt-in, non-bridging isolation) + terminal-mask block in `opencode-fingerprint` (aliasing, collisions, tool_choice retarget, response round-trip, clean-set no-op). 82/82 green; full-suite failing set byte-identical to the known-fails baseline.

# v0.6.74 (2026-10-30)

Upstream decolua/9router v0.5.112 migration (range `e70ea24d^..1fe586bb`, 14 commits, 45 files) + 3 fork fixes found during verification.

## Upstream v0.5.112 (ported)
- **New provider: Nace Drex (System One lane)** — registry `nace.js`, renumbered upstream p153 → fork **p152** (fork's runcrate owns p151).
- **New feature: MiniMax Code desktop lease auth** — `minimaxCodeLease.js` named-pipe broker to the desktop app, OAuth `mcode-lease` action route, `MinimaxLeaseButton` + "Desktop Lease" auth type in the provider page.
- **CommandCode headers aligned with official CLI 1.88.0** — shared `commandCodeHeaders.js` used by executor, usage service, translator and the validate route (validate keeps the fork's 30s AbortSignal).
- **CodeBuddy plugin request/conversation id headers** on both -cn/-intl lanes (golden header snapshot re-stamped).
- **Codex GPT-6.1 Terra** (registry + capabilities contextWindow 500k + pricing + `[1m]` siblings untouched).
- **GitHub Copilot: Claude 5.5 thinking rules on dotted model ids**; **NVIDIA NIM reasoning alias normalization**; **Gemini protobuf type predicates on schema items/properties**; **non-streaming responses now reject SSE-format errors**; **bulk-add treats `LLM|id|secret` as an opaque token**; **DeepSeek PoW hash ported to the noble-hashes implementation** (542→136 lines, no new deps).
- **lazyRuntime (upstream e70ea24d "Fix OpenCode")** ported by intent into the fork's bundler-proof architecture: npm install anchored by a runtime `package.json` (`9router-runtime`) so it can't adopt a parent install root, and partially-extracted installs are wiped and retried once. The fork KEEPS its `new Function` native-import + manifest entry resolution — upstream's `import("node:module")` createRequire path is deliberately NOT taken (that's the bundler-hazard family the fork escaped in v0.6.65–v0.6.67).
- **Dockerfile: wreq-js + playwright-core bundled into the runner** (upstream #5245 pattern, pinned to the fork's `LAZY_DEP_VERSIONS` ranges) — previously the image relied on an on-demand npm install at first OpenCode Free use.

## Fork fixes shipped alongside
- **`security=false` links parse again** (workers-generator links emit `security=false/0/off/no` to mean "no TLS"; Xray rejected the raw string at config load — `Unknown security "false"`) — normalized to `none` in `buildStreamSettings`, keeping `tls`/`reality` untouched.
- **Port picking survives Windows port-exclusion ranges** — Hyper-V/WSL dynamic exclusions can swallow the whole 531xx switch range (observed live: 53105–53204 fully excluded, every bind EACCES, netstat silent). `pickFreePort` now falls back to an OS-assigned ephemeral port instead of failing the switch/temp-spawn with "No free SOCKS port available".
- **Migration conflicts resolved by hand (4):** registry renumber (above), capabilities codex Terra entry alongside the fork's `gpt-6.1-sol` floor, ConnectionRow keeps the fork's Managed auth icon AND gains upstream's Desktop Lease badge, validate route keeps the fork's 30s abort + upstream's shared headers.

## Tests
- 8 new upstream suites ported green (nace, minimax-lease, commandcode-headers, codebuddy-channel-headers, nonstream-sse-error, gemini-schema-array-items-predicate, github-claude-5-5-thinking, bulk-add-names) — 114 tests.
- Full suite: failing set byte-identical to the known-fails baseline after the two fixes above; golden header snapshot re-stamped (codebuddy headers, version bump).
- v2go/xray area: untouched by the upstream range (0 of 45 files); fork's 44 parser tests incl. all v2go fixtures green.

# v0.6.73 (2026-10-28)

The 2026-10-28 model-filter mass-prune incident (351 configs hard-deleted in one run, 0 passes, everything "failing fast") — root-caused to a binary × config-shape mismatch, not to v0.6.72 and not to any cache.

## Fixes
- **Hysteria2 shim now carries `version: 2`:** Xray-core gates the `"hysteria"` network on `version == 2` at config-load time. Binary 26.3.27 rejects the shim's `hysteriaSettings` without the field (`infra/conf: version != 2`), so every temp test xray for a hy2 node died before opening its SOCKS port — every hy2 probe failed in ~1s with "SOCKS port did not open for temp model test" (74 of 874 active configs on the incident box; 100% of one subscription's hy2 pool). Verified empirically against the production binary: the same config without `version` never opens the SOCKS port; with `version: 2` it starts immediately.
- **Spawn-side filter failures never prune:** "SOCKS port did not open", binary missing, unrenderable link, no provider credentials — all of these mean OUR test instance never ran, so no verdict about the node was produced. They are now flagged `spawnFailed`: the prune policy refuses to delete (`reason: "spawn_failed"`), the fail-cache stays unpolluted, and unlike `infraError` they do NOT abort the run (one unspawnable config is not systemic). This was the exact hole the incident fell through: connection-level failures were prunable by design, and from the policy's seat a spawn failure looked like one.
- **Mass-prune canary:** a prune pass that has tested ≥10 configs, passed none and stacked ≥10 consecutive prunable failures suspends pruning for the rest of the run (`pruneSuspended` in the run summary; remaining configs are still probed and recorded, just never deleted). Upstream-rejected (429/403) and spawn-side failures don't count towards the streak — they signal provider conditions, not dead nodes. Second mass-prune incident to date (108 earlier, 351 now); this caps the blast radius at 9.

## Tests
- `xray-parser`: new Hysteria2 block — `hysteriaSettings.version === 2` load gate, obfs passthrough alongside version, missing-auth rejection.
- `xray-filter-prune-policy`: spawn-failure refusal + a full canary suite (quiet on interleaved passes, trip-and-latch at the threshold, 429/spawn failures never trip, streak reset on a pass).
- Suite: 4624 passed / 51 failed — identical to the pre-change baseline (49 known + 2 under-load xai flakes); all 31 xray test files green.

# v0.6.72 (2026-10-28)

Two follow-ups to v0.6.71, both closing commitments made in [#14](https://github.com/vibecoder11200/9router/issues/14) and in the v0.6.71 post-migration audit.

## Fixes
- **`opencode-zen` session prefix minted from `Date.now()` (issue #14 sibling path):** the zen executor still derived its session time field deterministically from the SHA digest — stable per conversation, but decoding to a random point in the 2^36 ms mask window, so non-opencode clients on the zen provider hit the same 403 `FreeTierError` the issue diagnosed. It now mints `ses_${descendingTimeHex(Date.now(), 1)}…` like the main executor and keeps per-conversation stability via a TTL-evicted memo (`translatedZenSessions`, mirroring `translatedOpencodeSessions`), so retries reuse one upstream session instead of minting new ones (the 429 `FreeUsageLimitError` trigger). The semantic time-window test now covers BOTH translators — the old zen path would fail it.
- **SIGTERM-race in the shutdown handler (found live on a headless box):** the v0.6.71 handler ran all cleanup inside an async IIFE whose FIRST step was `await import("…/manager.js")`. Next.js registers its own SIGTERM handler whose graceful-exit path calls `process.exit()` — on an idle headless server it wins the race and the async cleanup never runs (observed: SIGTERM to next-server exited the app with xray still alive and the pid file intact). The critical stops now run SYNCHRONOUSLY in the handler before any await — `stopXray()` (signal + pid-file clear), DNS-entry removal, MCP bridges, cloudflared, DS2API, headroom — because a synchronously-sent signal cannot be un-sent by a later `process.exit()`. The draining sweep + browser-engine cleanup stay async best-effort, bounded by the 5s hard timeout; the boot reaper remains the last line of defense.

## Tests
- `opencode-session`: time-window assertion extended to both translators; zen memo stability + per-conversation isolation added.
- `boot-critical-startup`: new regression test invoking the actual SIGTERM handler and asserting `stopXray` fires synchronously (zero awaits in between), the async tail settles, and exit happens exactly once.



# v0.6.71 (2026-10-28)

Root-cause fixes for every finding of the full post-migration audit (3 upstream migrations v0.6.62→v0.6.70 + the production incidents behind v0.6.65–v0.6.70). Full audit report: `plans/reports/Audit-261028-post-migration-full-scan.md`. One class per family of shipped bug:

## Fixes
- **Headless boots now run the must-run-every-boot work** (audit F2/F3): `registerShutdownHandlers()` + `runBootCriticalTasks()` are split out of the layout-gated `runHeavyStartup` and fired from `instrumentation.register()` at server start (single-flight, idempotent). Until now an API/tunnel-only boot had **no SIGTERM/SIGINT handler at all** and never reaped temp probes, never resumed tunnels, and never auto-started xray/DS2API — the exact reason a rebooted box sat without a proxy until someone opened the dashboard or called the API by hand. The shutdown handler now also stops the managed DS2API, headroom proxy, browser pool, shared obscura server and Xvfb (previously leaked on every exit — 150–400MB of Chromium per crash).
- **Blue-green switch crash window closed** (F1): the OLD xray instance is registered in `xray.pid.draining` the moment the candidate spawns — not seconds later after readiness/health/promotion. A crash / `kill -9` / SIGTERM inside that 5–15s window used to orphan the old instance holding 10808/10809 with a cmdline no reaper matched, wedging the next start on a port conflict. Rollback un-registers it; `stopXrayService` now also terminates file-registered draining pids, not just the in-memory map.
- **Orphan reapers for the xray twins** (F4/F5): managed DS2API and headroom proxy get the full xray treatment — cmdline-verified pid adoption, `lastSpawnedPid` ownership, boot-time `reapOrphanedManaged*()` (a previous instance's leftover is killed instead of adopted forever with a stale binary/env), stop-on-shutdown. Headroom additionally auto-resumes at boot when `headroomEnabled` is set. Headroom's stop path previously killed a pid-alive-only pid (recycled-PID hazard, X7/N4).
- **Kill-safety in the reapers** (F7): `reapOrphanedManagedXray` (and the new ds2api/headroom reapers) only terminate a pid PROVEN to be the expected binary; an unprovable live pid (probe tool failed) is skipped with a loud log instead of risking an unrelated recycled process. MITM pid-file adoption now verifies `/proc/<pid>/cmdline` mentions mitm before reporting "running" (F8).
- **Bundler-hardening of the remaining hot spots** (F3 — the family that shipped v0.6.65/66/67): genspark TLS sidecar drops **all four** `createRequire(import.meta.url)("node:fs"/"node:https")` call-sites (three inline ones were only caught by post-build chunk inspection) for static builtin imports; obscura's `await import("node:path")` destructure → static imports; node:sqlite adapter and cursor's http2 gain `.default`-interop guards (silent sql.js degradation / deferred connect failure); pxpipe's `import(file://URL)` goes through the proven `new Function("u","return import(u)")` form; the Kimi version header reads `package.json` from cwd in published builds (was "0.0.0"). Removed the dead `oauth/utils/banner.js` that imported three undeclared packages (latent build-breaker).

## Tests
- New: `xray-switch-drain-window` (drain registration ordered BEFORE the pid-file overwrite; rollback un-registers; stop sweeps the draining file), `ds2api-orphan-reap`, `headroom-orphan-reap` (incl. refusing to stop a recycled pid), `boot-critical-startup` (single-flight across instrumentation+layout callers; xray/headroom auto-start gating; idempotent signal-handler registration). Extended `xray-orphan-reap` (unprovable-pid skip, recycled-pid cleanup).
- Suite unchanged: 5098+ passed / 49 baseline fails (+ the known under-load `xai-oauth-service` flake). Both build shapes verified at chunk level: zero `createRequire` chains in the genspark chunk, `new Function` import present for pxpipe, boot-critical wiring present in the instrumentation chunk.

# v0.6.70 (2026-10-27)

Follow-up to v0.6.69's orphan reaper: it was placed in `runHeavyStartup`, which only executes when a dashboard page renders the root layout at runtime — on a headless box (or any boot where nobody opens the dashboard) it never runs, so the wedge survived exactly the deployments that need it most. Verified end-to-end this time.

## Fixes
- **The orphan reaper now runs at server start** (`src/instrumentation.js` `register()`): Next runs instrumentation on boot regardless of page rendering, and the reap is pure fs + process-table work (no DB), so it fires immediately — killing a leftover managed xray, releasing the SOCKS/HTTP ports, and clearing `xray.pid` before anything tries to start. Also moved to the FIRST position in `runHeavyStartup` (was last, behind every hangable step); idempotent, so running in both places is a harmless re-check.
- Local e2e proof of the exact production scenario: a live process with an xray cmdline and its pid in `xray.pid`, app booted headless — log line `[InitApp] Reaped orphaned managed xray (pid …) from a previous instance`, process dead, pid file cleared, no page render or login involved.

## Tests
- Unchanged suite: 5098 passed / 49 baseline fails (+ the known under-load `xai-oauth-service` flake).



Hardening release from the same production incident: after an ungraceful app exit (crash, `kill`, or an `npm i -g` upgrade replacing the process — which happened twice on the box today), the detached xray survives holding the SOCKS/HTTP ports while the pid file keeps pointing at it. On the next boot `getVerifiedManagedPid()` sees a live, verifiably-xray pid and reports "already running", so **both auto-start and a manual start early-return with the proxy wedged** — nothing listens, and the only recovery is hand-deleting `xray.pid` and calling `/api/xray/start`.

## Fixes
- **Boot-time orphan reaper for the managed xray** (`src/lib/xray/process.js`, `initializeApp.js`): `reapOrphanedManagedXray()` runs once at app boot before any start attempt. A verified pid that this process did not spawn itself is by definition a leftover from a previous instance — it is terminated via `terminateXrayPid` (which waits for the ports to be released) and the pid file cleared, so auto-start binds cleanly. A pid this process did spawn (`lastSpawnedPid`, maintained through `startManagedXray` and blue-green `setManagedPid`) is spared; the X7 cmdline kill-safety check still guards against recycled pids.
- Verified against the live box sequence (orphans from 06:11 and 12:47 blocked the 14:10 boot; manual pid-file removal was needed).

## Tests
- New `xray-orphan-reap.test.js` (4 cases): orphan killed + pid file cleared, own-spawned pid spared with the file intact, no-op without a pid file, no-op on a dead pid. Full suite: 5098 passed / 49 baseline fails (+ the known under-load `xai-oauth-service` flake that passes 5/5 in isolation).



Third and final hotfix for the lazy runtime-dep loader. v0.6.67 worked in the standalone build but failed **in the CLI build** (the artifact npm installs actually run): its bundler loader treats a `file://` URL as a module specifier — `wreq-js unavailable (Cannot find module 'file:///…dist/wreq-js.js')` — even though the identical URL imports fine in plain node. Every webpack-transformed form of dynamic import has now failed in a different published build; the only reliable shape is an import the bundler cannot see at all.

## Fix
- **lazyRuntime v3: native dynamic import via `new Function`** (`open-sse/services/lazyRuntime.js`). All three import sites (app-install probe, runtime-dir entry, post-install entry) go through `new Function("u", "return import(u)")` — constructed at runtime, beyond the bundler's static reach, so V8 executes a real native `import()` in every build target. Server-side Node only (no CSP). The v0.6.67 manifest-based entry resolver is kept.

## Verification — both published build shapes, at runtime
- **Standalone build** (`.next/standalone/custom-server.js`): wreq-js present only in `<DATA_DIR>/runtime`, real `oc/deepseek-v4.1-flash-free` completion → `"PONG"`, `billing_source: "free"`.
- **CLI build** (`cli npm run build` → `cli/app/custom-server.js` serving `.next-cli-build`, the exact artifact that failed on the server): same setup → `"PONG"`, 2.7s round-trip.
- Both chunks verified to contain the untouched `return import(u)` constructor.
- Full suite on the code: 5096 passed / 49 baseline fails (plus the known-under-load `xai-oauth-service` flake that passes 5/5 in isolation).



Second hotfix for the lazy runtime-dep loader, plus a safety net so an app-side infrastructure failure can never mass-delete proxy configs again. Verified end to end at the **bundle** level this time — the exact gap that let both regressions ship.

## Fixes
- **lazyRuntime v2: no more createRequire anywhere** (`open-sse/services/lazyRuntime.js`). The v0.6.66 fix fetched `createRequire` via a dynamic `import("node:module")`, but in the published webpack bundle the CJS interop only exposes `.default` — the destructured binding was not a function ("wreq-js unavailable (j is not a function)"), reproducing the same all-probes-fail outage on the server minutes after it auto-updated. Step 2 (and the post-install import in step 3) now resolve the entry file manually from the package manifest (`exports["."]` import/default/require condition → `module` → `main`), which is interop-free and minifier-proof — there is no module-system API left to fold or mis-interop. Verified against both pinned deps' manifest shapes (wreq-js, playwright-core).
- **End-to-end bundle verification**: built the standalone bundle, put wreq-js only in `<DATA_DIR>/runtime` (absent from the app install, so step 1 must fail), and drove a real `oc/deepseek-v4.1-flash-free` chat completion through it — response `"PONG"`, `billing_source: "free"`, cost 0. Both prior failure modes are now structurally impossible.

## Hardening
- **Model filter: infra failures abort the run and never prune** (`manager.js`, `filterPrunePolicy.js`). When a probe fails app-side (wreq-js/playwright-core cannot load), the result now carries `infraError`, the prune policy refuses to delete the config (`infra_error`), the failure is not written to the filter cache, and the run aborts with `abortedReason` instead of burning a 20s probe per config to produce thousands of identical errors. On the production box, v0.6.66's interop bug had already deleted 34 configs one identical error at a time before the run was stopped manually — that class of self-destruction is closed.

## Tests
- `xray-filter-prune-policy.test.js`: infra-error prune-refusal case (the production shape: `[ProxyFetch] wreq-js unavailable (j is not a function)`).
- Full suite: 5096 passed / 49 failed — all 49 identical to the known-fails baseline.



Hotfix: the lazy runtime-dep loader was broken in every published webpack build since v0.6.62, and v0.6.65's OpenCode free-tier TLS client turned it into a visible outage (every xray model-filter probe against `oc/*` models failed with `[502] wreq-js unavailable (Cannot read properties of undefined (reading 'resolve'))` — diagnosed live on a production box where the filter went 0-passed over ~7,300 probes while the proxy itself was healthy).

## Fixes
- **lazyRuntime survives the webpack minifier** (`open-sse/services/lazyRuntime.js`): the published bundle constant-folded step 2's `const runtimeRequire = createRequire(...)` binding into `(void 0)` (verified verbatim in shipped chunk 5895: `(void 0).resolve(a)`), so loading a dep from `<DATA_DIR>/runtime` and the on-demand `npm install` fallback were both unreachable on end-user installs. Every `loadRuntimeDep` consumer was affected — `opencodeTlsClient`/`grokTlsClient` (wreq-js) and `browserPool`/`webLogin`/`obscura`/`gemini-web-ui` (playwright-core) — throwing instead of loading. Dev and CI never caught it because vitest runs the unbundled source. Fix: fetch `createRequire` via a runtime `import("node:module")` so there is no static binding to fold; verified the rebuilt chunk no longer contains the folded form.
- **capabilities**: dropped a pre-existing duplicate `gpt-6.1-sol` codex entry left behind by the v0.5.104 sync (identical values, harmless — cleanup only).

## Verified
- Full suite 5095 passed / 49 failed — unchanged vs the known-fails baseline.
- Production box (mitigated by hand before this release): model-filter probes went from all-fail to 3/3 passed (HTTP 200 + real exit IPs) once wreq-js could load; this release ships that ability for every install.



Upstream sync: migrates everything from decolua/9router v0.5.109 → **v0.5.111** (upstream range `f39d8f07..3a978a63`, 16 commits) into the fork, preserving all fork features. Root README.md intentionally not taken (fork policy). Registry: upstream's new Runcrate lands as **p151** (upstream p152; fork owns p131-p150).

## Features (upstream)
- **Ollama Local TTS (Phonon)**: `ollama-local` registers as a TTS provider serving the 15-tag Phonon family with 38 preset voices; normalizes the requested format to wav/pcm (the only two Ollama accepts), discovers other installed phonon tags on a 404, falls back to the `default` voice, and synthesizes without a stored connection (local server). `/v1/audio/speech` now honors `response_format` from the body, and the dashboard TTS card gains per-provider format options plus an in-browser WAV header wrapper so raw PCM previews.
- **Ollama Local embeddings**: `ollama-local` also registers as an embedding provider for `/v1/embeddings` — normalizes a saved host carrying `/v1` or `/v1/embeddings` suffixes, sends a bearer token only when an API key is configured, forwards `dimensions` when positive; catalog lists the 14 embedding model families with their dimensions.
- **Runcrate** (`rc`, p151): OpenAI-compatible upstream serving DeepSeek V4.1 Flash (×2), GLM 5.3 / 5.3 Flash, Qwen3.8 Flash and gpt-oss-120b; validated through `GET /api/v1/billing/balance` because the public `/v1/models` answers 200 for any key.
- **Kimi K3.1 Pro** on two lanes: CommandCode catalog entry (id verbatim `moonshotai/Kimi-K3.1-Pro` upstream — the router does not normalize casing) riding the existing NDJSON `/alpha/generate` lane, and OpenCode Go chat lane (vision + video input, always-on Kimi thinking, 1,048,576 context, 131,072 output, dedicated $2/$10 pricing).

## Fixes (upstream)
- **OpenCode free tier restored** (the 429 FreeUsageLimitError wave): three independent gates fixed together — (1) TLS ClientHello: free-lane requests now route through a wreq-js session sending Bun's BoringSSL cipher list via the new `services/opencodeTlsClient.js` (optional dep, fail-open to native fetch; note a configured proxy still bypasses the TLS client and the lane will 429 again); (2) session ids are minted from the current time (the old sha256-derived 36-bit time field fell outside the free-tier window ~9/10 of the time) and memoized per conversation; (3) the system prompt now carries the CLI `<env>` marker on all three request shapes (chat, Responses `instructions`, claude `system`), always paired with a declared tool list. BaseExecutor forwards a `directFetch` hook to `proxyAwareFetch` (the fork's proxyFetch already supported it).
- **Fingerprint tool collisions normalize in place**: a caller tool colliding with the OpenCode `read`/`shell` fingerprint (e.g. Windows-pwsh wording of the same tool) now keeps its name and adopts OpenCode's schema when its parameters can carry them, instead of being aliased to `<name>_client` and breaking the client's own tool dispatch (#4971, #5011).
- **Pi CLI card stops destroying hand-set model settings**: Apply no longer rebuilds `~/.pi/agent/models.json` from scratch — caps (`contextWindow`/`maxTokens`) are merged forward, corrupt values are sanitized instead of written back, `name === id` no longer overwrites a hand-edited label, and per-model cap selectors were added to the card.
- **Translator**: `image_url` parts inside `role:"tool"` messages convert to Claude image blocks instead of 400ing (#5125).
- **Headroom** compresses only text leaves and copies them back, preserving native Claude PDFs, tool-use ids/inputs, tool results, signed thinking, citations and cache controls (#4670); invalid proxy responses fail open.
- **DeepSeek**: `deepseek-v4.1-flash` sends `deepseek-flash` upstream (the id the API accepts) while the client-facing id, aliases and thinking suffixes keep working (#4940).
- **Claude**: Haiku 5.5 keeps adaptive thinking (downgrade to `enabled/10000` only below major version 5) (#5183).
- **Thinking**: `reasoning_effort: max` survives GPT-5.6 / GPT-6 served through OpenAI Compatible nodes instead of clamping to `xhigh` (#5186).
- **OpenCode Free**: `oc/deepseek-v4.1-flash-free` publishes a 330k context window so clients compact before the backend's limit (#5097).
- **Codex Image**: the hosted `image_generation` tool call is driven from `gpt-6-sol` (exposed as `cx/gpt-6-sol-image`), superseding the `gpt-5.6-{sol,terra,luna}-image` aliases; `*gpt-6*image*` now matches ahead of the generic gpt-6 family pattern so image variants keep `imageOutput`.

## Fork-side adaptations during migration
- Registry renumber: runcrate imported as p151 (upstream's p152) after the fork's p131-p150 block.
- `executors/opencode.js` merged by hand in one spot (import line): upstream's TLS session minting + `execute()` override coexist with the fork's catalog-driven responses routing, tool-name shortening (`recordRenamedToolNames` merge semantics kept — upstream's in-place normalization writes through a different path), live npm-registry CLI UA and `max_output_tokens` floor.
- `tts.js`: upstream's body `response_format` + ollama-local no-connection synth land alongside the fork's key-budget enforcement and strict-proxy pool handling (different hunks).
- capabilities/pricing: upstream's `kimi-k3.1-pro`, opencode 330k cap and `*gpt-6*image*` pattern coexist with the fork's codex `gpt-6.1-sol` entries.
- Golden URL/header snapshot regenerated for runcrate (p151) after the suite run.
- `wreq-js` was already a fork devDependency (v0.5.109 migration) — the new TLS client loads it through the existing `lazyRuntime` path; no dependency changes.



Xray operability release, prompted by a real incident: xray-core **v26.10.21** (installed via the dashboard's "latest") refuses plaintext-VLESS outbounds addressed to a public IP at config load (exit code 23), which killed a box's proxy and produced 30k failed-start blocks / a **318MB xray.log** in two days. The post-install auto-rollback (RT-5) did not fire because the binary swap itself restarts fine on the previously-active node — the failure only appears when a violating node is selected later.

## Features
- **One-click binary rollback (Xray page)**: a `Rollback to <version>` button appears whenever the last install retained a `.prev` directory (RT-5), restoring the exact pre-update binary with no download. Backed by `POST /api/xray/install/rollback` (`rollbackXrayOrchestrated` in manager.js — shares the install single-flight lock, quiesces blue-green retirees/temp probes like an install, restarts the proxy if it was running, reports `restartError` honestly). `GET /api/xray/status` now exposes `rollbackVersion`. The release picker now requests the max page (30) so the last known-good version stays selectable longer; anything older is one Rollback click away.
- **Actionable exit-23 error**: `xray exited early (code=23)` now carries the diagnosis when the log matches the plaintext-VLESS policy refusal ("pick another node, enable TLS, or roll the binary back").

## Fixes
- **xray.log rotation**: every spawn path (managed start, blue-green switch, per-config temp probes — the model-filter run is the hammer that writes an error block per probe) now rotates the log to `xray.log.old` at a 10MiB cap before appending; disk usage is bounded at log + .old.
- **Dashboard log viewer no longer slurps the file**: `getXrayLogTail` reads a 256KB tail window instead of `readFileSync` of the whole (previously unbounded) log per poll.

## Ops
- Incident box remediated by hand while the fixes were being written: binary restored from `.prev` to v26.3.27 (`xray run -test` → Configuration OK), proxy back up (SOCKS 127.0.0.1:10808/10809), 318MB log truncated with a 145KB tail kept as `xray.log.old`.

## Tests
- New `xray-log-rotation.test.js` (rotation at/under cap, second rotation replaces `.old`, oversized-log tail window) and `xray-api-install-rollback.test.js` (route contract: 200/400/409/500 mapping, restart-failure still 200); `xray-rollback-version.test.js` extended for `getPrevXrayVersion` (with marker / without / consumed after rollback). Full xray suite: 206 passed.

# v0.6.63 (2026-10-25)

Patch release on top of the v0.5.109 upstream sync (v0.6.62).

## Fixes
- **OpenCode free tier: the dashboard Test button no longer probes the network** (port of upstream PR #5193, fixes decolua/9router#5149; related to the FreeUsageLimitError reports #5128/#5138/#5107/#5080). The probe sent the v1 `opencode/1.18.31` fingerprint that OpenCode has rejected — and IP-flagged — with 403 FreeTierError / 429 FreeUsageLimitError since 2026-10-14, making the Test button the only place in the app still emitting the flagged fingerprint (real traffic has used the v2 shape since v0.6.61). The free lane authenticates with `Bearer public` (nothing to validate), so Test now returns green without a call; `opencode-go` keeps its live `/usage` probe. Known trade-off (same as upstream): the button can no longer report the free lane being down — real requests still surface upstream errors normally. Test ported with fork adaptations (go-lane `/usage` assertion, `isStrictProxyFailure` mock).

## Docs
- GitBook: the v0.6.62 "Combo Routing Strategies" section (Smart Router / session policies) translated into **vi / zh-CN / es / ja**, matching each language's terminology and layout (section lands before the Example Combos heading in all five languages).

## Tests
- New `opencode-test-no-probe.test.js` (free lane: zero fetch calls; go lane: exactly one probe). Golden URL/header snapshot re-stamped at 0.6.63; no other expectations changed.

# v0.6.62 (2026-10-23)

Upstream sync: migrates everything from decolua/9router v0.5.104 → v0.5.109 (upstream range `87a74e1b..f39d8f07`, 39 commits starting at the requested 38a0c449) into the fork, preserving all fork features. Root README.md / cli README.md intentionally not taken. Registry renumbering: upstream's seven new providers land as **p144-p150** (upstream p139/p140/p143/p144/p146/p147/p151; fork owns p131-p143). Upstream's new browser-driven `gemini-web` is imported as **`gemini-web-ui`** (alias `gweb2`) because the fork's own RPC gemini-web (p131) keeps the `gemini-web` id and the `gweb` alias — saved fork connections are untouched.

## New providers (upstream)
- **SenseNova** (`sensenova`): SenseChat 6.8 series, vision/reasoning, api key auth.
- **Web-cookie providers** (38a0c449): `deepseek-web` (localStorage token + proof-of-work), `gemini-web-ui` (browser-driven Gemini image gen), `muse-web` (muse.ai Hatch image/video), `chatgpt-web` (parked LLM role + Imagine image/video), `uc-web`, `veoaifree-web`; grok-web gains Imagine image/video, native tool calling and a TLS-impersonating wreq-js client.
- Shared web infrastructure: **browserPool** (warm Chromium per isolation key, Obscura → cloakbrowser → Chromium engine preference), **lazyRuntime** (playwright-core + wreq-js download into `<DATA_DIR>/runtime` on first use), **webLogin/webLoginConfig/webIdentity** (capture a real browser session as a cookie credential via the new WebLoginButton + `/api/providers/web-login`), `webTools`/`tagBlocks`/`webCookieAuth` shared prompt/cookie contracts, browserExecutableCheck (system Chrome discovery avoids the ~360 MB chromium download).

## Features (upstream)
- **Smart Router (System One) combos**: a System One decision model picks the optimal member per prompt; session policies (Smart Switch ≥80% confidence / Strict Lock / Per-Turn / custom threshold 50-95%) keep upstream prompt caches warm; fail-open on router error/timeout (8s); lock cleared + fallback on 429. Includes `systemoneRouter`, `SmartPolicyModal`, ollama System One decision models (clef / clef-flash) and dashboard combo editor support.
- **Combo failover hardening**: empty-content failover service peeks 2xx SSE streams for real content before committing (EMPTY_PEEK_DEADLINE_MS, 45s); credit-exhaustion errors rotate to the next model; request-scoped 4xx advances without cooling the account down and returns the rejecting member's own response when everyone refuses.
- Combo search box; model-picker regex state reset between matches.
- **Codex OAuth STT** (`cx/transcribe`): persisted refresh before sending expired-account audio, invalid-token rejection, ChatGPT-Account-Id passthrough; non-STT OAuth media pages keep their connection card.
- Gemini image-to-image reference inputs + MITM dir hardening; antigravity tiered models from client reasoning effort + hub/2.24.0 UA + Gemini 4 Argon medium/low tiers.
- Stream hardening: missing tool-call ids filled, renamed tool names restored (#4992/#4986); transports can declare their thinking shape (nested `reasoning:{effort,summary}` on OpenCode Go /responses; muse strict Responses).
- opencode free lane: `glm-5.3-flash-free` sends reasoning_effort (zai `thinking` object 400s on the lane's own inference service); deepseek-v4.1-flash honors low|high|max; mimo-v2.6-flash-free full reasoning (none…max).
- Qoder: queued models stop failing (queue system), Sonus/Cantus routing, full capability table; Kiro normalizes Anthropic model ids onto upstream aliases; Copilot fallback model catalog refreshed; Grok 4.7 500k context; gpt-6.1-sol context; GLM-5.2 effort fix; `max_tokens` → `max_completion_tokens`; ollama cloud `/api/balance` quota; headroom native CommandCode + Gemini/Responses tool-output compression; rtk user-authored custom system prompt; codebuddy-intl block backoff; commandcode quota display; codex-image skips ChatGPT Free accounts; db strips NUL bytes from bound strings; dashboard API-key copy corrected (+ 6 i18n files).
- Security/deps: undici 7.30.1, Monaco pinned loader (0.57), dompurify/ip-address overrides, Docker Node 22.23.4 + ffmpeg, headroom bound to loopback, `.nvmrc`.

## Fork-side adaptations during migration
- **gemini-web dual**: fork's RPC gemini-web (llm+image+video+music) untouched; upstream's browser variant re-id'd `gemini-web-ui` end-to-end (registry p146, executor class `GeminiWebUiExecutor`, image adapter, webLogin/webIdentity validators, WebLoginButton set, providerIcon).
- **errorConfig schema**: upstream's new codebuddy-intl rules converted to the fork's `providers: []` allowlist form (fail-closed semantics preserved).
- **C4 + requestScoped composition**: the fork's NO_FALLBACK_STATUSES branch now also reports `requestScoped: true` — no account cooldown (fork C4) while combo rotation may still advance (upstream v0.5.109 contract); pinned by the merged account-fallback-4xx tests.
- **"auto" reasoning effort**: upstream moved the adaptive-auto drop from translator to OpenCodeExecutor; the fork follows that architecture and adds the mirrored guard to **opencode-zen.js** (the keyed zen lane converts `reasoning_effort` → nested `reasoning` for the Console, which 400s on `unknown variant auto` — the original 0cda66af bug). thinkingUnified restored byte-identical to upstream; fork tests re-anchored + zen drop covered by new executor tests.
- **Headroom for high efforts kept** (ad2b32d5): `ensureResponsesReasoningHeadroom` still raises small `max_output_tokens` caps for high/xhigh/max efforts; upstream's passthrough test expectation adjusted with a note.
- combo.js keeps the fork's alias-resolving provider scope (RT46-A6); proxyFetch keeps the refcounted dispatcher cache and folds in upstream's `directFetch` hook (wreq/HTTP-1 adapters); stt.js keeps `enforceKeyBudget`/`isTrustedInternalRequest` (fork key budgets) alongside upstream's `clearAccountError`; testUtils keeps the fork gemini-web session test path next to upstream's webIdentity probes.
- package.json: fork keeps express/http-proxy-middleware removal from upstream only after verifying zero source usage (cli/app is a Next standalone build artifact, regenerated per build); keeps next 16.3.4 pin + eslint-config-next 16.1.6 (webpack build); adds undici 7.30.1, ajv/ws optionalDeps, playwright-core/wreq-js devDeps (+ lazyRuntime comment), dompurify/ip-address overrides.
- GitBook: upstream's "Combo Routing Strategies" section ported into the fork's combos.md (en); fork's LanguageSwitcher already imports useEffect — the upstream GitBook deploy failure (their run 39924390979) does not affect this fork.
- tests: `verify-no-regression.mjs` now normalizes Windows backslash paths (the gate was unusable on Windows before).

## Tests
- Full suite vs a clean **v0.6.61 baseline worktree** under identical load: **zero migration-caused regressions** (49 fails now = 42 pre-existing on the baseline + 7 broken on pristine upstream v0.5.109 itself, verified on a clean upstream/master checkout — codebuddy-block-backoff ×5, combo-credit-fallback, headroom-responses-format; their CI never runs the full suite). The migration also **fixed 34** previously-failing tests (golden header stamps, security-audit source inspections, codex image prefetch, cursor catalog, kiro terminal, windsurf registry sync…).
- Fork regressions caught and fixed during migration: gemini-web-ui default-export name, codex-stt auth mock missing fork exports, thinkingUnified auto-guard placement, muse-spark headroom expectation.
- Baselines regenerated: **105 providers** (7 added; veoaifree-web is transport-less by design), alias modelKeys +7, oauth-urls unchanged; golden snapshot re-stamped at 0.6.62.
- `npm run build` green; GitNexus detect_changes reviewed before commit.

# v0.6.61 (2026-10-15)

Upstream sync: migrates everything from decolua/9router v0.5.99 → v0.5.104 (upstream range `3ef4d8e3..87a74e1b`, 41 commits) into the fork, preserving all fork features. Root README.md / cli README.md intentionally not taken; upstream's reverted per-key token-quota feature (2aa9307f + revert 6ed88685) never shipped and is not migrated. Registry renumbering: upstream's new nous provider lands as **p143** (upstream p138; fork owns p131-142).

## New providers (upstream)
- **Nous Research** (`nous` / `ns`): OAuth device-code flow (free portal account) or API key, free-tier chat models (`meituan/longcat-*`, `stepfun/step-*`, `upstage/solar-mini4:free`, `poolside/laguna-*`, `stealth/missingno`), nested `reasoning:{enabled,effort}` thinking format, API-key attribution tags, live catalog + validate/test probes, token-refresh integration.

## Features (upstream)
- **OpenCode Free v2 migration**: free tier moved `/zen/v1` → `/inference/v1`; UA switched to the v2 CLI shape `opencode/<channel>/<version>/<client>` (v1 form gets 403 FreeTierError since 2026-10-14); session ids encode the inverted-timestamp counter correctly (translated session ids pin counter=1); `x-opencode-request` dropped in favor of `x-opencode-session-id`/`x-session-affinity`/`x-session-id`; free-tier fingerprint is now OpenCode's exact `read` + `shell` definitions with caller collisions aliased (`read_client` etc.) and history retargeted; `-free` models on the keyed zen lane use the attested `Bearer public` identity; reasoning_content placeholder injected for Zen multi-turn chats.
- **Gemini 4 Argon** across gemini/vertex/antigravity: no "minimal" thinking tier (clamped to LOW), cannot disable thinking, sampling params dropped and `functionResponse`-last merge for Gemini 4; vertex honors API-key project/location, Argon pinned to global multi-region.
- **Cursor IDE quota in the dashboard**: DashboardService spend + request buckets (usage service + QuotaTable rows); "Auto (Server Picks)" resolves to the account's default agent model; long AgentService sessions recovered from empty turns; strictProxy held on the h2 path (`proxyPoolId`/`strictProxy` threaded through chatCore → proxyFetch).
- **Anchored auto-ping schedule**: per-connection fixed local-time slots alongside the reactive reset ping (`quotaPingSchedule` + `AutoPingScheduleModal`); unified mode selection, scheduler starts on its own when only a schedule exists; Codex ping model moved to gpt-5.6-terra (gpt-5.5 retired).
- **Model picker search**: regex/negation search, batch (multi-)select, provider filtering; no-auth free providers exposed in `/v1/models`; custom-model shadows deduped and provider-id capability lookup fixed; custom models pruned on node deletion.
- **Hermes audio transcription** via 9router (hermes-settings STT wiring + tool card).
- **Usage stats**: `input_tokens`/`output_tokens` fallback for legacy rows; stable key masking; Qoder add-on (free-credit promo) quota surfaced with "never expires" sentinel handling.
- **Combo fallback** on HTTP 200 with zero usable content; dashboard proxy dropdown/tooltip clipping fixed via body portal.
- Claude models advertise PDF input; forced-SSE→JSON returns proper Claude messages for Claude-format clients; headroom compression warnings no longer fire when tools dominate the body.

## Fixes (upstream)
- GitHub Copilot embeddings routed to `api.githubcopilot.com` (ada-002 replaces retired 3-large).
- opencode-go: `claude-haiku-5-5` served only by `/zen/go/v1/messages` (declared targetFormat routes it), `response_format` dropped for deepseek models; commandcode haiku-5-5 pinned to catalog limits.
- Antigravity IDE version 2.22.0; Cursor KV ack metadata round-trip locked by tests; zed-native-auth test DATA_DIR isolation.

## Fork-side adaptations during migration
- **opencodeCatalog UA**: the fork's live npm-resolved CLI version now emits the v2 shape `opencode/latest/<version>/cli` (fallback `opencode/latest/2.0.26/cli`); registry/catalog-driven responses routing, Console tool-name shortening (64-char cap) and max_output_tokens floor/reasoning headroom all kept, with the shorten map merging into the new fingerprint alias map.
- **usageRepo**: upstream's trim/masking changes folded into the fork's S7 identity layer (`resolveApiKeyMeta` + hash map) — raw keys are trimmed before hashing/masking; the fork's fingerprint-based `apiKeyKey` grouping kept.
- Nous test mocks gained the fork's `isStrictProxyFailure` export; combo detail page keeps the S7 "never prefill masked keys" behavior while taking upstream's active-connection filter.
- zed-native-auth cleanup made Windows-tolerant (EPERM retry on temp-dir removal).

## Tests
- Full suite compared against a v0.6.60 baseline worktree under identical load: **zero deterministic newly-failing tests** (83 vs 81 baseline fails; the delta is load-order flakes — stream-fuzz/xray-subscription-repo/usage-dispatch flip between runs on both trees; each passes 10/10 standalone). Migration-introduced failures fixed: catalog URL expectations (inference/v1), fingerprint alias semantics in the tool-name-limit suite, nous route mock export, zed EPERM cleanup.
- Baselines regenerated and byte-stable: **99 providers** (nous added), 128 alias tokens; oauth-urls baseline unchanged.
- `npm run build` green; GitNexus detect_changes reviewed (critical blast radius confined to the migrated upstream scope).

# v0.6.60 (2026-10-10)

Upstream sync: migrates everything from decolua/9router v0.5.95 → v0.5.99 (upstream range `a99cf572..ce4460ef`, 28 commits) into the fork, preserving all fork features (xray/V2Ray integration, alerts, circuit breakers, key budgets + S7 hashed keys, gemini-web/ds2api/genspark/orcarouter/totu-ai providers, GitHub-Releases distribution). Root README.md / cli README.md intentionally not taken. Registry renumbering: upstream's four new providers land as p139-p142 (fork owns p131-135, p136-138 = tinyfish/v1m/muse).

## New providers (upstream)
- **AWS Bedrock** (`bedrock` / `br`, plus `bedrock-xai` / `brx` for Grok over Bedrock): full executor with SigV4 signing, AWS event-stream decoding, credential resolution from static keys, `~/.aws/config` profiles and AWS SSO (`@aws-sdk/credential-providers`, optional + lazily imported), Add/Edit connection forms with profile and session-token semantics, validate/test probes, and suggested-models support.
- **MiniMax Code (mcode)** credits lane (`minimax-code` CN + `minimax-code-global`): Anthropic-messages executor, signed account/plan usage API, OAuth device flow, and live catalog from the mcode env endpoint.

## Features (upstream)
- **Per-API-key access control**: a key can be restricted to an allow-list of combos and models (Endpoint page → key row). Gates run in every /v1 handler (chat, embeddings, stt, tts, image, video, systemone, search, fetch, /v1/models) before credential lookup; restricted keys see only their allowed models in /v1/models; capacity-adapter models are filtered per key. DB: additive `accessRestricted`/`accessAllow` columns (SCHEMA_VERSION 6→7), export/import round-trips, migration backup on boot. Fork adaptation: the key lookup rides the S7 hash-first path (`getApiKeyRow`), never a plaintext `WHERE key = ?`.
- **Netlify relay proxy pool** alongside vercel/cloudflare/deno relays, with one-click deploy route + dashboard modal.
- **Hermes per-profile configuration** across API, Dashboard and CLI: profile list with per-profile endpoint status dots, apply-to-all (known-endpoint guarded), YAML/env helpers split into `hermesProfiles` + `hermesYaml` modules, new `/api/cli-tools/hermes-profiles` route.
- **CLI `connect` rework**: model choices now come from the server operator's own cli-tools config; new `show` command (per-tool config/models), `--save`, Pi + Oh My Pi tool support; TUI combos store real model IDs (`comboModelId` util).
- **ElevenLabs Scribe STT**: elevenlabs as a speech-to-text provider (sttCore path, dashboard STT example).
- **Antigravity**: Claude Sonnet 5.5 + Opus 5.5 (with thinkingCanDisable/forced-tool-choice constraints), refreshed model catalog, quota lookup via `getAntigravityModelQuota` (alias-aware) with strike-block interplay preserved; MITM defaults moved to Gemini 3.8.
- **systemone**: Cloudflare AI clef-flash endpoint.

## Fixes (upstream)
- GLM-5.3 line cannot disable thinking (#4656) and GLM-5.2/5.3 context is 1M (#4544).
- Muse: Responses-only models route to their declared transport (URL now matches the translated body) + nested `reasoning.effort` on the Responses wire; a non-streaming client behind a Responses upstream takes the forced-SSE→JSON path.
- Gemini: `$ref` keys renamed in functionResponse payloads (#4532-adjacent), duplicate `tool_call_ids` uniquified, `properties`-named tool params no longer misread as schema nodes (#4620).
- Codex: exact image token usage tracked (persisted per request), explicit tool `strict` flags preserved.
- Cursor: empty AgentService turns rejected without a successful stop; reasoning effort forwarded to AgentService Run.
- Kimi: Responses clients route to the Kimi Code `/responses` endpoint.
- Ollama: `prompt_eval_cached_count` reported as `cached_tokens`.
- codebuddy-cn catalog synced to the 2026-09-30 server config (maxOutput raises, kimi-k2.8-preview, v4.1-flash efforts).
- Dashboard: combo picker shows compatible node models without a connection (#4659), mobile layouts fixed for endpoint/provider-models/cli-tools pages, 9Remote sidebar item opens the website directly.

## Fork-side adaptations during migration
- `getKeyAccessContext`/`getApiKeyByKey` built on the S7 hash-first lookup; upstream's plaintext lookup never shipped.
- HermesToolCard: upstream's auto-select of `apiKeys[0].key` dropped (masked display value in this fork); `getKeyToUse()` keeps fork semantics.
- CLI `connect`: reusing an existing key only when its listed value is not masked (S7) — otherwise a fresh key is created; raw keys still only ever appear in the creation response.
- `thinkingUnified`: the fork's "omit effort auto" rule (v0.6.59) extended to the new `openai-responses` case.
- `ping.js` (dashboard model test) untouched — the fork already bypasses API keys via the CLI token, which is unrestricted by design.
- Schema version follows the fork line: 6 → 7 (upstream bumped 1 → 2); the keyAccess migration test asserts `schema-1-to-7` backups.

## Tests
- Full suite compared against a v0.6.59 baseline worktree: **zero newly-failing test files** (one previously-failing suite, xai-oauth-service, now passes). 132/132 new-feature tests green (bedrock ×5 suites, minimax-code ×2, key-access ×3, netlify-relay, elevenlabs-stt, hermes ×2, cli connect/show, kimi/muse/glm/cursor/gemini fix suites).
- Fork tests updated for the new repo layer: budget UPDATE param layout (access columns), chat-suite mocks gained `FORMATS`/`SEARXNG_URL`/`getApiKeyByKey` (new keyAccess import chain), combo-caps expectation to the corrected 1M GLM-5.3 window.
- Baselines regenerated and byte-stable: 98 providers, 128 alias tokens.
- `npm run build` (Next 16 webpack) passes end-to-end.

# v0.6.59 (2026-10-04)

Fixes ZCode failing against opencode free models (muse-spark backends) with five sequential issues that oh-my-pi never hit: a `reasoning.effort` of `"auto"` (ZCode's default reasoning level), a `max_output_tokens` of `1` (hardcoded in ZCode's Test-model connectivity probe), MCP tool names over 64 chars (agent turns with 78 tools), and reasoning-heavy turns exhausting a 32000 output cap and ending as empty responses that need a manual Continue. All were forwarded verbatim by the pipeline; all are now normalized to what the opencode Console actually accepts. Verified against the live backend: the probe body maps to `max_output_tokens: 16` + a valid (or absent) effort, streams complete with `finish_reason: "stop"`, and concrete client values (e.g. ZCode turns sending 32000 or no cap at all) are untouched.

## Fixed
- **Thinking: `reasoning.effort` "auto" omitted instead of forwarded on OpenAI-family formats** (`openai`, `step`, `commandcode`). The opencode Console rejects `"auto"` with `unknown variant 'auto', expected one of none, minimal, low, medium, high, xhigh, max`. Every other thinking format already normalized auto (gemini/kimi/deepseek/zai map it, tokenrouter omits it, claude-adaptive clamps it) — the openai branch was the last one leaking a non-wire value past `normalizeOpenAILevel` (which only clamps max/ultra). The field is now dropped so the server default (auto) applies, mirroring the tokenrouter branch. Covers all three client shapes: `reasoning_effort: "auto"`, the native Responses `reasoning: { effort: "auto" }` object, and the `model(auto)` suffix override; concrete levels still forward unchanged.
- **All three opencode executors (`oc`/`ocz`/`opencode-go`): `max_output_tokens` floored at 16 on the `/responses` path** (Console minimum: `The number must be '>= 16'`). ZCode's connectivity probe hardcodes `maxOutputTokens: 1`, which surfaced as a second 400 once the effort error was fixed (upstream validates params sequentially). The floor applies after the `max_tokens`/`max_completion_tokens` → `max_output_tokens` mapping in every executor that serves muse-spark backends: `OpenCodeExecutor` (alias `oc` — the one ZCode's config actually targets), `opencode-zen` (`ocz`), and `opencode-go`; the shared constant lives next to the other Responses wire constraints in `responsesApi.js`. The initial build of this release floored only zen/go — live logs on it showed `THINK:minimal` passing while the same Console 400 kept firing, because alias `oc` routes through `executors/opencode.js`; this rebuild includes all three. Deliberately responses-only: the chat endpoints accept tiny caps (probed live: `max_tokens: 1` → 200 with a `length` finish), and 16 is exactly the validator minimum — streams complete at 16 across repeated probes.
- **Tool names over the Console 64-char cap shortened deterministically and restored on the way back.** ZCode agent turns carry 78 tools and MCP names (`mcp__server__tool`) reach 71 chars — the Console 400s with ``"`name` must be at most 64 characters, got 71"``. Every truncation site sliced at 128, so nothing clamped below the wire limit. Names now shorten deterministically (55-char prefix + FNV-1a hash of the full name = exactly 64) in all three opencode executors, applied to both `tools[]` and replayed `function_call` history so multi-turn context stays consistent. The wire→original map rides the existing request-local WeakMap that chatCore already threads into every response handler (`recordRenamedToolNames` now merges instead of overwriting, so length renames and fingerprint case-variant renames coexist), and the streaming converter `openaiResponsesToOpenAIResponse` restores the caller's original name on tool_call chunks (non-streaming and SSE-to-JSON paths already restored) — client-side tool dispatch sees the names it declared. Explicit `tool_choice` entries are retargeted at the shortened wire name instead of dropped. Scoped to the responses branches; the chat endpoints accepted long names in live probes.

- **High-effort reasoning turns get output-cap headroom (fixes muse-spark turns ending as empty responses that require a manual Continue).** Reasoning tokens draw from the same `max_output_tokens` cap on the Console backend; agent clients binding the official-client default (32000) with effort high can burn the whole cap on reasoning alone, and the backend then returns a response containing only reasoning — `content: ""` with `finish_reason: "in_progress"` — which the client reads as a completed turn (probed live: cap 8000/4000 + effort high → empty in-progress completions 3/3; 32000/131072/absent caps → full answers; mimo unaffected — no reasoning on the chat endpoint). All three opencode executors now raise sub-65536 caps to 65536 when the normalized effort is high-tier (`high`/`xhigh`/`max`). A cap is a ceiling, not consumption, and the model accepts up to 131072; absent caps stay absent (Console default proved generous) and low/minimal efforts keep client caps untouched, so ZCode's cheap connectivity probe is unaffected.

- **Managed-pool rotatable errors (429 on the egress IP) are replayed once after egress rotation, instead of surfacing raw to the client.** The old flow rotated the outbound fire-and-forget and returned the upstream body verbatim (noauth short-circuits account fallback), leaving recovery to the client — ZCode retries 429s natively, but omp's retry classifier parses `FreeUsageLimitError` as a plain rate limit (its allowlist covers quota/capacity codes) and never replays, stalling muse turns until a human typed Continue; mimo 429s ride a body shape omp does retry, which made the gap look model-specific. The loop now settle-waits the rotation it triggers (bounded 6s, cooldown-guarded) and replays the same request once on the fresh egress — mirroring the connection-failure retry path, bounded by `MAX_MANAGED_ROTATABLE_RETRIES=1`; a persistent 429 surfaces after exactly one replay.

## Tests
- 5 thinking-normalization cases: auto omitted for the string/object/suffix shapes, concrete levels still forwarded (`tests/translator/thinking-unified.test.js`).
- 18 executor floor cases covering all three opencode executors: sub-16 values floored via all three token fields, normal values and absent caps untouched, chat path explicitly not floored (`tests/unit/opencode-responses-min-output.test.js`).
- 21 tool-name cases: deterministic shortening (length/collision/determinism), per-executor shortening + map recording + history consistency + wire-body hygiene + tool_choice retarget (zen/go; oc forces auto by registry quirk), fingerprint+length map merge, and streaming name restoration (`tests/unit/opencode-responses-tool-name-limit.test.js`).
- 25 reasoning-headroom cases: 32000→65536 at high-tier efforts across both reasoning shapes and all three executors, floor-16 composition, low/minimal/absent/above-threshold caps untouched (`tests/unit/opencode-responses-reasoning-headroom.test.js`).
- 2 rotatable-replay cases against the real chat loop: a 429 FreeUsageLimitError heals via rotation + one replay (two executor calls, 200 out, one switchConfig), and a persistent 429 stays bounded at exactly one replay before surfacing (`tests/unit/chat-managed-rotatable-replay.test.js`).

# v0.6.58 (2026-10-03)

Upstream sync: migrates everything from decolua/9router v0.5.92 → v0.5.95 (upstream range `57c04f00..a99cf572`, 40 commits) into the fork, preserving all fork features (xray/V2Ray integration, alerts, circuit breakers, key budgets, gemini-web/ds2api/genspark/orcarouter/totu-ai providers, GitHub-Releases distribution). Root README.md intentionally not taken.

## New providers & models (upstream)
- **Meta Muse** provider with OAuth login (device flow + LLM key minting), model catalog, official pricing, and header hook (`x-api-version` on subscription keys).
- **v1m System One** provider.
- **TinyFish** web search + fetch provider (one API-key connection, normalized results).
- **GLM Coding dual-auth**: Z.ai OAuth login (ZCode CLI poll flow) alongside pasted API keys.
- **Codex**: GPT-6.1 Sol; `[1m]` extended-context variants for GPT-6/GPT-5.6 (872k window); `gpt-daybreak-blue-latest`/`gpt-reserve`; ghost models removed (gpt-5.4/5.4-mini/5.3-codex-spark); bare `gpt-5.x`/`gpt-6.x`/`gpt-daybreak-*`/`gpt-reserve*` slugs route to codex when no OpenAI API key exists.
- **Claude Sonnet 5.5** (+ thinkingOffType `between_tools`, forced-tool-choice downgrade) and **Kiro claude-opus-5.5** family (1M ctx, 2x credits).
- Agnes 2.5/3.0 model seeds; `deepseek-v4-1-flash` vision alias; real GPT-6/GPT-5.4+ context windows (1.05M API floor, gateway truncations preserved); combo entries now publish true min window/output; `v1/models` combo limits resolve nested combos with cycle guard.
- Fork fix for an upstream v0.5.95 bug: `gpt-6.1-sol` was missing from the codex capability table, so the new 1.05M `*gpt-6*` pattern overrode the intended 272k Codex-OAuth window (fails upstream's own test) — added the exact entry.

## CLI
- New `9router connect <server-url>` command: point local CLI tools at a remote 9router (interactive or `--tools claude,codex,...`, `--reset` to undo, `--model/--opus/--sonnet/--haiku/--fable`, `--api-key`, `--key-name`, `--print-env`). Logs in with the dashboard password, reuses/creates a `cli-<hostname>` API key, backs up each tool config once. `npx` exec skips the runtime warm-up postinstall. `confbox` added as a CLI dependency.
- CLI tools settings routes now resolve the first active dashboard API key instead of the `sk_9router` placeholder.

## Proxy & transport (merged onto the fork's strict-proxy/dispatcher architecture)
- Self-signed corporate/antivirus MITM certs: automatic insecure-TLS retry (`STRICT_SSL=true|1` opts out), integrated into the fork's refcounted dispatcher cache (separate `::insecure` variants, SOCKS dispatcher now accepts TLS options); locked request bodies are never replayed.
- Strict-proxy holds when a proxy was intended but none resolved (upstream #4333): the fork already failed closed for connection-scoped shapes (with alerts + `proxyInfra`); the upstream `proxyIntended` gate (covers bare `proxyPoolId` shapes, e.g. strictPoolFailure) is adopted and wired to the same alert/flag contract. The fork's explicit per-host noProxy direct exclusion remains honored under strictProxy.
- Codex refresh-token reuse fix: `refreshLeadMs` 5d → 10min, latest-DB-token adoption before refresh, and unrecoverable-refresh detection — stops OpenAI session revocation (account logout) on auto-ping.
- Grok CLI identity bumped to 1.0.44 (fixes HTTP 426); Codex CLI identity 0.155.0 → 0.159.0 shared between inference and model discovery.

## Translator / chat pipeline
- Claude: intentional assistant prefill preserved from non-`messages[]` source formats; trailing user turn restored when cleanup empties it; a tool loop's final tool results cached with the 4th breakpoint; Sonnet 5.x resolves to adaptive thinking (no forged placeholders); unsigned thinking placeholders for DeepSeek over opencode-go `/messages`; `container_upload`-only user turns kept.
- Thinking: `xhigh` added to claude-adaptive levels (4.6 models clamp it to high, on Anthropic and Kiro).
- Tool dedupe: same-name tools deduped for DeepSeek models (upstream rejects duplicates with 400); MCP-equivalent dedup stays Claude-only.
- Gemini tool schemas: non-standard schema keywords (`errorMessage`, …) stripped.
- Responses: `response.completed` waits for real usage, bounded by a 3s watchdog; `[DONE]` also flushes a pending completion — merged alongside the fork's C7/C9 sentinel finalization.
- Per-provider custom header overrides from the registry (settings → `providerOverrides` → dispatch, blocked header names filtered at the API; new CustomConfigCard + overrides route).
- Codex: per-connection `enabledModels` respected during account selection for `[1m]`-style slugs; "model is not supported" locks that account (provider-scoped rule, fork's `providers[]` convention); hosted web search preserved on GPT-6 Sol/Luna (never Responses-Lite).

## Dashboard & usage
- Quota page `?provider=` URL param syncs with the provider filter (bookmarkable deep links).
- Usage stats exclude hidden providers; hidden noAuth providers no longer listed.
- CodeBuddy: 6004 rate-limit error parsed with `resetsAtMs` extraction; `recurring` forwarded for codebuddy-intl quota packs; codebuddy-intl added to OAuth test config.
- Sidebar: NEW badges dropped (already done in the fork), 9Remote marked HOT; zed added to live-catalog providers in the model picker; OAuth modal fatal-error surface + ZCode poll-token support.

## Fork-specific merge notes
- Registry: upstream's tinyfish/v1m/muse numbered p136-138 (fork keeps p131-135).
- Baselines regenerated from the merged registry (alias + providers byte-for-byte verify ✅).
- Stale test `provider-priority-insert-cost.test.js` removed (writes to the real user DB; removed upstream in 57c04f00).
- Updated fork tests to upstream's intended behavior: codex `refreshLeadMs` (10min), muse-spark contributor pricing, Kiro `max` effort passthrough on 4.6.
- Test parity vs pre-migration baseline: zero new failures (3898 pass; the 36 failing files are pre-existing environmental failures, identical on v0.6.57). Production build ✅.

# v0.6.57 (2026-10-01)

Fix release: the managed xray pool no longer stays pinned to a node that drops live streams mid-flight (`TypeError: terminated`). Three mid-stream connection drops in a rolling 5-min window now rotate the outbound to a healthy node — previously these drops were invisible to every rotation signal, so every in-flight chat completion through a flaky node died while the pool kept the same SOCKS port for 30+ minutes (live logs) with zero rotations.

## Fix — mid-stream aborts now feed the flaky-node rotation
- Mid-stream aborts (undici `TypeError: terminated`) happen after `handleChatCore` already resolved success — the 200 + headers went out — so the chat loop's failure handling (managed-conn retry, flaky-node counter, rotation gates) never re-ran for them; the error surfaced only as a `✗ ERROR` log line in the stream controller.
- New optional `onStreamError` callback on `handleChatCore` (same pattern as `onRequestSuccess`) wires the stream controller's error back into the chat loop. Connection-level mid-stream failures on the `v2go-xray-managed` pool now count into the existing rolling 5-min flaky-node counter; the third strike triggers a blue-green rotation to a healthy node, guarded by the existing 8s cooldown + in-flight single-flight.
- A completion whose stream already died cannot be revived — the point of the fix is that the *next* requests land on a healthy node within seconds instead of never.

## Fix — connection failures no longer masked on non-stream paths
- SSE→JSON aggregation (`[ChatCore] Chat Completions SSE→JSON failed`), the Responses endpoint stream-to-JSON conversion, and the true non-streaming SSE body read replaced the underlying cause with generic messages ("Failed to convert streaming response to JSON"), which `isConnectionFailure()` could never classify — so those failures bypassed both the managed-pool retry and the flaky counter. Messages now carry the cause (e.g. `…: terminated`), and the previously-unhandled SSE body read returns a classified 502 instead of rejecting outright.

## Tests
- `chatcore-midstream-onstreamerror.test.js` pins the `onStreamError` contract against the real chatCore + streamHandler: success resolves at 200-headers time, the mid-body death is reported via the callback, and the client read still completes with terminal bytes.
- `chat-midstream-flaky-rotation.test.js`: three mid-stream `terminated` strikes trigger exactly one rotation; non-connection errors and non-managed pools never rotate; un-masked messages stay classifiable as connection failures.

# v0.6.56 (2026-09-30)

Security release: remediates every finding from the 2026-09 security audit (`plans/reports/security-2026-09-29.md`) — one High, one Medium, plus dependency, SSRF-hardening and auth-hygiene fixes. `npm audit` goes from 6 high / 6 moderate to **zero** vulnerabilities. Behavior-visible changes: none for ordinary request flow; the changelog modal now sanitizes remote HTML, and web-fetch dials through a connect-time SSRF re-check.

## Security — changelog XSS into the authenticated dashboard (High)
- The Changelog modal fetched `CHANGELOG.md` from raw.githubusercontent.com and rendered it through `marked` straight into `dangerouslySetInnerHTML` — marked does not sanitize, so malicious markup in upstream changelog content (merged PR text, upstream account compromise) executed on every user's authenticated dashboard origin, where stored provider API keys are readable.
- Markdown is now sanitized with DOMPurify (`dompurify` added as a direct dependency) before it reaches the DOM. Rendering output is unchanged for the current changelog.

## Security — undici WebSocket process crash (CVE-2026-85024)
- Node 24.18 bundles undici 7.28.0, whose WebSocket crashes the whole process when a malicious peer sends an oversized permessage-deflate message followed by a malformed DEFLATE block (unhandled `Z_DATA_ERROR`, CWE-248). The app's Gemini Live STT transport dialed provider-configured `:bidiGenerateContent` endpoints with exactly that global WebSocket — a hostile provider endpoint could kill the entire router.
- undici is bumped to 7.30.0 (patched) and the Live transport now imports the npm package's WebSocket instead of `globalThis.WebSocket`, pinning the fix independently of Node's patch cadence.

## Security — web-fetch DNS-rebinding (SSRF hardening)
- `fetchPublic` validated the URL's DNS answer before fetching, but the guard's lookup and the socket's dial were separate resolutions — a rebinding server could pass the guard with a public address and answer the actual connect with an internal one.
- Guarded fetches now dial through an undici Agent whose `connect.lookup` re-validates every resolved address at connect time, so the address the socket dials is the address that was checked. Caller-supplied dispatchers (outbound proxies) and the local-caller `allowPrivate` path are untouched; loopback/LAN self-hosted nodes remain reachable from the host.

## Security — login lockout survives restarts; leaf-cert serial entropy
- Dashboard login lockout was purely in-memory: any process restart (or crash-loop) reopened the brute-force window on internet-exposed installs. Buckets now persist best-effort to `DATA_DIR/login-lockout.json` (debounced, atomic rename, corrupt file degrades to empty state — login is never blocked by a persistence failure).
- MITM leaf certificates switched from a ~20-bit `Math.random()` serial to 128-bit `crypto.randomBytes` serials (RFC 5280 positive INTEGER).

## Dependencies
- `undici` 7.30.0, `dompurify` (new direct dep), `monaco-editor` 0.57.0, plus `npm audit fix` — `npm audit` now reports zero vulnerabilities.
- `.env.example` documents when `AUTH_COOKIE_SECURE=true` is actually needed behind reverse proxies/tunnels; `.gitignore` covers local `cookies.txt` dumps.

## Tests
- `gemini-live-stt.test.js` mock seam moved to `vi.hoisted` + `vi.mock("undici")` (the transport binds the WebSocket at module load now); 18/18 pass. Full-suite diff vs pre-fix baseline: zero new failures; production build green; `npm audit` clean.

# v0.6.55 (2026-09-29)

Five fixes that make the xray **Model Proxy Filter** and multi-subscription sync behave correctly when more than one subscription is configured. The headline bug: servers from newly added subscriptions could never enter the filter's tested set — and therefore never reached the proxy rotation pools at all.

## Fixed — new subscriptions' servers starved out of the model filter (and thus out of rotation)
- The filter's tested slice was `configs.slice(0, limit)` over a latency-sorted catalog: servers that had never been probed (i.e. every server from a freshly added subscription) sorted last, never got probed, so they could never pass — and since the managed-pool 429 rotation picks candidates from model-filter results and the health auto-rotate needs a measured latency, those servers were invisible to both rotation paths no matter how many subscriptions carried them.
- Slice selection is now a stable three-tier partition: never-filter-tested first, then stale/retry-due rows (success cache past its TTL, failed rows past the retry window), then fresh-cache rows — with the legacy latency order preserved inside each tier. With no backlog this is byte-for-byte the old slice; `all` / force-retest / prune modes are unchanged.
- The filter's cache maps are now built over the full catalog instead of the slice, and one shared predicate (`isDueForProbe`) drives both the slice ranking and the re-test filter so the two can never drift.

## Fixed — auto-filter triggers silently lost while a run was already in flight
- "Auto-filter after subscription sync" triggers arriving while a filter run was executing used to be dropped (`already_running`), leaving just-synced subscriptions unvalidated until the next sync cycle. They now latch exactly one coalesced re-run with the latest saved settings, consumed when the running job settles; a manual dashboard click still only reports the skip (no latch, no queue).
- The dashboard shows an amber "Auto-filter skipped (already running) at … — it re-runs automatically once the running filter finishes" line under the filter card instead of burying the reason in the server console. The message clears as soon as the follow-up run starts and re-stamps with a fresh timestamp if the follow-up is itself skipped.

## Fixed — api-mode filter runs never wrote latency back to the server catalog
- Spawn-mode probes persist `lastLatencyMs`/`lastExitIp`/failure markers into `xrayConfigs`; api-mode (the shared filter-xray) only wrote its own result cache, so latency-sorted slices and health-rotate candidates never saw api-mode results. Api-mode now mirrors spawn-mode bookkeeping: success writes latency + exit IP, a returned failure (e.g. upstream 429 through the tunnel) writes the failure marker, and thrown errors remain owned by the outer test loop.

## Fixed — a server carried by two subscriptions churned its display identity on every sync
- The same canonical share link dedupes into one `xrayConfigs` row (id = sha1 of the link without fragment), but whichever subscription synced last overwrote `link`/`name`/`country` — server names jumped around depending on sync order. Both upserts now implement first-namer identity: the first subscription that named a config pins its link/name/country; a row with no name yet adopts the incoming values. Test state (latency/exit IP/selected) was already preserved and stays that way.

## Tests
- New `tests/unit/xray-filter-multi-sub-fixes.test.js` (slice tiers, api-mode bookkeeping, the re-run latch end-to-end, `queueRerunIfBusy` wiring) and `tests/unit/xray-config-identity-upsert.test.js` (first-namer identity against a real SQLite adapter). Full xray suite: 144 existing + 12 new, all green.

# v0.6.54 (2026-09-28)

Two usage-dashboard fixes: the live topology now lights up for noAuth/free providers, and the By Provider / Top Models breakdown charts render correctly in both themes.

## Fixed — topology live animation never lit for free/noAuth providers
- `getActiveRequests()` derived `activeRequests` only from `pendingRequests.byAccount`, and pending tracking only populates `byAccount` when the request carries a `connectionId` — so live requests to connection-less (noAuth/free) providers never reached the SSE stream and the usage topology stayed dark for exactly those providers. Same behavior since upstream 0.4.x.
- Connection-less pending requests are now surfaced from `byModel` with a `Free (no connection)` account label. Regression-tested (`tests/unit/usage-active-requests.test.js`, fails 3/3 without the fix) and verified E2E against a live server: a real `oc/mimo-v2.5-free` stream went from an always-empty `activeRequests` to a lit electric edge for the whole request (0/77 → 82/82 lit DOM samples).
- The topology's provider list was fetched once on mount, so providers added after the page loaded stayed invisible until reload — now re-polled every 60s.

## Fixed — By Provider / Top Models charts vs dark & light mode
- The Tokens/Requests segmented toggle used purged design tokens (`bg-bg-subtle`, `bg-bg-hover`) → transparent container, no hover feedback. Now the same tokens as the Tokens & Cost chart (`bg-surface-2`, `hover:bg-black/5 dark:hover:bg-white/5`).
- Tooltip text fell back to recharts' default black (the Bar had no Bar-level `fill`; colors lived on per-index `Cell`s) → invisible black-on-dark tooltip in dark mode. The tooltip now forces `var(--color-text-main)` for item and label, truncates the provider label at 24 chars (node ids are UUID-length), gains a proper swatch color from the Bar-level fill, and uses a theme-neutral hover cursor band (`#888` @ 0.15) instead of recharts' harsh default.
- `--color-primary-foreground` was referenced across the dashboard but never defined — active chips silently inherited per-theme text color (washed-out coral chips in dark mode). Now defined once (`#2b1610`, ~5:1 contrast on the coral `#E56A4A` primary in both themes), standardizing every coral chip app-wide.

# v0.6.53 (2026-09-28)

Makes the dashboard Example/Test **Run** buttons work under **Require-API-Key = on** — the same trusted path the provider-page Test button uses — and fixes the System One endpoint's auth gate that upstream shipped without the fork's internal-caller hardening.

## Fixed — System One auth gate (upstream regression vs fork doctrine)
- Upstream's new `handleSystemone` copied the old requireApiKey gate without the fork's **`isTrustedInternalRequest` bypass** (loopback + `x-9r-cli-token`) that every other media endpoint has — so the provider-page **Test** button and any internal caller got `401 Missing API key` for systemone models even though they authenticate as trusted-internal. Added the canonical gate (bypass + `enforceKeyBudget`, matching `fetch`/`search`/`stt`/`tts`/`embeddings`/`imageGeneration`/`videoGeneration`/`chat`).

## Added — internal example runner (`/api/example/run`)
- The Example cards' Run button is a browser call to the public `/v1/*` endpoints, which Require-API-Key gates behind a client key — and since S7 the dashboard can't prefill one (masked display values only). New **session-authed** internal proxy replays the request against the server's own loopback listener with the CLI token, streaming the upstream response (JSON / binary / SSE) back untouched. All five example/test cards (Generic — image/video/music/imageToText/systemone, TTS, STT, Embedding, Combo detail) now:
  - **No key pasted** → run via the internal proxy (works regardless of Require-API-Key) — verified E2E against a live server with requireApiKey=on: `oc/jev-1.13-free` returns a real Jev decision.
  - **RAW key pasted** → still exercises the real public endpoint exactly like the curl snippet.
- The proxy is deliberately not a general relay: POST only, exact-path whitelist from `MEDIA_PROVIDER_KINDS`, target always this process's own origin, dashboard session required (proxy-enforced + explicit check). Verified: no session → 401, non-whitelisted path → 400, direct public call without key → still 401 (the gate for real off-box clients is unchanged).

# v0.6.52 (2026-09-28)

Fork-polish release on top of the v0.5.91 sync: drops upstream's NEW badges and fixes the masked-API-key bug that broke every dashboard Example/Test "Run" button (surfaced by the new System One card).

## Removed
- **NEW badges from upstream v0.5.91**: sidebar Media Providers expander tag, per-kind (System One) tag, and the 9Remote tag — this fork doesn't ship promo badges.

## Fixed — masked API keys never reach a credential slot (S7 follow-up)
- All five dashboard example/test cards (**Generic** — image/video/music/imageToText/**System One**, **TTS**, **STT**, **Embedding**, **Combo detail**) prefilled their API-Key field from `/api/keys`, which since S7 returns the MASKED display value (`sk-{id}-••••{last4}`). The Run button built `Authorization: Bearer sk-…••••…` and the browser threw `Failed to read the 'headers' property from 'RequestInit': String contains non ISO-8859-1 code point` before any request was sent — every media-provider example page was affected, not just System One.
  - The prefill is gone; the key field is now a **RAW-key input** (empty = local mode, no Authorization header — works with Require-API-Key off, exactly like the server-side model ping's documented behavior). With Require-API-Key on, paste the raw key shown once at creation.
  - A guard rejects pasted masked values (`•`) with a clear message instead of the cryptic fetch crash.
- Audited every other API-key flow that arrived with v0.5.91: the provider-page Test button and System One probe go through the server-side ping (`x-9r-cli-token`, S7-safe); Codex profiles take keys from `ApiKeySelect` (already S7-filtered); the new aggregator providers use per-connection credentials — all safe.

# v0.6.51 (2026-09-28)

Upstream-sync release: merges upstream **v0.5.91** (79 commits, v0.5.81 → v0.5.91 — includes the v0.5.85, v0.5.86, and v0.5.91 releases). All fork subsystems preserved (xray multi-subscription + binary updates, genspark-web/ds2api/gemini-web/orcarouter/totu-ai providers, masked-key S7 plumbing, strict-proxy pools, archive encryption, key portability). Upstream README changes were skipped per fork policy — this fork keeps its own README.

## Upstream highlights now in the fork

### New providers & models
- **OpenCode Zen** (`opencode-zen`, alias `ocz`): free-tier provider with its own executor, registry entry, usage module, and fingerprint gating.
- **Qoder CN** (`qoder-cn`, alias `qdcn`): qoder.com.cn with OAuth flow, COSY protocol, and CN gateway routing; shares Qoder's executor/usage path with region-correct catalogs.
- **Aggregators**: Token Harbor, dahl, atria, agnes, bai (OpenAI-compatible).
- **Claude Opus 5.5** support (spoofed CLI version bumped to 2.1.280); **Codex GPT-6 Sol and Luna**; **Xiaomi MiMo v2.6** pro/flash/pro-ultraspeed with five account clusters (cn/sgp/ams/ru/in) and server-assisted desktop login for headless/Docker; **OpenCode Go** complete 40-model Go catalog with auto-fetch + family endpoint regex; **Cline** `cline-free/*` tier priced at zero; **Hermes** multi-role model config (delegation + auxiliary slots).

### Features
- **System One**: `/v1/systemone` decision endpoint (Jev models), sidebar + Media Providers integration with probe testing.
- **CLI tools**: multiple model profiles for Codex CLI; dynamic configuration + logos for Pi, OMP, Crush, ForgeCode, Smelt, CodeWhale; Codex settings refresh after apply; existing `ANTHROPIC_AUTH_TOKEN` preserved when applying Claude settings.
- **Analytics/Usage**: Requests mode + provider/model breakdown charts, All Time period, bounded 2-day lastUsed overlay, per-API-key usage attribution keyed by full key (team keys no longer collide), free limit resets shown/redeemed for cc accounts.
- **Model capabilities**: capability metadata on `/v1/models`, aggregated across combo targets; vision adapter models in an ordered combos table.
- **Claude**: `x-claude-code-session-id` forwarded on OAuth requests; client `anthropic-beta` flags merged + rate-limit headers forwarded; thinking text returned to OpenAI-format clients; upstream response headers propagated onto SSE/error responses.
- **i18n**: React text rewrites translated via characterData mutation observer.
- **Tray**: native arm64 macOS menubar binary (no Rosetta) built by `scripts/buildTrayArm64.js` + `tray-binaries.yml` CI.
- **Docker CI**: release pipeline rewritten — native amd64/arm64 runners, per-platform + resolved-manifest health checks, verified manifests, `workflow_dispatch` republish with `promote_latest` opt-in, FIFO concurrency queue, tag/version validation.

### Fixes
- **Command Code**: raw byte-chunk replay preserves every NDJSON line under any chunk split (merged with the fork's C8/N8 peek hardening: raw-chunk happy path + fork line-replay catch path + buffer cap).
- **Providers API**: POST `/api/providers` is O(1) and refuses silent key overwrite; capabilities catalog no longer cached per module copy; model selector filtered by active connections/noAuth.
- **Qoder**: signed-request replay prevention (`403/103 Duplicate request`), code 110 billing blocks, upstream SSE error status preserved.
- **Gemini/STT**: `normalizeGeminiContents` guards terminal model turns + unresponded functionCalls; live-API-only Gemini models dispatch over the Live WebSocket transport; Responses `response.completed` carries streamed output items and usage.
- **Translator**: Claude `refusal` maps to `content_filter` with explanation; empty `<think>` markers no longer emitted into OpenAI content; replayed reasoning fields stripped for Groq/Mistral/Cerebras.
- **Cursor**: AgentService empty turns/hangs (fold system prompts, `ModelDetails`, Composer/Grok `thinking_delta`, reject IDE execs); RTK compresses Cursor `tool_result` pre-translation.
- **Antigravity**: drops requestType `agent` (false 429 `RESOURCE_EXHAUSTED`); weekly vs 5-hour quotas separated and deduplicated; all Hermes identity variants rewritten.
- **Hugging Face**: Inference Providers router migration, expanded image catalog, STT route. **Proxy pools**: lossless header forwarding through Vercel/Cloudflare/Deno relays. **Tailscale**: enable-flow health wait capped at 20s. **OAuth**: Zed paste-token crash fixed + IDE auto-import.
- **OpenCode free tier**: fingerprint quartet (bash/glob/grep/read) applied to every request with case-canonicalisation and response-side name restoration.

## Merge notes & fork deltas on top
- **GLM-5.2 `reasoning_effort` restored**: upstream's new exact-model capability entry for `glm-5.2` (1M context) accidentally dropped `thinkingEffortSupported`, regressing reasoning_effort — fails upstream's own `thinking-unified` test. The fork re-adds the flag (keeps upstream's 1M context).
- **strictProxy semantics bridged**: the fork's P1 rule (connection-scoped strict ignores env proxies) now only applies when connection-proxy fields are present; executor-level bare `{ strictProxy: true }` (upstream's qoder anti-replay guard) honors env proxies and still refuses direct fallback after transport loss. Both the fork's `proxy-fetch-strict-env` (P1/P5) and upstream's `qoder-proxy-replay` suites pass.
- **Provider registry renumbering**: fork providers moved p124–p128 → p131–p135 (upstream took p124–p130 for qoder-cn/opencode-zen/aggregators); providers/alias baselines re-snapshotted (93 providers, 117 alias tokens) — also fixes a stale `genspark-web` modelKeys entry shipped since v0.6.50.
- **CodexToolCard**: upstream's auto-select of `apiKeys[0].key` on mount was kept OUT — in this fork that column holds the masked display key (S7), never a credential.
- **usageRepo byApiKey**: fork's raw-key map + `resolveApiKeyMeta` fingerprint retained (upstream's masked-tail keying is weaker under the fork's S7 schema).
- **Docker CI adapted**: upstream's new pipeline kept with the fork's image namespaces (`vibecoder11200/9router` Docker Hub + derived GHCR), the fork-defining-files release gate (gemini-web/ds2api), and the post-publish deploy trigger.
- **Tests**: 3 fork tests adapted to upstream v0.5.91 behavior (opencode fingerprint quartet on tools assertions; image-generation pins the Codex version from the registry instead of a literal). Suite: 3627→3642 passing; no regressions vs the pre-merge Windows-local baseline.

# v0.6.50 (2026-09-24)

Xray/v2go feature release: **multi-subscription** support and **in-dashboard Xray-core binary updates**, with hardened install orchestration.

## Multi-subscription sync

The dashboard's V2Ray Proxy now supports **multiple subscription sources** (v2rayN-style), each with its own schedule and settings:

- **Subscriptions manager** — add/delete subscriptions, per-sub enable toggle, sync interval (presets, custom, or manual-only), and a "keep dropped servers" retention per subscription (7 days / 24 hours / delete after sync / forever).
- **Per-subscription sync** — "Sync Now" refreshes exactly one subscription; "Sync All" refreshes every enabled one. A failing subscription never blocks or wipes the others; a broken fetch (HTTP 200 with no parseable servers, or a suspiciously shrunken catalog) aborts only that subscription's sync.
- **Traffic & expiry display** — subscriptions that report a `subscription-userinfo` header show "X GB / Y GB used" (with percentage) and expiry countdown right on their row.
- **Source badges** — the server table shows which subscription(s) each server came from; the same share link in two subscriptions is stored once and badged twice.
- **Safe deletes** — deleting a server from the table now *tombstones* it (recoverable from the new **Deleted servers** expander with Restore / Delete permanently); subscription syncs never resurrect a deleted server, and automatic retention cleanup never touches one. The model-filter auto-prune keeps physically deleting (never tombstones).
- **Automatic migration** — the previous single "Subscription URL" setting becomes a "Default" subscription on first boot: same URL, same schedule, all existing servers kept, selected server untouched. Removing all subscriptions later does not re-create it.
- Subscription CRUD + sync routes are **local-only** (localhost/CLI-token), matching the install route, since subscription URLs can contain provider tokens.

## Xray-core binary updates from the dashboard

- **Update / Reinstall button** (always visible) with an "Installed vX / Latest vY" badge — the latest check compares against the **stable** release only, so Xray-core pre-releases never trigger the update badge.
- **Version picker** — lists recent releases (drafts hidden, pre-releases labeled) and supports deliberate downgrades with a confirmation step.
- **Auto-restart** — if the proxy was running before an update, it restarts automatically on the new binary. If the new binary fails to start, the installer **auto-rolls back** to the previous version and retries, reporting honestly which version you ended up on.
- Install integrity hardened: version tags are strictly validated before any download URL is built, installs are serialized (a second concurrent install gets a 409), and orphaned install staging directories are reaped at boot.
- Download failures (restricted networks) surface an actionable message; the version check degrades gracefully to "unknown" instead of erroring the dashboard.

## Hardening from code review + hands-on E2E testing

Found by a dedicated code-review pass and a manual browser walk against a live dev server (real subscriptions, real binary install → proxy start → stop):

- **Pre-release install confirm on fresh installs** — the confirmation dialog for pre-release binaries was skipped when no binary was installed yet; it now always shows. Only the downgrade comparison still requires an installed version.
- **Rollback reports the truth** — a failed update that auto-rolled back no longer leaves the *failed* version recorded on disk; status/APIs report the version actually running, and reinstalling that tag no longer short-circuits as "already installed".
- **Sync scheduler resilience** — a transient DB error can no longer leave the auto-sync scheduler disarmed until reboot, and a queued per-subscription sync runs with its own outcome instead of replaying the previous run's error.
- **UI fixes** — the "Default (inherit)" retention option actually resets to inherit mode (was a silent no-op); the version "Check" button reports the fresh result; no fake uninstallable version is offered when GitHub is unreachable; "Installed vvX" double-prefix fixed; subscription names capped at 128 chars.
- **Data hygiene** — permanently deleting a server also clears its model-filter cache row (re-syncing the same link can't resurrect a stale pass/fail badge); deleting a subscription resolves inherit-mode retention against the configured global default; `includeDeleted` repo queries combined with other filters no longer risk a SQL parameter mismatch.

# v0.6.49 (2026-09-20)

Upstream-sync release: merges upstream **v0.5.81** (33 commits, v0.5.75 →
v0.5.81), merges PR #12 (genspark-web live AI Chat), and cherry-picks the
xray model-filter prune fix from PR #11. PR #11's opencode fingerprint
commits are superseded by upstream's implementation of the same gates
(better: anti-429 stable sessions, exact CLI id derivation, generic
forceStream); the fork's live-UA + catalog routing deltas are re-ported on
top. PR #13 (auto-release CI) was declined — releases stay manual.

## Upstream highlights now in the fork
- **Xiaomi MiMo**: MiMo Desktop support merged into `xiaomi-mimo` with dual
  auth (API key + Desktop/OAuth session), Preview models, encrypted-callback
  OAuth flow.
- **Claude Code**: 1M-context toggle (`[1m]` marker) and
  `CLAUDE_CODE_AUTO_COMPACT_WINDOW` driven from the dashboard.
- **OpenCode / OpenCode Go**: zen free-tier 403 `FreeTierError` and 429s
  fixed with canonical session ids (exact CLI derivation), version-gated UA
  relay, stable session per identity (LRU+TTL), decoy `bash`+`read` tools
  for both chat and Responses shapes, `forceStream` SSE aggregation for
  non-stream clients, Muse Free tool-choice normalization, reasoning-item
  stripping, Union Alpha via Messages API, China-region handling.
- **Kiro**: underscores preserved in tool names (`mcp__server__tool`) and
  client names restored in responses; neutral placeholder for
  tool-result-only turns; tool-result images forwarded.
- **Stream**: aborts after HTTP 200 are reported in-band (per-format error
  frames carrying a stall/disconnect message) instead of closing silently.
- **Models**: DeepSeek-V4.1-Flash on DeepSeek/CodeBuddy-Intl/Ollama
  (`deepseek-v4.1-flash:cloud`); `low..max` effort levels + vision for
  DeepSeek-V4.*.
- **Command Code**: images and `reasoning_effort` preserved on
  `/alpha/generate`; transient stream-error retry without fake stop chunks;
  Quota Tracker support.
- **Zed**: OAuth lifecycle hardened (`systemId` preserved, proxy timeout
  renewed), live model resolution with error surfacing on the provider
  page.
- **Antigravity**: cached thought signatures scoped to model family; Claude
  Code billing headers stripped from system prompts; Hermes identity
  sanitized.
- **Auth**: an account is no longer cooled down for request-scoped 4xx
  errors; dashboard session cookie maxAge hardened.
- **Usage**: DeepSeek credit balance displayed as currency credit.
- **i18n**: Persian (fa) translation integrated (merged key-union with the
  fork's existing fa literals).

## Features (PR #12, qkhalk) — genspark-web overhaul
- **Live AI Chat endpoint**: genspark.ai retired `/api/copilot/ask` ("This
  feature has been retired. Please use AI Chat instead") — every chat
  request through the provider returned that notice as the assistant
  message. The executor now speaks the live AI Chat protocol: POST
  `/api/agent/ask_proxy` with body type `ai_chat` (`ai_chat_model`,
  `ai_chat_enable_search`, per-message ids, `session_state` mirror,
  `user_s_input`), including the Python TLS sidecar (curl_cffi Chrome
  impersonation) required by genspark's Cloudflare edge, full cookie-jar
  parsing (`session_id` + `__cf_bm` + `c1`/`c2` + `gslogin`), Cloudflare
  cookie auto-refresh and the `-search` web-grounding suffix. The sidecar
  lazily bootstraps its venv (fail-open with a clear error when Python is
  unavailable).
- **Dynamic model catalog**: the hardcoded 15-id list (mirroring
  genspark2api constants.go) shipped stale ids while genspark rotates its
  lineup weekly. New `providers/gensparkCatalog.js` mirrors the AI Chat
  selector endpoints (`api/moa_models_config` + `api/models_config`) on a
  6h background refresh that fails open to the previous snapshot. Model ids
  forward **verbatim** as `ai_chat_model` — brand-new genspark models work
  even before the catalog refreshes; MOA comma mixes accepted upstream.
- **Vector logo**: icon resolution gained a per-id extension map
  (`genspark-web` → svg), provider-icon regexes accept `.svg`, and a proper
  four-point spark SVG ships as `public/providers/genspark-web.svg`;
  literal `.png` srcs across providers/media-providers/usage pages now go
  through `getProviderIconSrc`.

## Fixes (cherry-picked from PR #11, qkhalk) — xray filter prune policy
- **The model filter no longer prunes configs whose tunnel works**: the
  filter pruned ANY config whose probe failed, but a 429/403/5xx probe
  result proves the opposite of a dead config — an HTTP response traveled
  through the tunnel, so the exit is healthy and the rejection is upstream
  (shared-IP free-tier quota, fingerprint gates). Those conditions are
  transient; pruning permanently destroyed rotation inventory ("108 tested,
  0 usable" was 108 healthy tunnels misread as dead). Probe results now
  carry `tunnelOk`, and `filterPrunePolicy.js` only ever deletes
  connection-level failures (no response at all). Upstream-rejected rows
  are still recorded ok=false so rotation skips those exits and the
  fail-retry policy re-tests after the quota reset; a wiring regression
  that suppressed ALL cache rows when prune was disabled (observed on a
  649-config sweep: zero rows persisted) is fixed in the follow-up commit.
  +7 unit tests.

## Merge notes
- Conflicts resolved preserving fork behavior: opencode executor = upstream
  taken wholesale with fork deltas re-ported (live npm-resolved CLI UA +
  registry/catalog-driven responses routing); `streamHandler.js` = fork N7
  onFirstChunk + upstream abortMessage terminal; provider detail page =
  fork opencode deprecation badges + upstream zed live-catalog error
  surfacing; `fa.json` = key union (16 fork + 16 upstream keys, no
  overlap); capabilities/registry = union.
- PR version numbers v0.6.50–52 that PR #11 carried are not used; their
  content is folded into this single release as decided.
- README.md untouched (upstream README changes are not followed on this
  fork).

# v0.6.48 (2026-09-12)

Upstream-sync release: merges upstream **v0.5.75** into the fork
(v0.5.65 → v0.5.75, 48 commits). Every fork subsystem is preserved —
v2go/Xray managed pool + rotation, proxy pools/groups, DS2API, web-cookie
providers (gemini-web, genspark), TOTU auto-fetch + scheduler, orcarouter,
encrypted backup, Telegram forum-topic alerts, per-account circuit breaker
(N7 first-byte lock-heal / C7-C9 sentinel finalize all intact on top of
upstream's new `credentials` threading), masked-apiKey ping, opencode-go
usage rewrite (limitReached + CreditsError detection kept; upstream's
simpler variant superseded).

## Upstream highlights now in the fork
- **Video**: OpenRouter and Vertex AI (Veo) video generation on
  `/v1/videos/*` via a provider adapter layer; polls resolve their provider
  from `x-connection-id` or `?provider=`.
- **Antigravity**: weekly quota tracking (Gemini weekly / Claude & GPT
  weekly) with free-tier handling from `retrieveUserQuotaSummary`; OAuth
  refresh protected from Google anti-abuse rate limits (#3813).
- **Codex**: GPT Image 2.5, Flare and Sunburst image models with
  multi-image support; GPT 6.0 Astra; Unicode-property tool-schema
  patterns stripped; `Version` header restored and CLI version
  single-sourced.
- **Qoder**: usage reported to all clients; large attachments no longer
  inlined (images upload through `/api/v2/image/upload`, oversized file
  blocks become stubs, context tier auto-escalates).
- **OpenCode Go**: new models — glm-5.3, kimi-k3, deepseek-flash (V4.1,
  listed first), longcat-2.0, hy4-preview, hy3 on chat/completions;
  qwen3.8-max/flash on `/messages`; grok-4.6, gpt-5.6-luna on Responses.
- **Cline / ClinePass**: live model catalog; ClinePass API keys no longer
  `workos:`-prefixed (fixes 401s, #2333); token refresh; the
  `{"success":true,"data":…}` envelope is unwrapped on non-stream chat
  completions (#3644) and in dashboard model pings.
- **Kiro**: no top-level `systemPrompt` (`400 REQUEST_BODY_INVALID`);
  requests routed through current runtime surfaces (#3776).
- **Claude**: re-anchored `cache_control` capped at the 4-marker budget so
  a spent budget no longer 400s into a full combo failover; bare
  single-object content turns wrapped before the mid-conversation-system
  fold; adaptive auto effort normalized (#3792).
- **Tools**: Claude tool type defaulting scoped to gateways declaring
  `requireClaudeToolType` (#3905) — fixes Anthropic-compatible endpoints
  that only accept the legacy typeless tool shape.
- **Providers**: stale connection health state (`modelLock_*`,
  `backoffLevel`, `rateLimitedUntil`, `errorCode`) cleared on
  re-validation (#3810, #3830); duplicate `qwen` provider removed
  (shadowed `alims-intl`); Airforce free models refreshed with an
  `airforce-free` suggested-models filter.
- **Security**: video/Vertex job ids and model ids that would escape the
  URL path rejected (SSRF); cowork-mcp-tools probe guarded against SSRF
  (#3783).
- **Usage**: Claude Fable quota tracker with weekly window normalization;
  Fable weekly limit parsed from `limits[]` (#3847); Responses-shape
  `cached_tokens` accounting kept stable (Qoder Responses plumbing
  reverted from shared code).
- **Auth**: dashboard session cookie gets a 24h `maxAge`.
- **CLI tools**: model selector grouped by provider with full-text search
  and manual custom model ID entry; packed `.tgz` lands in the workspace
  root.
- **Gemini**: `thoughtSignature` persisted and replayed scoped by session
  namespace.
- **Models**: CodeBuddy-CN `deepseek-v4.1-flash`; standalone Qwen provider
  (fork already carries alims-intl unchanged); GPT-5.6 Sol/Terra/Luna
  image aliases.

## Merge notes
- Conflicts resolved preserving fork behavior: `streamingHandler.js`
  (fork N7 signalFirstByte + upstream `credentials` param),
  `ping.js` (fork masked-apiKey headers + upstream Cline envelope
  unwrap), `suggested-models/filters.js` (fork openai/pricing filters +
  upstream `airforce-free`), `registry/index.js` (fork p124–p128 custom
  providers kept), `registry/opencode-go.js` (upstream superset taken),
  `usage/opencode-go.js` + its test (fork rewrite kept — its exports are
  load-bearing for provider validation).
- README.md: upstream made no changes this window; the fork README is
  untouched.
- Tests: **3164 total** across the full suite; the failing set is
  byte-identical to the pre-merge baseline **plus one file**:
  upstream's new `unit/cline-auth.test.js` is authored in `node:test`
  style (like the pre-existing kimchi files), which vitest cannot
  collect — its 4 assertions run and pass at import time under
  node:test. Two fork tests were adapted to upstream's deliberate new
  behavior with no assertions weakened: `kiro-external-idp` (q.*
  surface first, #3776) and the golden OpenAI→Kiro snapshot (no
  top-level `agentMode`/`agentTaskType`). 0 pass→fail regression vs
  baseline.

# v0.6.47 (2026-09-06)

Every dashboard page now speaks the same visual language: shared page
headers, real design tokens, and centered layouts.

## Features
- **Shared page headers for V2Ray Proxy (/dashboard/xray), Alerts
  (/dashboard/alerts), and PXPIPE (/dashboard/pxpipe)**: the three pages
  render the standard icon + title + description header bar (same as
  Proxy Pools) instead of hand-rolled headings or an empty top bar.

## Fixes
- **PricingModal no longer renders with a transparent panel**: the modal
  panel and its number inputs used `bg-bg-base`, a token that never
  existed in the design system, so they drew with no background at all.
  Now painted with `bg-surface`.
- **Dead design tokens purged dashboard-wide**: `bg-bg-subtle`,
  `bg-bg-hover`, `bg-bg-base`, `text-muted-foreground`, and bare
  `text-text` never resolved to any CSS, silently degrading segmented
  controls, table headers, sort hovers, and toggle states in Usage
  (table / chart / topology), PricingModal, RequestLogger, UsageStats,
  and the CLI-tools guide card. All replaced with real tokens
  (`bg-surface-2`, `text-text-main`, `text-text-muted`); active segment
  buttons now use `text-primary-foreground` on the brand orange.
- **Dead Card padding overrides**: `Card className="p-4/p-6"` could never
  beat the built-in default `p-6` because the `cn()` helper concatenates
  classes instead of merging them — the override was a silent no-op.
  settings/pricing now uses the `padding` prop.
- **Layout alignment**: xray / alerts / pxpipe / token-saver use the
  standard centered `max-w-*` container without double page padding; the
  xray status badge moved into the Proxy Status card; alerts' inline
  success/error text is replaced by toast notifications.

# v0.6.46 (2026-09-06)

Backups can now be encrypted end-to-end with a passphrase.

## Features
- **Encrypted backups (opt-in)**: exporting can seal the ENTIRE backup —
  provider tokens, settings, API-key hashes, install secrets — everything
  except session login tokens, which are redacted in all exports by
  design — into one scrypt (N=2^16) + AES-256-GCM archive
  (`9router-encrypted-archive`). Two passphrase modes: your own (min 10
  chars) or a generated 100-bit Crockford-Base32 passphrase shown ONCE
  (copy/download + mandatory retype). I and L are treated as 1, O as 0;
  spaces and hyphens are ignored. If the passphrase is lost the backup
  cannot be recovered and nothing is stored server-side. Intended for
  archives up to ~100MB (one-shot encryption; no chunking).
- **Cross-install key-CRC adoption**: password exports now also embed the
  key-CRC secret (wrapped, alongside the v0.6.45 key-hash secret) and
  imports adopt both — pasted keys from the exporting install pass
  key-format CRC validation again. When the API_KEY_SECRET env override
  is active the file secret is neither exported nor adopted (env wins; a
  warning says so).
- **commandcode payment-required rotation**: provider-scoped error rules;
  commandcode billing-402 errors rotate to the next account while
  GitHub's bare "Payment required" 402 still fails fast (C4 preserved).
- CLI: encrypted export/import with masked passphrase prompts and
  show-once generated passphrase; dashboard: encrypt step in the export
  flow and passphrase prompt on import.

# v0.6.45 (2026-09-06)

API keys become portable in backups. Exporting with the dashboard
password embeds the key-hashing secret inside the backup, encrypted with
that password (scrypt N=2^16 + AES-256-GCM); importing with the same
password adopts the secret so every restored key validates immediately.

## Features
- **Backups can now carry working API keys across installs**: exporting
  with the dashboard password embeds the key-hashing secret inside the
  backup, encrypted with that password (scrypt N=2^16 + AES-256-GCM).
  Importing with the same password adopts the secret, so every restored
  key validates immediately. Sealing only happens when the password
  matches a stored dashboard password — exports made before one is set,
  or via CLI token without one, omit the secret. The rest of the backup
  file — including provider access tokens — remains unencrypted
  (full-archive encryption is planned for v0.6.46).
- **Re-key fallback**: importing with a wrong/missing password still
  imports everything; affected keys are flagged "needs re-key" and can
  be fixed by pasting their raw key once (Endpoint page or CLI). The
  re-key action is offered only for flagged keys and rate-limits wrong
  pastes (5 fails per key → 15-minute lockout).
- **Stronger key IDs**: new keys use a 12-char crypto-random id
  (~62 bits, was 6 chars via a non-crypto PRNG); existing keys
  unaffected.
- **CLI: Backup & Restore menu** — export to a JSON file in the current
  directory, import from a path, both password-gated with masked
  password prompts; the re-key action in the API Keys menu also masks
  the pasted key.

## Fixes
- **Importing an empty/foreign JSON no longer wipes the database**: a
  wrong file pick (an empty object, an unrelated JSON) used to delete
  every table and silently reset auth to the fallback password; the
  import now rejects payloads that don't look like a 9Router backup
  before touching anything.
- **The backup routes are now rate-limited** like the login route
  (a successful password guess used to return the whole database in
  one unthrottled request), and overlapping imports are serialized.


Regression-sweep release: a full audit of every change since v0.6.35
(v0.6.36 hardening A → v0.6.41) traced each behavior change back through
its consumers and fixed the 20+ regressions found — including several
latent breaks the test suite could not see. Verified by a full-suite
failing-set diff against a clean v0.6.43 checkout (zero new failures;
three usage-dashboard tests broken since v0.6.36 pass again).

## Fixes
- **Database export was completely broken (since v0.6.36)**:
  `exportDb` threw `ReferenceError` on any database holding at least one
  API key — the S7 hash helpers were re-exported but never imported into
  module scope. The round-trip test never created a key, so CI stayed
  green. Exports also now carry per-key budget config and an install id.
- **Importing a backup on another machine warns instead of silently
  killing every API key**: `keyHash` is HMAC'd with the exporting
  install's secret, so restored keys can never validate elsewhere; the
  import result now explains that loudly (and `[REDACTED]` session-token
  markers are never persisted as fake credentials).
- **Usage dashboard "API Key Name" column (since v0.6.36)**: attribution
  joined raw keys against the masked display column — a match that can
  never succeed. Now hash-joins; works for every migration state.
- **Masked display keys no longer fed into credentials anywhere**: MITM
  start (auto + manual), all 14 CLI-tool dashboard cards, ApiKeySelect,
  and the CLI quick-setups refused or wrote dead tokens; all now ask for
  the RAW key (shown once at creation) or run keyless in local mode.
- **Account failover restored for provider auth/billing errors**: the C4
  NO_FALLBACK list had silently ended account rotation for
  expired-cookie / out-of-credit errors (gemini-web, grok, genspark,
  perplexity, qoder, commandcode, grok-cli, openrouter, anthropic) —
  text evidence now rotates accounts again; bare deterministic 4xx
  still fails fast.
- **Proxy-pool outages no longer lock accounts or trip circuit
  breakers**: proxy-infra failures skip the account without a model-lock
  or breaker record; noauth pool exhaustion no longer fires a false
  "all accounts locked" alert; alert dedup lets higher severities
  through.
- **Per-key budget hard-block now covers all spending endpoints**
  (embeddings, fetch, stt, tts, images, search, video) — previously only
  chat enforced it.
- **Self-hosted provider nodes validate again**: the v0.6.36 SSRF
  hardening blocked localhost/LAN base URLs even for local callers;
  provably-local requests may now reach them (credential headers are
  stripped on cross-origin redirects instead of being replayed).
- **Upgrades no longer lock tunnel users out of their dashboard**: a
  one-time migration preserves pre-v0.6.36 implicit access for installs
  that predate the fail-closed default flip.
- **Windows xray/DS2API no longer orphaned by a failed PID check**: a
  slow/blocked PowerShell-CIM probe used to delete the PID file of a
  live process and brick restarts; unprovable PIDs are now treated
  conservatively.
- **Streams**: no more duplicate `[DONE]` frames for `data:[DONE]`
  (no-space) upstreams; client-cancel-early no longer loses lock-heal /
  breaker success; remote-image prefetch is cached so fallback attempts
  stop re-downloading images.
- **Proxy-pool delete UI** shows the real 409 reason (bound strategies)
  and offers unbind-and-delete.
- Plus: stale MITM sudo blobs self-clear with a warning instead of
  silently disabling auto-start, hex-form IPv4-mapped IPv6 loopback is
  recognized, and the CommandCode peek escape hatches are documented in
  `.env.example`.

# v0.6.43 (2026-09-06)

Hotfix on v0.6.42: with **Require API Key enabled** (the fresh-install
default), the dashboard model test returned "HTTP 401: Missing API key" on
every model — v0.6.42 correctly stopped sending the masked API key but left
internal callers with no way to authenticate (raw keys exist only as hashes).

## Fixes
- **Internal loopback auth for `requireApiKey` gates**: all LLM endpoint
  gates (chat, embeddings, images, stt, tts, video, search, fetch) now accept
  a server-internal caller that proves (a) the request originates from the
  host itself — `x-9r-real-ip` is stamped by the custom server from the TCP
  socket after stripping client-supplied values — and (b) it holds the
  per-install machine token (`x-9r-cli-token`, the same constant-time-checked
  credential the dashboard guard already trusts). The dashboard model test
  ping authenticates this way, so model tests work again with Require API
  Key on. Off-host callers are unaffected and still need a valid API key;
  keyless external requests remain 401 (verified end-to-end on a production
  build).

# v0.6.42 (2026-09-06)

Fix release: repairs the model-test crash on the providers page, un-breaks
managed-pool (v2go) rotation for models the Model Filter never ran with, and
ships the public docs site.

## Fixes
- **Model test crashed with "Cannot convert argument to a ByteString…"**:
  the `/api/models/test` ping put `apiKeys.key` into `Authorization: Bearer …`,
  but since v0.6.36 (S7, keys hashed at rest) that column stores the MASKED
  display string (`sk-{keyId}-••••{last4}`). The `•` (U+2022) is not a valid
  HTTP header character, so `fetch()` threw before any request left and EVERY
  model test failed with a red banner whenever an API key row existed.
  The header is now dropped entirely: with Require API Key off no auth is
  needed (local mode); with it on the endpoint's honest 401 is surfaced
  instead. Model tests now report real provider health (green check / the
  actual 429/5xx reason) again.
- **Managed-pool (v2go) rotation was a no-op for unfiltered models**: the
  rotation candidate lookup only read Model Filter cache rows for the exact
  request model — e.g. traffic for `oc/mimo-v2.5-free` while the filter cache
  only held the (discontinued) default filter model — so every 429 aborted
  with "no-healthy-candidate" and the pool stayed pinned on the rate-limited
  IP. Rotation now falls back to any recently-validated node across models;
  switchConfig still live-verifies SOCKS + a distinct exit IP, and the
  request loop re-rotates if the new node also fails for that model.
- **Xray Model Proxy Filter no longer pre-fills a discontinued model**: the
  hardcoded default `oc/deepseek-v4-flash-free` (dead upstream) is removed
  from the dashboard input and DEFAULT_SETTINGS; the field starts empty with
  a placeholder only. Existing saved values are preserved.

## Docs
- The docs site is live at https://vibecoder11200.github.io/9router/ —
  fixed the hydration crash + root redirect, rewrote `.md` links into real
  routes, and added three new feature pages (Alerts, API Keys & Budgets,
  Circuit Breaker) in all 5 languages. Header logo no longer reads
  "9 9Router Docs"; "Go to App" points at the docs home.

## Features
- Donate modal: per-channel QR fallback chain (primary QR → fallback
  provider → altText) with Ko-fi and PayPal channels.


# v0.6.41 (2026-09-05)

Hotfix: makes the v0.6.40 one-time setup code **actually retrievable** when
the server has no visible console.

## Fixes
- **CLI background/tray mode discarded the setup code**: the daemonized
  server was spawned with `stdio: "ignore"`, so the console banner printed on
  a remote first-run login (and every other server diagnostic) went nowhere —
  and `docker logs` / `journalctl` don't apply to this install mode. The CLI
  now tees the daemon's stdout/stderr to `<data-dir>/server.log` (simple 5 MB
  rotate) and prints the log location when it starts the background process.
- **The setup-code form now names the file**: `cat ~/.9router/setup-code`
  (Windows: `%APPDATA%\9router\setup-code`; Docker:
  `docker exec <container> cat /app/data/setup-code`) instead of the vague
  "check the server console".

# v0.6.40 (2026-09-05)

Security/UX release: fixes the **fresh-install remote login dead-end** and
hardens the new self-service flow against brute-force and stale-secret
takeover.

## Fixes
- **Remote first-run login is no longer a dead-end**: since the CVE-2026-56679
  hardening, logging in remotely with the default password `123456` returned
  403 "must be changed before remote access" — and the promised "set a new
  password" form never appeared (the login page only read `mustChangePassword`
  from 2xx responses, and the settings PATCH it called requires the
  deliberately-withheld JWT). Docker/VPS users could not complete first-run
  setup at all. The login page now honors the 403 body and shows the setup
  flow. **Upgrade recommended for anyone blocked at the first remote login of
  a fresh install.**

## Features
- **One-time setup code (remote self-service)**: on a fresh install, a remote
  default-password login prints a single-use setup code to the server console
  (`docker logs`, `journalctl -u 9router`, or the terminal running 9Router).
  Enter it on the login page together with the default password and your new
  password. The code lives only on the host (`DATA_DIR/setup-code`, mode
  0600, timing-safe compare, consumed on use), so host ownership is still
  required — the no-credential-before-rotation invariant from the CVE fix is
  preserved (no session/JWT is issued until the default password is rotated).
  Local logins from the host itself and `INITIAL_PASSWORD` installs behave
  exactly as before.
- **`POST /api/auth/setup-password`**: fresh-install-only (404 otherwise,
  never leaks install state), rate-limited via the shared login limiter,
  requires the default password + setup code, rejects an empty or default
  new password without consuming the code, and never starts a session (the
  client logs in with the new password afterwards).

## Security hardening (all found in code review, all fixed)
- A blocked default-password login no longer resets the login-lockout bucket —
  previously an attacker could alternate setup-code guesses with default
  password logins and never trigger lockout.
- The setup-code console banner prints at most once per minute, so internet
  scanners hammering an exposed fresh install cannot flood `docker logs` /
  journald (and the secret is not re-echoed per request).
- Pending setup codes are invalidated whenever the password is set through
  another path (dashboard settings, CLI reset-to-default), so a code leaked
  into pasted logs or issue comments cannot complete a takeover after a
  later reset to the default.

## Docs
- FAQ (EN/VI): new "Why can't I log in remotely with the default password?"
  entry describing the setup-code flow and where to find the code.

# v0.6.39 (2026-09-05)

Patch release fixing a **runtime bug shipped in v0.6.38** + CI hardening.

## Fixes
- **Chat auth crash when Require API Key is on (v0.6.38 only)**: `getApiKeyRow` was exported from the DB layer but never re-exported by the `localDb` facade that `auth.js` imports from. The webpack production build downgraded the missing named export to a warning and shipped `undefined` — any request with `requireApiKey` enabled failed with `getApiKeyRow is not a function`. Installs with Require API Key **off** were unaffected. **Upgrade strongly recommended for v0.6.38 Docker/CLI users with API-key enforcement enabled.**

## CI
- Strict Turbopack export check added to the build job — missing named exports now fail CI loudly instead of shipping as webpack warnings (this is what caught the bug).
- Windows process-lifecycle job now actually works end-to-end (npm arborist crash fixed via tracked tests lockfile + `npm ci`; boots the real `custom-server.js` entry after a production build instead of a nonexistent `server.js`).
- GitBook docs deploy is self-contained: publishes to this repo's `gh-pages` branch with the built-in token (the upstream docs repo was READ-only for this fork) — fixed a missing `useEffect` import that had broken every docs build since v0.6.35-era v0.4.77.
- CLI release workflow passes `--latest` explicitly, so parallel tag pushes can no longer mis-assign the GitHub "Latest" badge.

# v0.6.38 (2026-09-05)

Hardening release C: the **v2go health scheduler**, **per-API-key budgets**,
and **cache analytics** from `plans/260904-0344-hardening-alerts-breaker-budgets/`
(phases 07–09). Completes the 3-release hardening program (A: v0.6.36, B: v0.6.37).

## Features
- **v2go/xray health scheduler (phase 07)**: the `xrayHealthCheckIntervalMin` setting (default 10) now actually does something — a boot-armed scheduler probes the active node each interval and auto-rotates when it's down (0 = manual-only; clamped to ≥5 min). Rotation failures raise the `xray-rotation-failed` alert; probe failures keep the phase-05 `xray-node-down` alert. Scheduler state is introspectable; non-v2go installs skip for ~free.
- **Per-API-key budgets (phase 08)**: each key can set a USD or token budget over a daily or monthly (server-local) window. Soft threshold (default 80%) fires an edge-triggered `budget-threshold` alert once per window; optional hard block returns 429 with `Retry-After` (window end) and `X-9Router-Budget: limit-exceeded`. Spend is read fresh from usageHistory at enforcement (indexed; unbudgeted keys add zero queries). Editor lives on the Endpoint & Key page. **Notes:** budgets apply only when "Require API key" is enabled; USD budgets count only models with pricing configured (token budgets are exact); windows are server-local time.
- **Cache analytics (phase 09)**: the Usage page gains a Cache panel — cached tokens, estimated hit-rate, and "estimated saved vs uncached prompt cost" per provider/model, riding the existing stats payload (no new API). Unpriced models show n/a (never a misleading $0); rows without token data are excluded from ratios.

# v0.6.37 (2026-09-05)

Hardening release B: the **alert system** and the **per-account circuit
breaker** from `plans/260904-0344-hardening-alerts-breaker-budgets/`
(phases 05–06).

## Features
- **Alert system (phase 05)**: Telegram / Discord / generic-webhook alerting with per-channel send queues (pacing + 3-try backoff + 429 retry-after), a 10-minute dedup window, and per-event-type enable map. New dashboard page (Dashboard → Alerts) with credential masking (blank = keep stored) and a per-channel test button. Six wired events: all-accounts-locked, proxy-pool-exhausted, strictproxy-violation, xray-node-down, totu-fetch-failed, quota-near-limit. Alert sends are fire-and-forget and never block or break request paths; inert under test.
- **Per-account circuit breaker (phase 06)**: a connectionId-keyed breaker wraps account selection in the chat fallback loop — 5 account-level failures within 60s open the breaker for 60s (re-opens back off 60s×2, cap 10 min), after cooldown exactly one real request is admitted as a passive probe; success closes it, failure re-opens with a longer cooldown. Users are never sacrificed: a denied or failed probe simply falls through to the next account. Antigravity quota-429s already handled by the upstream strike-block are not double-counted. `breaker-open` / `breaker-recovered` alerts feed the phase-05 channels. Kill switch: `breakerEnabled=false` restores byte-identical behavior; thresholds tunable via `breakerFailureThreshold` / `breakerWindowSec` / `breakerBaseCooldownSec` settings.
- **Breaker dashboard panel**: the Quota Tracker page shows open/half-open breakers, recent failure counts, cooldown countdowns, antigravity strike-blocks, and a manual reset button (states piggyback on `GET /api/providers`; reset via `POST /api/providers/{id}/breaker`).

# v0.6.36 (2026-09-05)

Hardening release A of the 57-finding audit program: all **45 bug/hygiene
findings** (proxy pools, managed subsystems, core request path, security) plus
CI/fuzz quality infrastructure. Releases B (alerts + circuit breaker) and C
(v2go scheduler, per-key budgets, cache analytics) follow under
`plans/260904-0344-hardening-alerts-breaker-budgets/`.

## Security
- **DB export/import auth closed (S1/N12)**: `/api/settings/database` now validates the REAL per-install CLI token (constant-time) instead of trusting header presence; imports can no longer overwrite the dashboard password hash or sudo ciphertext (current values survive); exports are served `Cache-Control: no-store`.
- **Default password refused remotely (N11)**: the printed `123456` fallback only works from the host itself — stolen-session + crafted-import re-auth chains are dead.
- **API keys hashed at rest (S7)**: keys are stored as HMAC-SHA256 under a per-install secret (0600 file), never plaintext. Legacy keys keep working and migrate lazily on first use; listings/UI show only `sk-{keyId}-••••{last4}`; backups export hashes, never raw keys. **Migration note:** take a DB backup before upgrading; rollback = revert + restore snapshot.
- **Per-install secrets everywhere (S5/N10/S9)**: the MITM sudo-password AES key and the API-key CRC secret derive from random per-install secret files — the public `machineId + committed salt` derivation (and its universal fallback key) is gone. Old sudo ciphertext is intentionally undecryptable — re-enter the password once. `mitmSudoEncrypted` no longer appears in settings API responses.
- **Tunnel dashboard access is opt-in (S6)**: `tunnelDashboardAccess` defaults to **false** for installs that never saved the setting explicitly (saved values are preserved; the endpoint page offers the toggle and warns on cleartext `http://` external tunnels).
- **SSRF: last two call sites wired (S2)**: provider-node validation and the `/v1/fetch` direct-URL path now use `fetchPublic` (manual redirects, per-hop DNS revalidation) on top of the v0.5.65 guard.
- **Request-log masking restored (S3)**: authorization / x-api-key / cookie values are masked in every log sink, even with `ENABLE_REQUEST_LOGS=true`.
- **MITM dir 0700 + root CA key 0600 (S4)**, including a post-hoc chmod for existing installs (POSIX; Windows is ACL-based).
- **No hostnames pre-auth (S8)**: `/api/settings/require-login` returns booleans only.
- **cloudflared token off argv (S10)**: passed via `TUNNEL_TOKEN` env — no longer visible in `ps` on multi-user hosts.

## Fixes
- **Strict proxy pools fail closed (P1/P9/N3, N1)**: exhausted or errored strict pools return 503 with retry-after instead of silently direct-fetching; every caller shares one `isStrictProxyFailure` guard; the dead `_excludedProxyEntryIds` path is removed.
- **No more lost pool updates (P2/N2)**: proxy-pool entry writes (cooldowns, rotation cursors, usage stamps) are transactional read-modify-write deltas instead of stale whole-snapshot overwrites.
- **Pool ordering and entry hygiene (P4/P5/P6)**: stable createdAt ordering; entries without a usable URL are skipped; group cursors reset deterministically.
- **failStreak deactivation (P7/P8)**: three consecutive test failures deactivate an entry; group cooldowns applied per entry; deleting a bound pool now 409s with the bound providers listed (and `?force` unbinds).
- **Managed xray/v2go safety (X1-X7, N4)**: PID-reuse kill safety via cmdline verification, single-flight config switching, staged binary install with sha256 verification, empty-parse fail-closed subscription sync, port-ownership checks, bounded rotate attempts, reaper patterns that no longer match unrelated processes.
- **Graceful shutdown (X8/X9)**: 5s bounded shutdown with double-signal protection; TOTU auto-fetch interval validation (X10-X12, N5/N6).
- **CommandCode peek rewritten (C1/N8/N9/C8)**: post-sentinel lines in the same TCP read are replayed in order instead of dropped (silent prefix truncation on every provider that flushes sentinel + deltas together); pre-sentinel buffering capped at 1 MiB with passthrough degrade; wrapped SSE responses whitelist headers (no stale content-length/content-encoding); mid-body errors replay buffered bytes. Escape hatch: `9R_CC_PEEK_LEGACY=1`.
- **Per-attempt body isolation (C2)**: modality stripping works on a deep copy — combo-fusion members and fallback attempts always see the client's original blocks.
- **Deterministic client errors stop locking accounts (C4)**: bare 400/401/402/404/405/413/422 no longer lock every account for 30s (text evidence like "quota exceeded" still falls back — that one account really is out of credits).
- **Search unlocks on success (C5)**: a successful `/v1/search` clears the scoped `modelLock_websearch:*` immediately, and search-only failures no longer stamp account-wide `unavailable`.
- **Combo cycle protection (C6)**: combo create/update reject alias cycles (400); the chat path has a visited-set backstop for legacy rows.
- **PXPIPE respects the saver kill-switch (C3)**: `X-9Router-Token-Saver: off` now disables PXPIPE like every other saver.
- **Passthrough stream honesty (C7/C9)**: `[DONE]` finalizes usage the moment it is forwarded (a client closing right after it no longer loses usage logging) and never emits a duplicate frame.
- **Search body-read timeout (C10)**: stalled search upstreams abort at 15s during body read instead of hanging the request forever.
- **First-byte success signal (N7)**: account locks only heal when a byte actually reaches the client — an upstream that dies right after accept no longer marks the account healthy.

## CI
- **Windows process-lifecycle job**: boots the server, verifies clean shutdown leaves no orphaned `xray.exe` (soft-fail rollout — `continue-on-error` for the first two weeks).
- **Stream fuzz harness**: seeded 1000-iteration random chunk-split properties over the CommandCode peek and passthrough stream rewriters.

## Notes
- Test count **+113** this release (phases 01-04); failing-set diff vs the pre-release baseline is clean (0 pass→fail). Local environment caveat unchanged: the dev install lives under `tests/node_modules` only.
- **Rollback for S7** (keys hashed at rest): revert its commit and restore the DB snapshot taken before upgrade — plaintext is only cleared after the hash was verified working.

# v0.6.35 (2026-09-04)

Upstream-sync + self-hosting release: merges upstream **v0.5.65** into the
fork (v0.5.59 → v0.5.65, 97 commits) and self-hosts the donate modal's data.
Every fork subsystem is preserved — v2go/Xray managed pool + rotation, proxy
pools/groups, DS2API, web-cookie providers, TOTU auto-fetch, MITM, tunnel
access — and the opencode anti-fingerprint (official UA + `x-opencode-client:
cli`) now coexists with upstream's muse-spark Responses routing.

## Upstream highlights now in the fork
- **Security**: SSRF guard hardening (#3714) — alternate IPv6 encodings,
  trailing-dot hostnames, DNS resolution checks, safe redirect handling via
  the new `fetchPublic` wrapper (manual redirects, per-hop revalidation).
- **Antigravity**: strike-break optimistic quota readings — 3 strike-429s in
  60s blocks the connection+model pair for 15 minutes with live quota refresh.
- **Chat**: all-credentials-rate-limited now returns a real **503** instead of
  passing the last upstream status through.
- **Model markers**: the `[1m]` context marker Claude Code appends to model
  names (`claude-opus-5[1m]`) is stripped before model resolution.
- **Fetch**: new Ollama Cloud web fetch provider (`/v1/fetch`).
- **Models**: Gemini 3.8 Flash, Claude Fable 5.1 (adaptive thinking), Groq
  usage + rate-limit tracking, Codebuddy-CN catalog refresh, tokenrouter
  catalog streamlining, capability toggles (vision/reasoning) for custom
  models, single-model lookup route `/v1/models/<provider>/<model>`.
- **OpenCode**: muse-spark models route to `/zen/v1/responses` with vision
  declared (upstream's fix composes with the fork's registry-driven
  `isResponsesModel`, which remains authoritative).
- **Usage**: Responses-shape `cached_tokens` read for non-streaming traffic
  (cache hits no longer billed at full input rate on those paths).
- **CLI tools**: save and manage custom API-key presets per tool card.
- **i18n**: complete Indonesian translation (1391 keys; the fork's 69
  TOTU/MITM-specific keys re-merged on top).

## Features (fork)
- **Donate info is self-hosted**: the donate modal reads `public/donate.json`
  served from GitHub raw (CDN-friendly, no app-server dependency) with a
  bundled local fallback — no more third-party endpoint.

## Merge notes
- Tests: **2554 total, 0 pass→fail** vs the pre-merge baseline (103 new
  upstream tests; 105 pre-existing local failures byte-identical pre/post).
  Upstream shipped with 2 broken Kiro test files (28 tests fail on vanilla
  v0.5.65 — `systemPrompt` moved to the session-start content prefix without
  the tests following); both adapted on the fork side with no assertions
  weakened.
- Known behavior change (upstream, kept deliberately): the rate-limited
  response no longer passes `lastStatus`/`lastErrorCode` through — always 503.
- The v0.6.36+ hardening program (57-finding audit fix plan, alerts, circuit
  breaker, budgets) is committed under `plans/260904-0344-hardening-alerts-breaker-budgets/`.

# v0.6.34 (2026-09-04)

OpenCode Free reliability release: muse-spark-1.3 no longer 500s (the
executor now routes from the same registry the translator reads), and
zen model routing auto-syncs from opencode's api.json — the identical
per-model metadata the official CLI uses — so newly released
responses-only models route correctly with zero code changes, and dead
models are visible in the dashboard before they burn a request.

## Fixes
- **muse-spark-1.3-contributor-free failed with 500 on 9router while
  working in opencode CLI**: zen serves the muse-spark free models only
  from /zen/v1/responses, but the executor kept its own hardcoded
  RESPONSES_MODELS set (1.2 only) to pick the endpoint — it had drifted
  from the registry targetFormat, so 1.3 was POSTed to
  /chat/completions (verified live: muse → 500 there / 200 on
  /responses; mimo-v2.5-free is the exact inverse). isResponsesModel()
  now derives from the registry — the same source the translator uses —
  so body format and URL can never disagree again, and
  muse-spark-1.3-contributor-free is declared in the registry with its
  capabilities (1M ctx / 131k out / reasoning effort minimal..xhigh,
  per models.opencode.ai api.json).
- **thinking-suffixed ids ("model(level)") missed their registry
  targetFormat** on opencode: the lookup is exact-match, so
  `oc/muse-spark…(xhigh)` silently fell back to chat/completions and
  failed; the opencode path now retries with the suffix stripped.

## Features
- **zen model routing auto-syncs from models.opencode.ai/api.json**
  (new `providers/opencodeCatalog.js`): background fetch (first
  opencode request after boot + every 6h) of the same metadata the
  official CLI reads — per-model `provider.npm == "@ai-sdk/openai"` →
  /zen/v1/responses, `status:deprecated` flags. Registry declarations
  stay authoritative; undeclared models fall back to the catalog;
  fail-open: until the first sync completes (or if it errors), routing
  behaves exactly as before. Verified against the live catalog:
  gpt-5.4 / grok-4.5 / muse-spark-1.2 route to /responses with no
  registry entry; mimo stays on /chat/completions.
- **Deprecated models are visible instead of surprising**: requesting
  one logs `[OPENCODE] <model> is deprecated upstream (400/401
  expected) — remove it from combos`; the provider dashboard
  (/dashboard/providers/opencode) marks them with an amber DEPRECATED
  badge, warning icon, dimmed row and an explanatory tooltip (new
  `/api/models/opencode-status` endpoint); "Suggested free models" no
  longer offers deprecated ids (deepseek-v4-flash-free and friends —
  most of the free catalog is retired upstream; only 8 of 31 -free
  models still respond).

## Docs
- Reconciled fork docs with the v0.6.33 release + upstream v0.5.59
  merge.
# v0.5.81 (2026-09-18)

## Features
- **Xiaomi MiMo**: merge MiMo Desktop support into `xiaomi-mimo` with dual auth (API key + Desktop/OAuth session), Preview models support, and encrypted-callback OAuth flow
- **Claude Code**: add 1M-context toggle (`[1m]` marker) and drive `CLAUDE_CODE_AUTO_COMPACT_WINDOW` directly from the dashboard
- **Models**: add DeepSeek-V4.1-Flash to DeepSeek provider, CodeBuddy-Intl, and Ollama (`deepseek-v4.1-flash:cloud`); enable `low`..`max` reasoning effort levels and vision capability for DeepSeek-V4.*
- **i18n**: integrate Persian (fa) translation

## Fixes
- **OpenCode / OpenCode Go**: resolve 403 `FreeTierError` and 429 rate limits with canonical session format, valid User-Agent, and stable upstream session reuse; force stream and declare `forceStream` for free-tier SSE aggregation; cloak decoy tools, normalize Muse Free tool choice, and strip prior reasoning items on Responses models; route Union Alpha via Messages API
- **Kiro**: preserve underscores in tool names (`mcp__server__tool`) and restore client tool names in responses; use neutral placeholder for tool-result-only turns; forward tool-result images
- **Stream**: report aborts after HTTP 200 in-band (per-format error frames) instead of closing silently
- **Command Code**: preserve images and `reasoning_effort` on `/alpha/generate`; retry transient stream errors and avoid fake stop chunks; add Quota Tracker support
- **Zed**: harden OAuth lifecycle (preserve `systemId`, renew proxy timeout), support live model resolution, and lower display priority in OAuth list
- **Antigravity**: scope cached thought signatures to model family; strip Claude Code billing headers from system prompts; sanitize Hermes system identity
- **Codex**: route bare `codex-auto-review` requests to the Codex provider (#4135)
- **Auth**: do not cool down an account for request-scoped 4xx errors
- **Usage**: improve DeepSeek credit balance display as currency credit instead of 0/total quota bar
- **Model Catalog**: scope synced catalog to gateways and declare vision capabilities for DeepSeek V4.1-Flash IDs

# v0.5.75 (2026-09-10)

## Features
- **Video**: add OpenRouter and Vertex AI (Veo) video generation on `/v1/videos/*` via a provider adapter layer; poll requests resolve their provider from `x-connection-id` or `?provider=`
- **Antigravity**: add weekly quota tracking (Gemini weekly / Claude & GPT weekly) and free-tier handling from `retrieveUserQuotaSummary` (#3892)
- **Codex**: add GPT Image 2.5, Flare and Sunburst image models with multi-image support; add the same ids to the OpenAI catalog
- **Qoder**: surface usage to all clients and stop inlining large attachments — images upload through `/api/v2/image/upload` like qodercli, oversized file blocks become stubs, context tier auto-escalates
- **OpenCode Go**: add newly published models (glm-5.3, kimi-k3, deepseek-flash, longcat-2.0, hy4-preview, hy3 on chat/completions; qwen3.8-max, qwen3.8-flash on `/messages`; grok-4.6, gpt-5.6-luna on Responses) and list `deepseek-v4.1-flash` first in the catalog
- **CLI tools**: group the model selector by provider with full-text search and manual custom model ID entry
- **CodeBuddy-CN**: replace `deepseek-v4-flash` with `deepseek-v4.1-flash`

## Fixes
- **Tools**: scope Claude tool type defaulting to gateways declaring `requireClaudeToolType` — the global default broke Anthropic-compatible endpoints that only accept the legacy typeless tool shape (#3905)
- **Claude**: cap re-anchored `cache_control` at the 4-marker budget so a spent budget no longer 400s and triggers a full combo failover; wrap bare single-object content turns before the mid-conversation-system fold
- **Cline / Airforce**: unwrap the `{"success":true,"data":…}` envelope on non-stream chat completions (#3644); add the live Cline/ClinePass model catalog and refresh Airforce free models
- **Cline**: stop `workos:`-prefixing ClinePass API keys (401 on every request, #2333) and add clinepass token refresh
- **Kiro**: never send a top-level `systemPrompt` (`400 REQUEST_BODY_INVALID`); route requests through current runtime surfaces (#3776)
- **Codex**: strip Unicode-property tool schema patterns the validator rejects (#3922); restore the `Version` header and single-source the CLI version
- **DeepSeek**: keep Anthropic-only tool types when forwarding to `/anthropic/v1/messages`
- **Qoder**: drop the Responses usage plumbing from shared translator/handler code, which changed token accounting for every provider, not just Qoder
- **Antigravity**: normalize contents and handle intermediate tool responses; protect the OAuth token-refresh path from Google anti-abuse rate limits (#3813)
- **Providers**: clear stale connection health state (`modelLock_*`, `backoffLevel`, `rateLimitedUntil`, `errorCode`) when a connection is re-validated (#3810, #3830); remove the duplicate `qwen` provider that shadowed `alims-intl`
- **Video / Vertex**: reject job ids and model ids that would escape the request URL path (SSRF)
- **Usage**: parse the Fable weekly limit from `limits[]` instead of fabricating a row (#3847)
- **Auth**: set a 24h `maxAge` on the dashboard session cookie

# v0.5.69 (2026-09-05)

## Features
- **Codex**: add GPT 6.0 Astra (`gpt-6-astra`) with vision, thinking and search capabilities
- **Usage**: add Claude Fable quota tracker support with weekly window normalization (`weekly fable (7d)`)
- **Dashboard**: group Antigravity Gemini and Claude quotas in Quota Tracker, prune stale hidden keys
- **OpenCode Go**: add `muse-spark-1.3-contributor` model and support parallel tool calls on Responses path (#3819)
- **Providers & Models**: align CodeBuddy-CN catalog/capabilities with server config; add GPT-5.6 Sol, Terra, Luna image aliases on Codex (#3806); refresh Qoder catalog with capability mapping and image pass-through
- **CLI tools**: replace Copilot MITM with VS Code extension setup guide
- **Gemini**: persist and replay `thoughtSignature` scoped by session namespace

## Fixes
- **Claude**: normalize adaptive auto effort (`output_config.effort`) (#3792)
- **Antigravity**: prevent Google anti-abuse rate limits during multi-account refresh (#3813)
- **Anthropic-compatible**: forward Claude beta flags to nodes fronting Anthropic (#3797)
- **Dashboard**: dynamic mode label for local/remote detection (#3801)
- **Codex**: format reset credit API errors cleanly (#3778)
- **Security**: guard cowork MCP tools probe against SSRF (#3783)
- **OpenCode Go**: track OpenCode Go quota (#3791) and send stable session headers (#3800)
- **Logger**: suppress noisy background token refresh logs
- **CLI**: export packed `.tgz` directly into workspace root instead of parent directory

# v0.5.65 (2026-09-03)

## Features
- **Fetch**: add Ollama Cloud web fetch provider
- **Gemini / Antigravity**: add Gemini 3.8 Flash support and bump IDE fingerprint to 2.11.0
- **Claude**: add Claude Fable 5.1 support (adaptive thinking with `output_config.effort`), bump Claude Code fingerprint to 2.1.258 for new-model access
- **Providers**: add client-side status filter (All / Active / Inactive / No connection) on the Providers dashboard; add max height and scroll for connection list
- **Providers & Models**: streamline tokenrouter model catalog down to 22 flagship/newest models and add missing provider icons; refresh Codebuddy-CN catalog (add hy4-preview/hy3/glm-5.3/kimi-k3-1, drop EOL glm-5.0/glm-4.7)
- **Models**: capability toggles (vision, reasoning) when adding custom models with upsert and live caps refresh
- **CLI tools**: support saving and managing custom API key presets
- **Quota**: add usage and rate-limit tracking for Groq via `x-ratelimit-*` headers
- **i18n**: complete Indonesian translation (1391 keys)

## Fixes
- **Security**: close SSRF guard bypasses in `ssrfGuard.js` (alternate IPv6 encodings, hostname trailing dots, wildcard DNS resolution check, safe redirect handling) (#3714)
- **Model markers**: strip the `[1m]` context marker Claude Code appends to model names (`claude-opus-5[1m]`) preventing model resolution failures (#3690)
- **Claude**: drop `server_tool_use` blocks carrying foreign IDs to avoid Anthropic 400 rejections; never anchor cache breakpoints on `defer_loading` tools (#3567)
- **Antigravity**: strike-break optimistic quota readings that keep 429ing by blocking the connection+model pair for 15m after 3 strikes (#3681); preserve client identity on model catalog requests (#3414)
- **Auth**: protect root `/responses` rewrite requiring API key validation in dashboardGuard
- **Chat & Docker**: return 503 Service Unavailable when all credentials are rate-limited; explicitly bundle `node-machine-id` into standalone Docker runtime image
- **OpenCode**: route Muse Spark models to `/zen/v1/responses` and declare vision support; filter inactive free model
- **Kiro**: preserve inline images as OpenAI-compatible `image_url` parts in OpenAI MITM; remove redundant top-level `systemPrompt` from payload
- **Usage**: read Responses-shape `cached_tokens` in `extractUsageFromResponse` for non-streaming traffic
- **Models**: support single model lookup with provider-prefixed IDs (e.g. `cc/claude-sonnet-5`)
- **Translator**: route Gemini thinking through `reasoning_effort` on OpenAI-compatible wire; convert `prefixItems` and ensure array items in Gemini schema sanitizer
- **UI**: apply persisted theme before first paint to prevent flash on reload; translate combo vision adapter label
# v0.6.33 (2026-09-01)

Upstream-sync release: merges upstream v0.5.59 into the fork (72 commits,
v0.5.50 → v0.5.59; the v0.5.51–v0.5.55 cycle was already content-cherry-
picked, v0.5.56–v0.5.59 is net-new). Every fork subsystem is preserved —
v2go/Xray managed pool + rotation + Model Proxy Filter, proxy pools/groups,
DS2API, web-cookie providers, TOTU auto-fetch, MITM, tunnel access — and the
v0.6.32 opencode anti-fingerprint (full official UA + `x-opencode-client:
cli`) is kept on top of upstream's new Responses routing.

## Upstream highlights now in the fork
- **Search**: new `POST /v1/search` providers — Antigravity (Google Search
  grounding on the existing OAuth account pool), Xquik (X search with
  cursor pagination), plus ollama-search / zai-search which borrow a chat
  provider's API key via the new `credentialFallback` registry field.
- **Usage**: Zed plan quota on the dashboard; GLM `CREDIT_LIMIT` +
  multi-interval quota parsing; nested `cached_tokens` preserved in
  canonicalizeUsage; Claude quota calls deduped + cached (120s TTL).
- **Models**: `glm-5.3-flash` (GLM / GLM-CN / opencode-go), DeepSeek V4
  Flash Vision (Exp); model catalog auto-syncs from models.dev in the
  background with snake_case token limits on `/v1/models`.
- **opencode**: muse-spark routed through the Responses API (it 500s on
  chat/completions) with reasoning-effort normalization and xhigh clamping.
- **Antigravity**: quota-aware routing with reset-aware fallback — 409/429
  refreshes live quota for the exact resetAt before locking; generalized
  system-prompt branding rewrites (`ANTIGRAVITY_PROMPT_REWRITES`); Gemini
  3.7 Flash tiers in MITM defaultModels; image size → aspect-ratio model
  suffix.
- **CLI tools**: endpoint presets shared across every tool card; Codex
  config writes the API key where Codex actually reads it (http_headers,
  not auth.json).
- **CLI install**: better-sqlite3 installs without build tools on Node 22+
  (per-platform prebuilds + `--ignore-scripts`).
- **Fixes**: Claude Code session id read from its request header; Cline
  token refresh uses the extension JSON contract; usage recorded when a
  client disconnects on the terminal event + no disconnect log for
  completed Responses calls; Ollama trailing NDJSON line parsed; Kiro
  intercepts `x-amz-target` + mandatory initial-response frame; API-key
  mask clamp for short keys; Material Symbols font reveal wait; connection
  tests time out and guard undefined provider names; search failure locks
  scoped so search cannot take chat offline.

## Merge notes
- Registry renumber: fork providers moved p122–p126 → p124–p128 around
  upstream's new xquik (p122) + ollama-search (p123) slots — 124
  definitions total, 0 duplicate ids.
- `chatCore` `targetFormat` now prefers a source-format-matched transport
  over model-level targetFormat (upstream fix; prevents MiniMax image loss
  through mismatched transports).
- Kept the fork's 30s bounded non-mutating connection-test probes over
  upstream's 15s mutating variant, and the fork's Grok-CLI bulk import
  coexists with TOTU "Lấy acc" on the provider detail page.
- Verification: full-suite pre/post comparison 2442 tests with **0
  pass→fail regressions** (3 golden header tests fixed); providers/alias/
  oauth-urls baselines byte-for-byte equal; `npm run build` clean
  including all fork routes.

# v0.5.59 (2026-08-29)

## Features
- **Search**: new web search providers — Antigravity (Google Search grounding
  on the existing OAuth account pool, citations keyed and merged by URL) and
  Xquik (X search with `x-api-key` auth, cursor pagination, credit-based
  usage), both on `POST /v1/search`. Based on #3437 by @Nautilaceae
- **Search**: ollama-search and zai-search borrow a chat provider's API key
  instead of requiring their own connection, driven by a new
  `credentialFallback` registry field. zai-search later folded into the `glm`
  provider itself so the web search page shows the shared connection
- **Models**: daily background sync of model capabilities from models.dev —
  modalities keyed by model id (majority of sources must declare one),
  context/output limits keyed by provider + model, strictly additive and
  sitting below the hand-written tables. ETag + mtime cache, 60s startup
  delay, `MODEL_CATALOG_SYNC=off` to disable
- **Models**: add GLM-5.3-Flash (1M context, natively multimodal), DeepSeek
  V4 Vision, Grok 4.5/4.6 (500k context); correct glm-4.6v/4.5v video input
  and output limits, backfill glm-4.6v on glm-cn
- **Usage**: show the Zed plan quota on the dashboard — plan, edit
  predictions, hosted model requests and billing-cycle reset; unlimited rows
  render as "N used · Unlimited"
- **Usage**: track GPT-5.3-Codex-Spark quota windows (spark_session /
  spark_weekly) from the Codex usage response (#3431)
- **Antigravity**: quota-aware routing — on 409/429 fetch live quota for the
  exact per-model resetAt and skip only the exhausted account/model pair;
  report the earliest reset when every account is blocked (#3561)
- **Antigravity**: map image `size` to the aspect-ratio model suffix (-WxH);
  add the Gemini 3.7 Flash tiers to MITM defaultModels so they show up in
  the dashboard model-mapping table
- **Dashboard**: bulk import Grok CLI accounts from JSON — paste an array or
  drag-drop multiple .json files, all OAuth connections created in a single
  call, mirroring the codex flow
- **CLI tools**: endpoint presets shared across every tool card through one
  live-resyncing store, instead of per-card localStorage copies that never
  saw each other's saved endpoints
- **Token Saver**: configurable compression timeout (`headroomTimeoutMs`) —
  the fixed 3000 ms made busy machines time out and send inconsistently
  compressed bodies, hurting prompt caching
- **i18n**: pt-BR expanded to 1132 terms

## Fixes
- **Claude Code**: add Claude Fable 5.1 and advertise Claude Code 2.1.258 in
  both the request header and billing identity; use its permanent adaptive-thinking
  mode with `output_config.effort`
- **Stream**: record usage when a client closes on the terminal event — the
  Responses API has no [DONE] sentinel, so codex closed the socket on
  `response.completed` and cancelled the reader before flush() ran its usage
  side effects; the tail now lives in a once-guarded finalizeStream(). Also
  stop logging a disconnect for every completed Responses call
- **Stream**: parse the trailing NDJSON line an Ollama stream leaves behind
  without a closing newline — the final chunk carrying `done_reason` and the
  token counts was dropped
- **Session**: read the Claude Code session id from the
  `x-claude-code-session-id` header — `metadata.user_id` is dropped by
  Responses translation, splitting one conversation across several
  `prompt_cache_key` values and missing the upstream prefix cache
- **Usage**: preserve nested `cached_tokens` — the top-level-only read
  persisted `cached_tokens: 0` for every Responses-format provider (codex,
  grok-cli, …), billing cache hits at the full input rate
- **Usage**: GLM quotas accept CREDIT_LIMIT plans and multi-interval windows
  (5h session / 7d weekly) instead of overwriting a single "session" key
- **Models**: the catalog sync no longer erases its own output — deltas were
  measured against the previous run's writes (the second run cut `providers`
  from 20 entries to 5); one vote per provider in the modality tally, ETag
  restored from file on startup, and the worker thread dropped after the
  bundler rewrote its path into a module-not-found error
- **Executor**: CommandCode returns errors as a `type:"error"` event inside
  an HTTP 200 NDJSON stream — peek the first events before committing, abort
  and return a real 4xx/5xx so combo/account fallback triggers instead of
  streaming the error text as content
- **Search**: scope failure locks on the credential-fallback path — a failing
  search locked `modelLock___all` and took the shared glm key offline for
  chat as well; locks are now attributed to the connection's owner and
  scoped to `websearch:<provider>`
- **Providers**: connection tests get a 15s AbortSignal timeout instead of
  hanging and exhausting the browser socket pool; guard undefined provider
  names on the providers page
- **Antigravity**: sanitize competing-client branding via a config-driven
  rule table (Zed's Claude-agent prompt, opencode → antigravity) — upstream
  answers 429 Quota Exhausted. Applied in the executor so the shared
  openai-to-gemini translator leaves gemini/vertex/zed untouched
- **MiniMax**: preserve images on the sourceFormat-matched OpenAI transport
  — MiniMax-M3 resolved a Claude-shaped body posted to the OpenAI endpoint,
  silently dropping `image_url` blocks (#3418)
- **Claude**: decloak tool names in same-format streaming passthrough —
  OAuth-cloaked names (CLAUDE_TOOL_SUFFIX) leaked to the client and every
  tool call was rejected as unknown
- **Tools**: default a missing `tools[].type` to "custom" on Claude-format
  requests — strict Anthropic-compatible gateways (MiniMax) reject the
  request with 400 otherwise
- **Translator**: zai thinkingFormat sends the top-level `reasoning_effort`
  object GLM-5.2+ requires — every GLM-5.x request ran at the model default
  (max); gated on GLM-5.2+ since older GLM does not read it (#2721)
- **RTK**: system prompt injection matches each target wire format
  (Chat/Responses/Claude/Gemini/Kiro) and is exact-idempotent across retries,
  so distinct prompts sharing a long prefix are no longer collapsed (#3202).
  Also set the diagnostic before the silent null return on Responses
  translation failure so the panel is no longer blank
- **OpenCode**: route muse-spark through /zen/v1/responses (it 500s on
  chat/completions), normalizing the Chat fields the Responses API rejects
  and clamping max/ultra effort to xhigh
- **CLI**: install better-sqlite3 without build tools on Node 22+ (N-API
  13.0.3 ships per-platform prebuilds, `--ignore-scripts` skips the implicit
  node-gyp build); Node < 22 stays on 12.6.2, working installs untouched
- **CLI tools**: send the API key Codex actually reads —
  `[model_providers.9router.http_headers]` instead of auth.json (which left
  every request 401 and clobbered an existing ChatGPT login); subagent model
  moved to `agents.default_subagent_model`
- **OAuth**: refresh Cline tokens with the extension JSON contract
- **Dashboard**: clamp the API key mask length — keys shorter than 8 chars
  threw RangeError and crashed the media-provider detail page
- **UI**: wait for the Material Symbols font itself before revealing icons —
  `document.fonts.ready` resolved before the 4MB woff2 even started loading,
  leaving icons blank until a second load

# v0.6.32 (2026-08-25)

Anti-fingerprint release for the opencode (zen) provider: outbound requests
now carry the exact official opencode CLI request fingerprint, so upstream
can no longer distinguish 9router traffic from the real client.

## Fixes
- **opencode (zen) 503 "Endpoint is unavailable" for some users**: the
  executor sent a bare `opencode` User-Agent and defaulted
  `x-opencode-client` to `desktop`, while the real opencode CLI (1.18.22)
  sends the full ai-sdk/runtime UA string and `cli`. Requests that didn't
  look like the official client were intermittently rejected with
  `503 {"error":{"type":"server_error","message":"Error from provider
  (Console): Upstream request failed: Endpoint is unavailable."}}` — hit
  some users/IPs and not others, which made it look like a proxy problem
  (the v2go managed pool kept rotating exit IPs in response without ever
  fixing it). The executor now sends the captured official fingerprint
  (`opencode/1.18.22 ai-sdk/provider-utils/4.0.23 runtime/bun/1.3.14`)
  and defaults `x-opencode-client` to `cli`. Downstream client headers
  (`User-Agent`, `x-opencode-*`) still pass through unchanged when the
  request itself carries them.

# v0.6.31 (2026-08-21)

Model-compatibility release for the Model Proxy Filter and provider
validation: every probe payload is now model-agnostic (no more hardcoded
max_tokens: 1) and every probe is time-bounded, so a model that enforces
its own token minimum — or one that generates slowly — can no longer fail
every Xray config or hang a worker/UI request.

## Fixes
- **Model Proxy Filter failed every config for models with upstream
  token minimums**: the filter probe hardcoded `max_tokens: 1`, and
  upstreams enforce different floors (opencode's
  muse-spark-1.2-contributor-free rejects anything under 16 with HTTP
  400 — verified live: 2/4/8 → 400, 16/32/omitted → 200). Every config
  then "failed" identically regardless of proxy quality, and with
  "Delete failures" enabled the prune step permanently deleted healthy
  configs. The probe body now lives in one shared builder
  (src/lib/xray/modelProbe.js) with max_tokens omitted: each upstream
  applies its own default, and target-format translators inject one
  where the format requires it (openai→claude/commandcode:
  DEFAULT_MAX_TOKENS; openai→gemini: optional field omitted). Bonus:
  OpenAI reasoning models (o-series) that reject `max_tokens` outright
  now probe correctly too.
- **Provider/node validation had the same latent bug** (23 sites across
  providers/validate, provider-nodes/validate, and the per-connection
  test utils): openai-format probes omit max_tokens; claude-format
  probes (/v1/messages, where the field is required) use 64 to clear
  gateway minimums. The provider-nodes chat fallback was the real
  user-facing case — it judges validity via `chatRes.ok`, so a min-cap
  400 meant a working node tested as INVALID.
- **Model filter probes could hang a worker indefinitely**: the filter's
  timeoutMs was never applied to the actual chat request, so a
  slow-generating model held the worker until the upstream gave up.
  Both probe paths (spawn mode and api mode) are now wrapped in
  withProbeTimeout(): on timeout the config is marked failed with
  "Probe timed out after Xms" (visible in the results table) and the
  worker moves on; spawn mode kills its temp xray, tearing down the
  abandoned fetch.
- **Validation probes are now time-bounded (30s)**: dropping the token
  cap means probes wait for a full completion, so the edited validation
  fetches carry AbortSignal.timeout(30000) (default added to the
  connection-proxy fetch helper), preventing a slow model from hanging
  the interactive "test connection" request for minutes.

## Chores
- Regression tests for the probe payload (asserts no token caps are
  reintroduced) and the timeout helper (resolve, hang, late-rejection
  safety, early-failure propagation, pass-through mode).
- GitNexus impact/detect-changes run before each edit batch; code
  review verified no verdict-logic changes in any validation site.

# v0.6.30 (2026-08-19)

i18n compliance release for the v0.6.29 provider pack: the TOTU
auto-fetch UI now follows the translation pipeline (English source
keys + 34 locale dictionaries), a modal settings bug is fixed, and the
provider detail page is lint-clean.

## Fixes
- **TOTU auto-fetch UI broke the i18n convention**: three Vietnamese
  source strings ("Lấy acc" buttons, modal title, "Lấy acc ngay") were
  hardcoded, so English and the other locales saw Vietnamese forever,
  and the modal wrapped none of its strings in translate(). All strings
  are now English keys passed through translate(); Vietnamese keeps the
  "Lấy acc" branding via dictionary translations ("Get accounts" →
  "Lấy acc"), every other locale falls back to English.
- **New keys translated across all 34 locales**: the 20 auto-fetch
  keys are present in every locale file (vi, zh-CN and the remaining 32
  added in this release; verified 100% key coverage).
- **Modal never loaded saved settings**: handleOpen was dead code
  (never invoked), so the auto-fetch toggle always showed OFF even when
  the scheduler was enabled. Settings now load each time the modal
  opens (useEffect on isOpen with a cancellation guard).
- **Server-side usage messages embedded Vietnamese**: the NewAPI
  balance messages mixed "Lấy acc" into English text shown to all
  locales; now pure English ("use the account auto-fetch…").
- **Translatable quota notices**: quota.message (usage dashboard) and
  provider notice.text / "Get API Key" / "Sign up / Learn more"
  (provider detail page) now pass through translate() at render time.

## Chores
- Resolved the three remaining react-hooks/set-state-in-effect lint
  errors in the provider detail page: the mount-fetch effect gets a
  scoped disable with rationale (false positive — the fetchers only
  setState after await, same convention as the media-providers pages);
  the cursor live-models reset became a render-time derivation; the
  selection prune now uses the React-docs render-phase adjustment
  pattern.

# v0.6.29 (2026-08-19)

Provider pack: two new API-key providers (OrcaRouter, TOTU AI), a TOTU
account auto-fetch ("Lấy acc"), per-account $ balance for the NewAPI
gateways, and tokenrouter free-model suggestions that actually work.

## Features
- **OrcaRouter provider (orcarouter.ai)**: new API-key provider with a
  thin executor that parses `Retry-After` / `x-ratelimit-reset-after`
  on 429 into a precise `resetsAtMs` cooldown instead of the default
  guess; generic-OpenAI suggested-models filter; connection test; the
  per-workspace rate-limit caveat surfaced in the provider notice.
- **TOTU AI provider**: OpenAI-compatible NewAPI gateway (category
  `apikey`), 3-model seed, embedding + image config, model listing via
  the public pricing endpoint, connection test. No `thinkingConfig`
  (TOTU reasoning conventions unverified).
- **TOTU auto-fetch ("Lấy acc")**: one button creates fresh TOTU
  accounts end-to-end — disposable mail.tm mailbox, email-OTP capture,
  register, login, mint an `sk-` key — and saves each as a connection
  with `testStatus: active`. Per-account error isolation, email dedup,
  and an optional scheduler (default off; manual / 15 / 30 / 60 min).
  The dashboard login token is stored server-side only, outside
  `SAFE_PSD_FIELDS`, so it never reaches the browser.
- **Per-account $ balance for NewAPI gateways**: tokenrouter and totu-ai
  query `GET /api/user/self` with the stored dashboard login token
  (never the sk- inference key) and convert NewAPI quota units to USD
  (tokenrouter price 7, totu 0.5, quota_per_unit 500000). 401/403 maps
  to a clear "re-add the account" message; orcarouter has no balance
  API and says so instead of fabricating numbers.

## Fixes
- **tokenrouter "Suggested free models" was empty**: the modelsFetcher
  pointed at `/v1/models`, which 401s unauthenticated; it now reads the
  public pricing endpoint and keeps only `model_ratio === 0` models.
  Seed trimmed from 120 to 6 — the 3 verified-real free ids plus 3
  paid — and the stale fake-free `moonshotai/kimi-k3-free` removed.
  Other ids still route fine via `passthroughModels`.
- **`undici` was an undeclared dependency** (imported at module scope by
  `open-sse/translator/concerns/image.js` since the upstream v0.5.2
  migration): test suites reaching the claude-to-openai translator chain
  failed to load with `Cannot find package 'undici'` wherever no
  ambient copy existed, and the SSRF-pinned image-fetch path silently
  degraded. Now declared (`^7.29.0`) and copied into the Docker runner
  image alongside the node-forge / sql.js precedent.

## Chores
- Provider/alias regression baselines regenerated for totu-ai
  (post-merge of PRs #7–#10).

# v0.6.28 (2026-08-18)

Dashboard hotfix: the "Usage by API Key" table on /dashboard/usage was
wrong in every period, each period in its own way.

## Fixes
- **All keys collapsed into one row in Today/24h**: API keys are
  `sk-{machineId}-{keyId}-{crc}`, so every key on one machine shares the
  same first 8 characters — and the Today/24h aggregation used exactly
  those 8 masked chars as the row key. Every request from every key
  merged into a single row attributed to whichever key happened to be
  seen first; the other keys simply vanished from the table. Rows are
  now keyed by the full raw key internally and by a per-key SHA-256
  fingerprint in the response, so each key keeps its own numbers.
- **Deleted keys merged into one anonymous row in 7d/30d/60d**: once a
  key was removed from the key manager, its display name fell back to
  the first 8 chars + "..." — identical for every deleted key — and the
  UI groups rows by name, so all deleted keys' usage piled into a
  single row. The fallback name now includes the key tail (e.g.
  `sk-machi…beef01`), unique per key.
- **Local (no-key) usage showed the wrong model in Today/24h**: all
  no-key requests were forced into one row that inherited the model of
  the first request seen; each model now gets its own row, matching the
  daily-summary path.
- **Raw API keys leaked in the /api/usage/stats response**: the
  daily-summary path used `rawKey|model|provider` as JSON property
  names, shipping full plaintext keys to the browser. Property names
  are now fingerprint-based.
- **lastUsed never sharpened for no-key rows**: the timestamp overlay
  looked up `"local-no-key"` while daily rows are keyed
  `local-no-key|model|provider`; the overlay now builds the same key.

No data migration needed: stored daily aggregates were already keyed by
the full raw key, so historical per-key numbers render correctly as
soon as the dashboard reloads. Regression tests in
`tests/unit/usage-by-api-key.test.js`.

# v0.6.27 (2026-08-15)

Hotfix for the flaky-node rotation introduced in v0.6.26: it never fired
for its primary target.

## Fixes
- **Mid-stream aborts never reached the flaky-node counter**: `TypeError:
  terminated` errors carry NO http status — the response already started
  (200) when the stream died — so they never satisfied the `rotatable`
  gate the rolling counter was nested under. Live logs confirmed it:
  three `terminated` errors within 30 seconds across two nodes, zero
  rotations, users stuck until the flaky node recovered on its own (or
  didn't). The counter now lives in its own status-agnostic block that
  runs for every managed-pool connection-level failure; the old
  classification branch keeps only the two signals that belong there
  (retries exhausted with the SOCKS port open, and the port down with no
  rotation in flight). The rotation module's adaptive cooldown bypass
  covers the case where the flaky node was itself just rotated to.

# v0.6.26 (2026-08-15)

v2go rotation intelligence: flaky nodes, edge-banned exit IPs, and
public/no-auth traffic all rotate away automatically now, with a
full error taxonomy deciding when switching IP helps and when it
just wastes a node.

## Fixes
- **Flaky nodes no longer pin the pool**: a node that INTERMITTENTLY
  drops streams (xray `websocket: failed to dial ... EOF`, mid-body
  `TypeError: terminated`) never looked dead — requests between the
  drops succeed — so the pool stayed pinned to it indefinitely.
  Connection-level failures on the managed pool are now tracked in a
  rolling 5-minute window (interleaved successes do not reset it) and
  the 3rd failure triggers a managed rotation to a healthy node. This
  joins the two existing escape hatches: retries exhausted with the
  SOCKS port open (dead outbound) and the port down with no rotation
  in flight (instance gone).

## Added
- **Edge-banned exit IPs rotate + quarantine**: a 403 Cloudflare block
  page (Error 1034 "Edge IP Restricted", 1006/1007/1008 "Your IP
  address has been banned", 1020 firewall rules) means the exit IP is
  banned at the edge — every request through it fails identically
  regardless of account. These are now classified proxy-rotatable
  (previously a plain 403 was treated as an account problem: the
  account got marked unavailable while the banned IP stayed active).
  Hard bans rotate immediately, cool group entries for 1h, and mark
  the config's model-filter row `ok=0` so future rotations skip the
  node until the next filter run re-validates it — a quarantine, not
  removal, since edge bans are usually temporary. Cloudflare 1015
  ("You are being rate limited") is a short per-IP edge window and
  rotates with the normal 60s rate-limit cooldown, no quarantine.
  Classification is signature-driven (block-page text), and the
  taxonomy was verified with a 14-case unit check: auth 403/401, S3
  AccessDenied, and CF 1010 (browser-signature) correctly stay
  non-rotatable for authenticated accounts.
- **Aggressive rotation for public/no-auth connections**: a no-auth
  connection (opencode free, mimo-free — the truly credential-free
  providers) has no account to protect, and edge/bot blocks can
  masquerade as 401/402/403. When such a connection rides a proxy
  pool, ANY http error except the request-shape-deterministic ones
  (400/404/405/413/422) now triggers rotation. Authenticated
  connections keep the conservative taxonomy — their 401/402 are
  genuinely credential/billing problems.

# v0.6.25 (2026-08-15)

v2go resilience: a dead xray outbound can no longer wedge the managed pool
— real traffic, the pool Test button, and manual health checks all
trigger auto-rotation now, and probes run on the shared SOCKS dispatcher.

## Fixes
- **Dead v2go node wedged the managed pool forever**: a node that died
  outside a rotation (xray process up, SOCKS port accepting, outbound
  unable to reach anything) produced connection-level "fetch failed"
  errors, which the chat loop deliberately classified as rotation-
  teardown noise — two bounded retries through the same dead node, then
  nothing. Health checks only run manually, so nothing ever rotated
  (observed as 45+ minutes of 502s after a boot-time node death). The
  chat loop now distinguishes teardown noise from a genuinely dead
  outbound: when the managed-connection retries are exhausted while the
  SOCKS port stayed open — or the port never came back with no rotation
  in flight to blame — it fires a managed rotation to a healthy node
  (`triggerManagedRotationOnProxyError`; its in-flight + cooldown guards
  keep this safe to call per request).
- **Testing the managed pool was passive and harmful**: POST
  `/api/proxy-pools/v2go-xray-managed/test` only probed and recorded the
  result — and a failure deactivated the pool, silently cutting bound
  connections over to DIRECT (an IP leak under strictProxy intent). The
  managed pool's lifecycle now belongs solely to the xray manager: a
  failed test keeps the pool active, appends an actionable hint to the
  recorded error ("auto-rotation triggered; re-test in a few seconds"),
  and kicks a debounced background `runHealthCheck` which blue-green
  switches to a healthy node when Auto-rotate is enabled. Non-managed
  pools keep the previous active/inactive-on-test behaviour.
- **xray probes used undici's experimental SOCKS5 support**: the latency
  / exit-IP probes in `tester.js` still went through `ProxyAgent` with a
  `socks5://` URI — experimental, unreliable for https targets, and the
  source of the boot-time `ExperimentalWarning: SOCKS5 proxy support is
  experimental`. Probes now use the shared SOCKS dispatcher
  (`socksDispatcher.js`), matching the pool-test and runtime fetch
  paths.

## Chores
- Removed one-off Gemini Web integration scripts, an obsolete ds2api
  plan, and a stale `.bak` file from the repo.

# v0.6.24 (2026-08-14)

Proxy-pool editing overhaul: proxyxoay.org pool edits now actually save,
a free-form rotation interval, and SOCKS proxies finally work in pool
tests and proxied fetches.

## Fixes
- **proxyxoay pool edits were silently ignored**: proxyxoay pools are
  stored as groups (`isGroup:true`), but the dashboard's save handler
  checked the generic group branch first, so every edit sent
  group-shaped fields and dropped `liveMinutes`, `keys`, `protocol`,
  `autoRotate` and `forwardEnabled` entirely — changing the rotation
  interval (or any provider field) did nothing. The branches are
  reordered so the proxyxoay branch wins, surviving keys are re-sent
  with their ids, and the PUT handler now detects proxyxoay by the
  post-update type so manager-owned entries pass through verbatim and
  keep their live `_px` state instead of being wiped and re-fetched
  against the provider rate-limit. Converting a pool away from
  proxyxoay now stops its rotation timers and forwarding servers, and
  the pool-type selector no longer highlights both "group" and
  "proxyxoay" when editing.
- **SOCKS proxies failed pool tests and proxied fetches** (e.g. the v2go
  xray pool `socks://127.0.0.1:10808`): undici's `ProxyAgent` speaks HTTP
  CONNECT only, so it sent an HTTP CONNECT line to the SOCKS server,
  which dropped the connection mid-TLS-handshake ("Client network socket
  disconnected before secure TLS connection was established",
  `ECONNRESET`). A shared SOCKS-capable dispatcher
  (`src/lib/network/socksDispatcher.js`, socks4/4a/5/5h with optional
  user/pass) tunnels each origin connection through the proxy and
  performs the TLS upgrade itself for https targets; both `testProxyUrl`
  and `proxyFetch`'s dispatcher cache now route socks:// URLs through it
  (http(s) proxies keep using `ProxyAgent`). Verified end-to-end against
  a local SOCKS5 server (https + http + pooled connections + dead-proxy
  error path).

## Added
- **Custom proxyxoay rotation interval (1–60 min)**: the rotation
  interval is now a free-form input instead of a fixed 1–5 dropdown,
  snapped to 1–60 on blur, with the clamp widened consistently across
  the UI, POST/PUT routes and the provider client. The provider doesn't
  document a hard `live` maximum; rotation scheduling already follows
  the `time_die` it returns, so a provider-side cap degrades gracefully.
- `socks@^2.8.9` as an explicit dependency (was already in the tree
  transitively via `socks-proxy-agent`).

# v0.6.23 (2026-08-14)

XRAY managed-pool rotation overhaul: zero-downtime blue-green outbound
switching, exit-IP-aware candidate selection, and collision-free model-filter
port allocation.

## Fixes
- **Zero-downtime managed-pool rotation (blue-green)**: `switchConfig` no
  longer kills the active xray before respawning it on the same port — that
  tore down the shared SOCKS port for 8-15s on every 429-triggered rotation
  and destroyed every in-flight stream with `TypeError: terminated` (request
  durations of 19-23s were dying mid-response). The switch now spawns the
  NEXT instance on a fresh ephemeral port pair (53108+, disjoint from the
  model-test range), races port-readiness against early exit (the fixed 8s
  startup gate is gone), health-probes the candidate through its own port,
  and only then atomically repoints the managed pool (`proxyUrl` → new SOCKS
  port, PID file, DB selection). A failed candidate is killed while the OLD
  instance keeps serving — the pool is never pointed at an unverified
  outbound. The retired instance drains in-flight requests for 90s
  (`NINEROUTER_XRAY_DRAIN_MS`, capped at 3 concurrent retirees) before being
  terminated.
- **Rotation amplification loop**: connection-level failures (SOCKS port
  down, `terminated` streams) were classified as rotatable 502s, so each
  rotation's teardown spawned new 502s that triggered yet another rotation.
  The chat loop now skips managed-pool rotation for connection failures
  (they are handled by the bounded same-account retry), and
  `CONNECTION_FAILURE_RE` additionally recognizes undici's `terminated`
  mid-body abort.
- **Rotation no longer swaps to the same exit IP**: a per-IP rate limit
  can't be dodged by switching to a node that egresses from the same IP.
  Rotation now collects the active config's exit IPs (generic probe result +
  model-specific filter row), skips candidates with a matching cached exit
  IP, and live-verifies the winner's exit IP after the swap
  (`switchConfig({ avoidExitIps })`, rejecting with `SAME_EXIT_IP`). When
  every candidate shares the active IP, rotation aborts with
  `no-distinct-exit-ip-candidate` instead of thrashing through the pool.
- **Model-filter "bind: address already in use" false negatives**: temp
  probes released their port reservation while the async kill was still in
  flight, so the next probe could re-pick a port whose socket was still
  open; xray failed to start, and after a 4.5s wait the config was recorded
  FAILED in the filter cache even though the proxy was fine. Ports are now
  pre-flight bind-checked before spawn, stay reserved until the listener is
  confirmed gone, and a "port did not open" failure retries once on a fresh
  port before failing. The per-row Test button uses the same allocator
  instead of an uncoordinated random pick.
- **Active SOCKS port resolution**: after a blue-green switch the live
  instance no longer sits on the configured port (10808 is now only the
  cold-start port). `startXrayService` (idempotent start),
  `runHealthCheck`, and the chat-loop connection retry all resolve the real
  port from in-memory state → the managed pool's `proxyUrl` (survives HMR /
  module-state resets) → settings, so an idempotent start can no longer
  overwrite the pool URL with a stale port.
- **Hygiene for retired instances**: `stopXrayService` now terminates
  blue-green retirees immediately, and the boot reaper kills orphaned
  draining instances listed in `xray.pid.draining` (guarded against PID
  reuse via a `/proc/<pid>/cmdline` xray check on POSIX).

## Added
- `NINEROUTER_XRAY_DRAIN_MS` env knob (default 90000) for the blue-green
  drain window.
- `switchConfig(configId, { avoidExitIps })` option plus `HEALTH_FAILED` /
  `SAME_EXIT_IP` error codes, so rotation candidates are verified reachable
  AND IP-distinct before traffic moves.
- Draining-instance registry (`xray.pid.draining`) with boot-time cleanup.
- Unit tests for exit-IP candidate ordering, same-IP abort, and
  connection-failure (`terminated`) classification
  (`tests/unit/xray-managed-rotation-exitip.test.js`).

# v0.6.22 (2026-08-14)

Upstream `decolua/9router` v0.5.55 migration (26 upstream commits; upstream
README changes intentionally not taken).

## Added
- **SAML 2.0 SSO (native)**: dashboard login now supports SAML alongside OIDC
  and password — AuthnRequest generation, ACS assertion handling, SP metadata
  export, admin config test, replay-protected via a `saml_state` cookie matched
  against `InResponseTo`.
- **Alibaba Token Plan provider** (`alitp-intl`, `token-plan.ap-southeast-1`):
  the fourth Alibaba key type — Singapore region, OpenAI-compatible transport.
- **Fish Audio TTS provider**: model id travels in an HTTP `model` header,
  voice is a `reference_id` (preset or cloned voice model).
- **Kimchi dual auth**: Kimchi now accepts API keys as well as OAuth
  (`authModes: ["oauth", "apikey"]`), with a working Test Connection for both
  modes.
- **Gemini 3.7 Flash on Antigravity**: high/medium/low tiered variants, also
  registered in the Gemini registry, with pricing and quota tracking.
- **`glm-5.3`** added to GLM Coding and GLM (China) registries.
- **Claude usage quota**: dedup + cache Claude quota calls (120s TTL keyed by
  access token, in-flight promise dedup, last-good read on soft failure) so
  multiple open tabs stop tripping 429; the manual refresh button sends
  `force=1` to bypass the cache.

## Fixes
- **Claude passthrough cache anchoring** (upstream): the client's own
  `cache_control` markers point at pre-normalization offsets, so the tail was
  re-cached every request. Cache breakpoints are now re-anchored on the final
  body — last system block and last tool pinned at 1h TTL, last assistant turn
  at 5m — and mid-conversation system messages are folded into the neighbouring
  user turn instead of hoisted into `body.system` (hoisting invalidated the
  prefix cache every request).
- **opencode (zen) official client fingerprint** — replaced our v0.6.20
  workaround with the upstream implementation: session id now resolves
  conversation-stable via `resolveSessionId` (client session → assistant-text
  hash → connection) normalized into opencode `ses_` format to preserve prompt
  caching, and a downstream opencode client's headers are forwarded as-is
  instead of being regenerated per request.
- **Kiro**: intercept chat via `x-amz-target` (Kiro IDE 1.0.228+ moved
  `GenerateAssistantResponse` to `POST /` + header, bypassing MITM); emit the
  now-mandatory initial-response frame; map the `auto` model slot; report real
  output tokens and stop discarding usable turns.
- **Antigravity**: read Gemini `usageMetadata` out of the antigravity
  `{ response }` envelope — every non-streaming request previously logged
  `IN 0 | OUT 0`. Also strip competitive system prompts (Zed IDE's
  Claude-agent prompt) that Antigravity flags with 429 Quota Exhausted.
- **Qoder**: detect billing blocks at stream start and return a synthetic 403
  so combo/account fallback triggers instead of leaking the error into chat.
- **OpenAI Responses**: don't close the message on an empty `tool_calls`
  array; preserve `prompt_cache_key` when converting chat to responses.
- **Vision Adapter**: detect images from Hermes and attachment payloads
  (`images[]`, `experimental_attachments`, message-level
  `image_url`/`audio_url`, inline `data:` URIs) so the auto-switch fires for
  Hermes/Ollama/Vercel AI SDK shapes.
- **Fusion combos**: strip `stream_options` from the panel fan-out (avoids a
  DeepSeek 400); model-test probe budget raised to 1024 with a soft-pass for
  reasoning-only responses (llm7 added to provider test support).
- **`/v1/models`**: expose snake_case token limits.
- **Hermes**: add the `api_key` parameter to the model block in YAML config.
- **Docker**: ship `sql.js`'s `dist/sql-wasm.wasm` in the image so the pure-JS
  DB fallback can start when no native driver is available.

## Security
- **Trusted-peer proof for `x-9r-real-ip`** (upstream GHSA-pjm4-8fpg-f9p6):
  the real-IP header and the Host fallback were trusted from client-controlled
  input whenever `custom-server.js` was not in the request path, letting a
  remote caller pose as local to skip API-key auth and reach local-only routes
  (`/api/mcp/*`, `/api/tunnel/enable`, `/api/auth/reset-password`). The server
  now stamps a per-process `x-9r-peer-token` on every request it sanitizes and
  only trusts `x-9r-real-ip` behind that proof — falling back to Host in
  development and failing closed in production. `npm start` / `start:bun` now
  route through `custom-server.js`. Fork tunnel/LAN-dashboard access paths are
  preserved on top of the hardened loopback check.
- **Search SSRF guard**: `resolveBaseUrl()` rejects client-supplied
  non-public baseUrls on `/v1/search`.
- **Login**: fresh-install remote login with the default password returns 403
  without issuing a JWT.
- **Usage**: `/api/usage/request-details` redacts request/response payloads.

## Tests
- Golden URL/header snapshot regenerated: upstream v0.5.55 entries (incl.
  Kimchi dual-auth) plus fork providers (tokenrouter, ds2api, gemini-web,
  genspark-web, kimi-coding) — fixes 3 pre-existing golden failures.
- `translator-helpers-edge` updated to the new system-message folding
  behavior.

# v0.5.55 (2026-08-14)

## Features
- **Auth**: native SAML 2.0 SSO alongside OIDC — AuthnRequest generation, ACS
  assertion handling, SP metadata export, admin config test, replay-protected
  via a `saml_state` cookie matched against `InResponseTo`
- **Providers**: add Alibaba Token Plan (`token-plan.ap-southeast-1`) — the
  fourth Alibaba key type, Singapore-only and OpenAI-compatible transport only
- **Providers**: add `glm-5.3` to GLM Coding and GLM (China)
- **Providers**: Kimchi accepts API keys as well as OAuth (dual auth), with a
  working Test Connection for both modes
- **Antigravity**: add Gemini 3.7 Flash and its tiered high/medium/low variants
  (also in the Gemini registry) with pricing and quota tracking
- **TTS**: add Fish Audio — model id travels in an HTTP `model` header, voice
  is a `reference_id` (preset or cloned voice model)
- **OpenCode-Go**: route by request format via declared transports instead of
  forcing every client into `/messages` — Codex/OpenAI clients no longer pay a
  lossy Responses→OpenAI→Claude double translation. Per-model `supportedFormats`
  guard; the bespoke executor is gone (its shared `_lastModel` cache could cross
  auth headers between concurrent requests)
- **Usage**: dedup + cache Claude quota calls (120s TTL keyed by access token,
  in-flight promise dedup, last-good read on soft failure) to stop multiple
  tabs tripping 429; manual refresh (↻) sends `force=1` to bypass the cache

## Fixes
- **Docker**: ship `sql.js` in the image so the pure-JS DB fallback can start —
  file tracing carried the package's JS without `dist/sql-wasm.wasm`, so a
  container with no native driver aborted with ENOENT and never got a database
  (#3248)
- **Usage**: read Gemini `usageMetadata` out of the antigravity `{ response }`
  envelope — every non-streaming antigravity request logged `IN 0 | OUT 0`
  (#3260)
- **Claude**: re-anchor passthrough cache breakpoints — the client's own
  `cache_control` markers point at pre-normalization offsets, so the tail was
  re-cached every request. Last system block and last tool pinned at 1h TTL,
  last assistant turn at 5m, mid-conversation system messages folded into the
  neighbouring user turn instead of hoisted into `body.system`
- **Combos**: detect images from Hermes and attachment payloads (`images[]`,
  `experimental_attachments`, message-level `image_url`/`audio_url`, inline
  `data:` URIs) so the Vision Adapter auto-switch fires for Hermes/Ollama/
  Vercel AI SDK shapes
- **Kiro**: intercept chat via `x-amz-target` — Kiro IDE 1.0.228+ moved
  `GenerateAssistantResponse` to `POST /` + header, bypassing MITM. Also emit
  the now-mandatory initial-response frame and map the `auto` model slot
- **Kiro**: report real output tokens and stop discarding usable turns
- **Qoder**: detect billing blocks at stream start and return a synthetic 403
  so combo/account fallback triggers instead of leaking the error into chat
- **Antigravity**: strip competitive system prompts (Zed IDE's Claude-agent
  prompt) that Antigravity flags with a 429 Quota Exhausted
- **OpenCode**: send the official client fingerprint on free-tier requests so
  the Console stops classifying traffic as unidentified and rate-limiting it;
  session id resolves conversation-stable to preserve prompt caching
- **Responses**: don't close the message on an empty `tool_calls` array — some
  providers attach one to every chunk, and the truthy check ended the message
  on the first content token (#3234)
- **Translator**: preserve `prompt_cache_key` when converting chat to responses
- **Models**: expose snake_case token limits on `/v1/models`
- **Combos**: strip `stream_options` from the Fusion panel fan-out to avoid a
  DeepSeek 400 (#3024); raise the dashboard model-test probe budget to 1024 and
  soft-pass reasoning-only responses (#3010)
- **Headroom**: the toggle reflects the `headroomEnabled` setting even when the
  proxy is down — it previously showed OFF while the engine kept calling
  `/v1/compress`; proxy status stays visible via the status chip
- **Hermes**: add the `api_key` parameter to the model block in YAML config
- **Providers**: add llm7 to provider test support

## Docs
- **i18n**: add Spanish, French, and Brazilian Portuguese README translations

## Security
- **Real IP**: `x-9r-real-ip` and the Host fallback were trusted from
  client-controlled headers whenever `custom-server.js` was not in the request
  path (`npm run start`, `start:bun`), letting a remote caller pose as local to
  skip API key auth and reach `LOCAL_ONLY_PATHS` (`/api/mcp/*`,
  `/api/tunnel/enable`, `/api/auth/reset-password`). The server now stamps a
  per-process `x-9r-peer-token` on every request it sanitizes and only trusts
  `x-9r-real-ip` behind it — falling back to Host in development and failing
  closed in production (GHSA-pjm4-8fpg-f9p6). Also fixes IPv6 loopback
  detection (`::1`, `::ffff:127.0.0.1`) and routes `npm run start` /
  `start:bun` through `custom-server.js`
- **Search**: `resolveBaseUrl()` rejects client-supplied non-public baseUrls
  (SSRF guard on `/v1/search`)
- **Login**: fresh-install remote login with the default password returns 403
  without issuing a JWT
- **Usage**: `/api/usage/request-details` redacts request/response payloads

# v0.6.21 (2026-08-14)

## Added
- **opencode-go — usage metering on the dashboard**: OpenCode Go meters three
  plan windows (rolling / weekly / monthly) at `GET /zen/go/v1/usage`, taking
  the same `sk-...` key chat uses. The new usage handler renders all three on
  the `/usage` page. `percent` is percent **used** (a depleted window reads
  100, not 0); a window counts as blocked on **either** signal
  (`status: "rate-limited"` or percent at 100), so an upstream that renames the
  status string still reports the window as blocked; and a reset time is only
  surfaced for a window that is blocked or partly used — an untouched window's
  `resetsAt` is a moving projection, not a deadline. `monthly` is a rolling
  ~30 day window, not a calendar month.
- **opencode-go — endpoint routing by client request format**: the provider now
  declares multi-endpoint `transports` (openai / claude / openai-responses) so
  the endpoint is picked by the **client's request format** — Claude Code hits
  `/messages` (native, thinking block preserved), Codex hits `/responses`,
  OpenAI clients hit `/chat/completions` — instead of force-translating every
  request through the Claude pivot (two hops, with thinking/tool_id loss). A
  per-model `supportedFormats` guard keeps models on the endpoints they
  actually support: kimi/glm/mimo only do `/chat/completions`, MiniMax/Qwen
  add `/messages`, DeepSeek adds `/responses`. The bespoke `OpenCodeGoExecutor`
  is gone — routing now flows through `DefaultExecutor` + the registry, like
  every other multi-endpoint provider.

## Fixes
- **opencode-go — spent plan reported as "Invalid API key"**: the key test
  probed a chat completion and treated 401/403 as a bad key, but a key whose
  plan window is spent answers 401 on chat while `/usage` answers 200 — so the
  dashboard called a working, self-recovering key invalid. Both test paths now
  probe `/usage` (accurate, costs no tokens, no `getDefaultModel` dependency).
  As a fallback, `401 {"error":{"type":"CreditsError"}}` is still treated as a
  valid-but-spent key, while `AuthError` remains invalid — the two share a
  status code and only `error.type` separates them.

# v0.6.20 (2026-08-14)

## Fixes
- **opencode (zen) free models — 429 `FreeUsageLimitError`**: opencode.ai now
  classifies requests as anonymous unless they carry the same client-fingerprint
  headers the official opencode CLI sends. 9router only sent
  `x-opencode-client: desktop` (no session/request id, no project, no
  `User-Agent`), so free-tier requests (`oc/...` models) were throttled with
  `429 FreeUsageLimitError` after a few calls per day even when quota was
  available — even though direct opencode CLI usage on the same IP worked fine.
  `OpenCodeExecutor.buildHeaders()` now also sends:
  - `x-opencode-session` / `x-opencode-request` — freshly generated `ses_` /
    `req_` ids per request (24 random alphanumerics)
  - `x-opencode-project: /opencode`
  - `User-Agent: opencode/latest/1.18.18/cli` (required — without it `429`
    still occurs; `desktop` remains a valid `x-opencode-client` value)

# v0.6.19 (2026-08-13)

## Added
- **proxyxoay.org rotating-proxy provider**: a new pool type `proxyxoay` on the
  Proxy Pools page. Paste one or more API keys (bulk-add, one per line); each
  key becomes a rotating residential/4G proxy and the pool rotates across all
  keys using the existing rotation modes (on-error / round-robin / random). The
  manager polls `api.proxyxoay.org/api/key_xoay.php` shortly before each key's
  `time_die` to keep its IP fresh, displays carrier (`nha_mang`), location
  (`vi_tri`), exit IP and live countdowns, and honors the provider rate-limit
  (`next_allowed_in_seconds`) on manual rotation. Provider calls go through the
  global outbound proxy so the dashboard can reach proxyxoay even when itself
  proxied. Per-key "Rotate now" + pool-level "Rotate all" controls are exposed,
  and a dedicated status card polls every 5s. API: `POST /api/proxy-pools`
  (`type:"proxyxoay"`), `POST /api/proxy-pools/:id/rotate`, `GET|POST
  /api/proxy-pools/:id/forward`, `GET /api/proxy-pools/:id/status`.
- **Local forwarding ports (proxyxoay)**: optionally expose a `127.0.0.1:<port>`
  forwarding server (proxy-chain) per key so external tools can ride the current
  rotating IP — mirroring the proxy.exe.exe reference tool. Ports bind localhost
  only; never exposed externally.
- **Multi-format proxy URL parser**: a single shared parser
  (`src/lib/proxy/parseProxy.js`) now accepts the full spread of proxy formats
  across the dashboard, API routes, and the request-time network layer. Newly
  supported: **reversed order** `scheme://host:port@user:pass` (previously
  mis-parsed by `new URL`), `user:pass:host:port`, `scheme://user:pass@host`
  (default port), bare `host:port`, and IPv6 (`[::1]:8080:user:pass`). All forms
  canonicalise to a standard URL undici's `ProxyAgent` accepts. Full unit-test
  coverage in `tests/unit/proxy-parser.test.js` (28 cases).

## Changed
- proxy-pool create/update now canonicalise every proxy URL through the shared
  parser, so pasting any supported format into the single-proxy field, the group
  batch import, or a group entry all just works. Relay pools (vercel/cloudflare/
  deno) keep their base URL untouched.
- `proxyFetch.normalizeProxyUrl` routes through the shared parser, so legacy
  connection-proxy URLs (which bypass creation-time normalisation) also accept
  every format at request time.

## Fixes
- **proxyxoay forwarding server import**: `proxy-chain` is a transpiled CJS
  module with no `.default`, so a default import resolved to `undefined` under
  webpack and crashed pool registration. Switched to a namespace import.
- **Deleting a proxyxoay pool no longer hangs**: the forwarding-server teardown
  (`proxy-chain` `close`) is now fire-and-forget on delete with a 3s hard cap,
  so removing a pool with active local ports can't stall the response.

## Notes
- proxyxoay filtering by carrier/location is display-only: the verified
  `key_xoay.php` endpoint accepts only `key` + `live`, so `nha_mang`/`vi_tri`
  are shown but not used as request filters.
- proxyxoay success-schema (`proxyhttp`/`proxysocks5`/`nha_mang`/`vi_tri`/
  `time_die`/`next_allowed_*`) follows the provider spec; the error path
  (`{"error":"invalid_key","message":"Key không tồn tại"}`) was verified live,
  and the success path + end-to-end forwarding were verified with a real key
  (external request through `127.0.0.1:<forwardPort>` exited via the proxyxoay IP).

# v0.6.18 (2026-08-12)

## Changed
- **Managed-pool rotation — adaptive cooldown**: reduced the rotation cooldown
  from 30s to 8s so a 429'd egress IP is swapped out much sooner. On top of
  the flat window, an **adaptive bypass** now fires when errors keep coming
  from the config we *just* rotated to (i.e. the new IP is also bad): the
  cooldown is bypassed and another rotation runs immediately, so a burst of
  429s no longer pins you on a known-bad freshly-rotated IP for the whole
  window. `recentlyTried` (5-min skip, cap 8) still prevents re-picking the
  same IP, and when the usable candidate pool is exhausted the rotation enters
  cooldown to avoid hot-spinning an empty filter cache. Selection itself is
  unchanged — it still picks Model-Filter-verified `ok=1` IPs ordered by
  latency, excluding the active + recently-tried.

## Fixes
- **Managed-pool 502 during rotation (victim requests)**: concurrent requests
  that hit the ~1-10s SOCKS-port-down window of a `switchConfig` kill+respawn
  previously failed with `502 fetch failed` and — worse — were treated as
  account errors (marking the account unavailable / triggering fallback). These
  are now recognised as transient connection failures: the chat loop waits for
  any in-flight rotation to settle, polls the SOCKS port back up (≤6s), then
  retries the SAME account up to 2 times **without** marking it unavailable.
  Classification is by low-level socket signature in the error text
  (`fetch failed` / `ECONNREFUSED` / `UND_ERR_SOCKET` / `socket hang up` /
  `cause: ECONN…`), so genuine upstream 502s are unaffected. Mid-stream aborts
  keep their existing graceful-terminal path.

## Added
- `getInflightRotation()`, `getRotationState()`, `waitForManagedRotationSettle()`
  exports in managedRotation.js (observability + the retry path).
- `waitForSocksPortOpen(port, maxWaitMs)` in tester.js (port readiness poll).
- `isConnectionFailure(errorText)` in proxyRotation.js (connection vs upstream
  error classifier).

# v0.6.17 (2026-08-12)

## Added
- **Model Proxy Filter — Stop button**: the dashboard now shows a red "Stop
  Filter" button while a filter run is in progress. It requests a cooperative
  stop: the worker loop checks a cancel flag between configs, so in-flight
  probes finish naturally and the job winds down within a few seconds (the
  traffic-quiet wait is also broken early so a cancelled job doesn't idle for
  up to 10 min). New endpoint `POST /api/xray/configs/model-filter/stop`.
  Results already probed are persisted incrementally (one DB upsert per
  config), so they survive the stop — re-running "Run Filter Now" resumes from
  where it stopped because the cache splitter skips configs with fresh success
  rows. This is why no separate "Resume" button is needed: **Start after Stop
  IS the resume.** Status badge and banner reflect a "Stopped · X/Y usable"
  / "Stopping…" state.

## Fixes
- **Windows desktop cmd-window flood (critical UX)**: running the Model Proxy
  Filter on Windows spammed hundreds of `cmd.exe` console windows, freezing
  the desktop. Root cause was NOT the xray spawn (it already passed
  `windowsHide: true`) — it was the per-test process teardown. Every temp xray
  was killed via `child_process.exec('powershell.exe …Stop-Process…')`, which
  routes through cmd.exe and opens a visible console per call; with one kill
  per config, a run over hundreds of configs produced hundreds of windows.
  The same defect also affected `stopXray()` and `restartXray()`. Fixed by
  spawning `powershell.exe` directly (no shell) with `windowsHide: true` and
  `stdio: "ignore"` in a new `killPidWindows()` helper, which creates the
  process with `CREATE_NO_WINDOW` so nothing is ever visible. The unused
  `exec`/`execFile` imports were removed from `process.js`.
- **Cross-platform hardening (Windows console flashes)**: audited every
  `child_process` call in the repo for missing `windowsHide`. Two additional
  latent console-window leaks fixed (same class of bug, off the filter path):
  the MCP stdio-plugin spawner (`src/lib/mcp/stdioSseBridge.js`) and the
  updater's browser-open relaunch (`src/lib/updater/updater.js`, `shell: true`
  spawn) now pass `windowsHide: true`, so neither pops a `cmd.exe` window.

# v0.6.16 (2026-08-12)

## Fixes
- **V2Ray Proxy (critical)**: streaming requests through the managed SOCKS5
  proxy intermittently aborted mid-response with an undici
  `TypeError: terminated` after 3-13s. Root cause: xray-core's default level-0
  `downlinkOnly` policy is 5 seconds — once the request body finishes uploading,
  xray starts a 5s countdown and closes the connection if the server pauses
  longer than that between SSE chunks (typical during model thinking/TTFT).
  Fixed by emitting a `policy.levels.0` block in every config built by
  `buildClientConfig` (managed active proxy, temp probes, api-mode filter
  instance): `handshake: 30, connIdle: 300, uplinkOnly: 60, downlinkOnly: 300`.
  Verified: 5 large streaming requests (23-66s, 250-534KB each) completed with
  zero terminates, vs intermittent failure before. The bundled undici 7.29.0
  SOCKS5 stack itself was exonerated — the terminate was undici correctly
  propagating the TCP close that xray initiated.

# v0.6.15 (2026-08-12)

## Added
- **V2Ray Proxy**: optional `api` execution mode for the Model Proxy Filter
  (`xrayFilterMode` setting, default `spawn` for backward compatibility). In
  `api` mode a single long-lived xray instance is started per filter job and
  each config-under-test is probed by swapping its outbound via the xray gRPC
  API (`ado`/`rmo` + per-worker SOCKS5 username routing) instead of spawning a
  fresh `xray run` process per config. Eliminates thousands of process forks
  per filter pass (~6000+/day on busy installs), drops per-probe RAM from
  ~29MB transient to one ~30MB steady instance, and removes the readiness
  port-poll wait. Verified end-to-end: 10 probes at concurrency 4 via one
  instance, zero forks, exit IPs per outbound correct, production proxy
  unaffected, filter instance cleaned up at job end. Auto-falls-back to
  `spawn` mode if the api instance can't start (old binary, port conflict).
  New settings: `xrayFilterMode`, `xrayFilterApiSocksPort` (53080),
  `xrayFilterApiPort` (15491), `xrayFilterApiAccounts` (16).

## Changed
- **V2Ray Proxy**: `tester.js` exposes `testProxyExitIpWithUri(socksUri)` for
  exit-IP probes through a full SOCKS URI (with auth) — used by api-mode where
  each worker connects as `probe-<i>:x@...`.

# v0.6.14 (2026-08-12)

## Fixes
- **V2Ray Proxy**: reap orphaned temp-probe xray processes and config files at
  app boot. Previously, if the app crashed or was restarted while a Model Proxy
  Filter job was running, the spawned `xray run -c config.json.model-test-*`
  processes and their temp config files were never cleaned up (the `finally`
  cleanup only runs when the Node process is alive). Each restart mid-job
  leaked processes + RAM + ports permanently. Added a dependency-free reaper
  module (`src/lib/xray/reaper.js`) statically imported at boot; it kills any
  xray whose cmdline references `config.json.model-test-*` and unlinks the
  matching files. Never touches the main `config.json` or the managed PID.
- **V2Ray Proxy**: Model Proxy Filter cache now has a freshness TTL. Cached
  SUCCESS results older than `xrayModelFilterCacheTtlH` (default 24h, 0 =
  forever) are treated as misses and re-probed, so a server that was reachable
  yesterday but broken today is re-verified instead of trusted forever.
- **V2Ray Proxy**: cached FAIL results are no longer permanent. A failed probe
  is retried once it ages past `xrayModelFilterRetryFailAfterH` (default 1h,
  0 = never retry), so a server that was temporarily down isn't blacklisted
  forever — the filter rediscovers it when it recovers.

## Changed
- **V2Ray Proxy**: `getModelFilterResultsByConfigIds` accepts a `maxAgeMs`
  option to exclude rows older than a cutoff (used by the new TTL gate).

# v0.6.13 (2026-08-11)

## Fixes
- **V2Ray Proxy (critical)**: Model Proxy Filter, health checks, and the per-row
  Server "Test" button were silently bypassing the SOCKS5 proxy and connecting
  direct. The probes passed `SocksProxyAgent` as the legacy `agent` option,
  which undici-backed `fetch` ignores — so `testProxyLatency` / `testProxyExitIp`
  / `testProxy` always measured the host's own IP, never the proxy egress. This
  made the filter's reported exit IP always equal the server IP, and worse, it
  disabled `xrayAutoRotate`: the latency probe reported healthy even when the
  real proxy was dead. Switched to undici `ProxyAgent` passed as `dispatcher`
  (matching `proxyAwareFetch`), with an LRU dispatcher cache. Exit IPs now
  reflect the real proxy.
- **V2Ray Proxy (critical)**: the `v2go-xray-managed` proxy pool never rotated
  on 429 / rate-limit errors. The pool is single-URL (one running xray
  outbound), and the existing proxy-group rotation in the chat loop requires a
  per-entry id that single-URL pools never set — so a rate-limited egress IP
  caused infinite 429 loops until the account burned out. Added a managed-pool
  rotation path that, on a rotatable error, fire-and-forget switches the active
  xray outbound to the next config known-healthy for that model via
  `switchConfig`, guarded by single-flight + a 30s cooldown + a recently-tried
  history. Also fixes a model-key mismatch (chat passed `opencode/...` while
  the filter cache keys on the `oc/...` alias) via prefix normalization. Rotation
  events are persisted to `~/.9router/logs/managed-rotation.log`.

# v0.6.12 (2026-08-11)

## Fixes
- **V2Ray Proxy**: make the Model Proxy Filter pause toggle take effect while
  a filter job is already running. The dashboard setting now updates the live
  runtime state as well as persisted settings, and workers waiting for live
  traffic can resume immediately when pause is turned off.
- **V2Ray Proxy**: expose live-traffic wait state in the model filter status
  and show a clear dashboard message when workers are waiting for model
  traffic to go quiet.

## Changed
- **V2Ray Proxy**: add pagination controls to the Servers table while keeping
  the existing 200-server page size. Users can move with Previous/Next or jump
  directly to any page number from the top or bottom pager.
- **Release**: keep the root app and CLI package versions in lockstep so the
  GitHub Release tarball reports `v0.6.12` after install/update.

# v0.6.11 (2026-08-11)

## Features
- **V2Ray Proxy**: persist Model Proxy Filter probe results so re-runs skip
  already-tested servers. Each (config, model) result is cached in the DB and
  reused until the config changes (the config id is a sha1 of the canonical
  share link, so it doubles as a fingerprint — a config whose server or
  credentials change is naturally a new id and a fresh cache entry). This
  means restarting the server no longer forces a full re-probe: a filter run
  after a restart completes in milliseconds when nothing has synced in between,
  and the next subscription sync only re-probes configs that are actually new
  or changed.
- **V2Ray Proxy**: add a **Force Re-test All** button to the Model Proxy Filter
  card. It clears the cache for the current model and re-probes every selected
  server from scratch — for when you suspect a cached result has gone stale and
  want a fresh pass. Prune mode always bypasses the cache so the destructive
  pass sees every config's current state.
- **V2Ray Proxy**: add a **Clear Cache** button (with confirmation) and a
  matching `POST /api/xray/configs/model-filter/clear-cache` endpoint that
  wipes cached results — either for a single model (`{ model }`) or for all
  models. The endpoint refuses to run while a filter job is in progress
  (`409`) to avoid racing with in-progress writes.
- **V2Ray Proxy**: surface per-server model-filter status in the server list.
  Each row now shows a `✓ <time>` / `✗ <time>` / `untested` badge indicating
  the most recent probe outcome for the currently-configured filter model, and
  the Model Proxy Filter card shows an aggregate cache summary
  (`Cache: N results · M for current model`).

# v0.6.10 (2026-08-11)

## Features
- **V2Ray Proxy**: make the subscription auto-sync interval user-configurable
  on `/dashboard/xray` instead of a hardcoded hourly schedule. The Sync card
  now exposes a dropdown with presets (10 min / 15 min / 30 min / hourly /
  every 3/6/12 hours / daily / every 3 days / weekly), a "Never (manual only)"
  option that fully stops the scheduler, and a "Custom…" mode that accepts any
  value in minutes, hours, or days. Values are clamped to a 5-minute minimum
  (no upper bound, so external subscriptions can use longer intervals), and
  changing the interval live-restarts the scheduler via the settings API with
  no server restart required. The header badge and the quick-start guide now
  reflect the active interval dynamically.

# v0.6.9 (2026-08-11)

## Fixes
- **V2Ray Proxy**: make `/dashboard/xray` show active synced servers by
  default instead of mixing inactive stale rows into the main server count.
  The page now includes Active / Inactive / All views plus catalog totals.
- **V2Ray Proxy**: add configurable cleanup for inactive servers after sync.
  Missing subscription entries are still marked inactive first to preserve
  history, then deleted according to the selected retention window.

# v0.6.8 (2026-08-11)

## Fixes
- **V2Ray Proxy**: make Model Proxy Filter safer while live model requests are
  running. The filter now supports an opt-in pause mode that waits for live
  traffic to go quiet before starting more probes, while still allowing users
  to disable that behavior and run continuous parallel checks.
- **V2Ray Proxy**: reduce model filter probe output to `max_tokens: 1`, change
  the recommended/default thread count to 2, and avoid pruning the currently
  running Xray config.

# v0.6.7 (2026-08-11)

## Fixes
- **V2Ray Proxy**: silence internal Model Proxy Filter probe logs. Expected
  failed proxy probes still mark configs as failed/prunable, but no longer
  spam the main request log with `POST`, `DONE`, `[PROXY]`, or scary `ERROR
  502` lines.

# v0.6.6 (2026-08-11)

## Features
- **V2Ray Proxy**: extend Model Proxy Filter with an opt-in auto-filter toggle
  after subscription sync, an option to check all active configs, and bounded
  parallel checking with a recommended default of 4 threads.

# v0.6.5 (2026-08-11)

## Features
- **V2Ray Proxy**: add a model-aware proxy filter on `/dashboard/xray`. The new
  **Model Proxy Filter** card tests synced v2go/Xray configs against a real
  routed chat request such as `oc/deepseek-v4-flash-free`, reports usable vs
  failed IPs, and can permanently delete failing configs when requested.
- **V2Ray Proxy**: test model reachability through isolated temporary Xray
  processes with strict SOCKS routing, so the probe uses the same provider,
  model, executor, and translator path as normal `/v1/chat/completions` traffic.

## Fixes
- **V2Ray Proxy**: make the auto-managed `V2Ray Proxy (v2go)` pool strict by
  default. If the local SOCKS proxy fails, provider requests now fail through
  the normal fallback/rotation path instead of silently bypassing the proxy and
  falling back to direct outbound traffic.

# v0.6.4 (2026-08-11)

## Fixes
- **V2Ray Proxy**: fix first-start after subscription sync on large v2go
  catalogs. The sync stale-marker now computes the actual missing config IDs
  before chunking SQL updates, instead of applying `NOT IN (...)` per chunk.
  This prevents subscriptions with more than 500 configs from accidentally
  marking the entire catalog inactive and causing start to fail with
  `No V2Ray configs available. Run a subscription sync first.`
- **Dashboard Guard**: allow authenticated same-origin dashboard requests from
  private LAN hosts such as `http://192.168.x.x:20128` to call non-strict
  local-only Xray process routes (`install`, `start`, `stop`, `restart`,
  `switch`, `health-check`, and per-config tests). This fixes `Local only: CLI
  token required` when managing the host's Xray proxy from another machine on
  the same LAN.
- **Dashboard Guard**: keep strict local-only routes blocked from LAN/tunnel
  dashboard access. Routes that can reset auth or expose the CLI token, such as
  `/api/auth/reset-password` and `/api/cli-tools/cowork-settings`, still require
  true local access or the CLI token.
- **Endpoint**: replace the external tunnel placeholder/example domain with the
  generic `https://ai.domain.com`.

# v0.6.3 (2026-08-11)

## Fixes
- **V2Ray Proxy**: persist dashboard proxy settings correctly. The `/dashboard/xray`
  page now loads saved Xray settings from `/api/settings`, so Auto Start,
  Auto Rotate, sync interval, SOCKS/HTTP ports, and subscription URL reflect the
  stored values after a refresh instead of falling back to in-memory defaults.
- **V2Ray Proxy**: make setting saves optimistic but verified — failed saves now
  show the API error and revert the toggle locally, while successful saves re-read
  settings from the server to confirm persistence.
- **Dashboard**: use `next/link` for the V2Ray quick-start links to Providers and
  Proxy Pools.

# v0.6.2 (2026-08-10)

## Features
- **V2Ray Proxy UI**: add a quick-start guide card on the `/dashboard/xray` page
  that walks new users through the 4-step flow (install → sync → start → assign
  pool to a provider). Shows only until the proxy is running.

## Fixes
- **V2Ray Proxy**: protect the auto-managed `v2go-xray-managed` proxy pool from
  accidental deletion — the DELETE endpoint now returns 403 for managed pools
  with a message directing users to stop the proxy from the V2Ray Proxy page
  instead (the manager recreates the pool on every start, so deleting it just
  caused confusion)

# v0.6.1 (2026-08-10)

## Fixes
- **V2Ray Proxy**: fix invalid SQLite `ORDER BY` expression in
  `getSelectedXrayConfig` fallback — `(lastLatencyMs > 0 DESC)` is not valid SQL
  (DESC cannot modify a boolean expression). Some SQLite adapters tolerated it
  (sql.js on Windows) but `node:sqlite`/`better-sqlite3` on Linux rejected it
  with `near "DESC": syntax error`, breaking proxy start. Rewritten as a
  standard `CASE WHEN ... THEN 0 ELSE 1 END` expression. Verified end-to-end on
  both Windows and Ubuntu 24.04 Linux.

# v0.6.0 (2026-08-10)

## Features
- **V2Ray Proxy (v2go integration)**: managed local Xray-core proxy client that
  turns V2Ray share links from [v2go](https://github.com/Danialsamadi/v2go) into a
  SOCKS5/HTTP proxy 9Router can route through — giving every provider access to
  premium-grade proxies that auto-update hourly.
  - Auto-syncs ~1,000+ working V2Ray configs (VLESS/VMess/Trojan/SS) from v2go's
    GitHub Actions pipeline every 60 minutes via `raw.githubusercontent.com`
  - Bundles the official Xray-core binary (v26.3.27, MPL-2.0) — auto-downloaded
    per OS/arch on first use, no manual install required
  - Full web dashboard at `/dashboard/xray`: start/stop, server selection with
    country/protocol filters, per-server latency testing, auto-rotation when the
    active server dies, live log viewer, sync status, and settings
  - Creates a managed Proxy Pool ("V2Ray Proxy (v2go)") automatically — assign it
    to any provider connection via the existing Proxy Pools UI and requests route
    through the active SOCKS proxy
  - Faithful JS port of v2go's share-link parser (`converter.go`): handles VLESS,
    VMess, Trojan, Shadowsocks, Hysteria2 with REALITY/TLS/WebSocket/gRPC/XHTTP
    transports, including the XHTTP host-safety guard that prevents Xray crashes
  - Settings: `xrayEnabled`, `xrayAutoStart` (boot), `xrayAutoRotate`,
    configurable SOCKS/HTTP ports, subscription URL, sync/health-check intervals
  - DB schema v2: `xrayConfigs` (catalog) + `xraySyncState` (singleton)

## Fixes
- (testing) fix Windows zip extraction: use PowerShell `Expand-Archive` instead
  of `tar -xf` (GNU tar in Git Bash cannot extract zips)
- (testing) fix Windows process kill: use PowerShell `Stop-Process` instead of
  `taskkill` for reliable detached-process termination
- (testing) fix single-config test isolation: spawn temp xray on ephemeral port
  without touching the shared PID file, so the active proxy is never disturbed
- (testing) fix HMR state reconciliation: `getStatus()`/`runHealthCheck()` infer
  "running" from PID file + settings when in-memory state resets on dev reload
- (testing) fix Next.js 16 dynamic route params: `await params` (params is a
  Promise in Next 16, not a plain object)
- (testing) fix vmess TCP/http-header parsing: coalesce null host → "" to match
  Go's `url.Values.Get` + `strings.Split` semantics on missing keys

# v0.5.50 (2026-08-05)

## Features
- **Providers**: add TokenRouter (300+ models via OpenAI-compatible gateway) with
  exact per-model pricing for 110 models and `reasoning_effort` thinking config
- **Providers**: add Self-hosted STT / TTS / Embedding — point 9Router at your own
  OpenAI-compatible speech and embedding servers (whisper.cpp, faster-whisper,
  Kokoro-FastAPI, llama-server, vLLM, Infinity). Unlike the named cloud providers
  these read `baseUrl` per connection, so one provider can front several machines
- **Combos**: default-enable vision/audio capacity adapter (auto-routes to a
  vision/audio-capable model when the target lacks that capability, falling back
  to `oc/mimo-v2.5-free`), wired into chat handler routing
- **Endpoint**: auto-provision a "Default Key" for first-time users so `/v1`
  works without a manual dashboard step
- **Codex**: support GPT-5.6 Max/Ultra reasoning-level overrides (cx/ routes only)
- **Qoder**: support PAT (Personal Access Token) connections end-to-end, alongside
  OAuth device flow
- **CLI tools**: add OpenDesign (manalkaff/opendesign) support
- **Headroom**: report effective payload savings (tool schema/history bytes broken
  out, byte-savings % reflects actual outbound reduction)
- **Ollama**: Cloud quota tracker (session + weekly) + proactive background OAuth
  token refresh scheduler for all providers

## Fixes
- **Providers**: remove Qwen (OAuth flow stopped working reliably)
- **Passthrough**: detect codex-tui/Codex Desktop as native Codex client — they
  were falling through to the translator and losing fields like `reasoning.summary`
- **OAuth**: scope antigravity header fixes to loadCodeAssist/onboardUser only
- **OAuth**: keep `open` external in the build so xAI/Grok token refresh works on
  Windows
- **OAuth**: declare missing `searchParams` in register-session handler (was a
  500 instead of JSON on error)
- **DB**: `ENABLE_REQUEST_LOGS` env var now overrides the UI setting correctly;
  observability defaults to off (opt-in)
- **Translator**: preserve Codex Responses Lite tool use across chat-native
  OpenAI-compatible providers
- **Translator**: don't drop image-only user messages in `prepareClaudeRequest`
- **Translator**: drop JSON Schema keywords Gemini rejects (`uniqueItems`,
  `contains`, `multipleOf`, `unevaluatedProperties`, `unevaluatedItems`,
  `contentSchema`)
- **Claude**: remove global header cache that leaked one client's identity
  headers onto another client/account sharing the server; gate `anthropic-beta`
  by model instead
- **Antigravity**: drop retired Gemini 3.0 quota tiers, show Gemini 3.6 Flash
  usage bars
- **Cloudflare AI**: declare API key authentication (dashboard showed "No
  connections" despite an active key)
- **GitHub Copilot**: hold monthly-exhausted accounts until UTC month reset
  instead of only cooling down 120s
- **CodeBuddy**: dodge Tencent CN content filter, add usage tracking, normalize
  codebuddy-intl messages
- **Usage**: stop losing cached prompt tokens in the forced-SSE→JSON path
- **Grok CLI**: display the public subscription tier from the OAuth token claim
- **Providers**: count apikey connections for Ollama free-tier card; free-tier/
  apikey providers without `authModes` now default to apikey (were treated
  oauth-only)
- **Build**: include static/public assets in standalone output (login page hung
  on 404s when run via PM2)
- **Server**: support IntelliJ IDEA OpenAI-compatible clients over HTTP (h2c
  upgrade handling)
- **Auth**: redirect already-logged-in sessions away from `/login`
- **CLI tools**: enable Apply button for dynamic OpenAI/Anthropic-compatible
  provider connections
- **CLI**: include complete API artifacts in the CLI package
- **TTS**: a bare self-hosted model name is the MODEL, not the voice — `kokoro`
  was parsed as a voice against a default model, 404ing or synthesising with the
  wrong one
- **Embeddings**: self-hosted embeddings no longer fall back to `api.openai.com`
  when a connection has no `baseUrl` — that silently sent the input text and API
  key to OpenAI under a provider named "Self-hosted"
- **Embeddings**: an adapter that rejects a misconfigured connection now returns
  400 with the reason instead of escaping the handler uncaught
- **Embeddings**: bound the upstream fetch with `FETCH_CONNECT_TIMEOUT_MS` — an
  endpoint that drops packets never returns headers, so the request previously
  hung indefinitely

## Docs
- **i18n**: fix port typo, add RTK Token Saver feature descriptions

## Fork
- **Migrate upstream v0.5.50** — merges decolua/9router upstream v0.5.45 → v0.5.50 (42 commits) into the fork while preserving all custom features: ds2api (DeepSeek Web), gemini-web, genspark-web, proxy rotation, GitHub Releases update mechanism. Fork custom providers renumbered p116-118 → p120-122 to avoid clashing with upstream's new tokenrouter (p116) and selfhosted-stt/tts/embedding (p117-119) registry slots. Conflicts resolved in `open-sse/providers/registry/index.js` (provider renumber), `AddApiKeyModal.js` (union of fork `isCookie` + upstream `qoder` PAT bulk branches), and `i18n/README.{vi,zh-CN}.md` (kept fork banner + section, took upstream tier-diagram translations). Baselines regenerated: 83 providers, 117 alias tokens. Both `package.json` and `cli/package.json` confirmed at `0.5.50` in lockstep per the release SOP.

# v0.5.45 (2026-07-30)

## Features
- **TTS**: add Xiaomi MiMo text-to-speech (preset voices 冰糖/茉莉/苏打/白桦/Mia/Chloe/Milo/Dean, style control, language hint dropdown with Auto-detect, i18n for Style label/placeholder)
- **Providers**: add Poolside (OpenAI-compatible)
- **Providers**: add api-airforce, baidu, bazaarlink, bluesminds, kilo-gateway, llm7, morph, sambanova, tencent
- **OAuth**: zed / trae / windsurf providers + harden callback proxies
- **CLI tools**: set Claude Code max context tokens
- **Qoder**: PAT auth + refresh model list
- **Gemini**: Gemini 3.6 Flash tier routing + Gemini 3.5 Flash Lite
- **Claude**: bump default Opus to `claude-opus-5`
- **Kiro**: add Claude Opus 5 models
- **Usage**: Kimi and DeepSeek usage handlers
- **Usage**: SuperGrok weekly pool via gRPC-web

## Fixes
- **Refresh**: rotate `refresh_token` between retry attempts
- **Kiro**: canonicalize tool history and route API keys correctly
- **Kiro**: normalize dashboard thinking intensity models
- **Cursor**: stop leaking agent tool errors as text
- **Gemini**: fill empty tool schemas after `$ref` strip
- **Antigravity**: strip `stream_options` from non-stream requests
- **Jina-reader**: recover after transient errors, use JSON POST API
- **Usage**: record exact embedding tokens
- **Tunnel**: preserve successor cloudflared PID
- **Console-log**: initialize capture at server boot + prevent SSE proxy buffering
- **Dashboard**: count dual-auth, free-tier OAuth and API-key connections correctly
- **Dashboard**: flex quota rows, thin global scrollbars, no hidden-row overflow

## Docs
- **i18n**: expand pt-BR translation to 986 terms
- README: Indonesian translation

# v0.5.40 (2026-07-20)

## Features
- **i18n**: add Khmer (km) translations
- **CLI tools**: configure Grok Build subagent models
- **Kimi**: merge OAuth into dual-auth provider, add K3 / K2.7 models
- **Dashboard**: ProviderTopology flow animation

## Fixes
- **DB**: resolve better-sqlite3 parameter binding crash
- **Translator**: pass `service_tier` through OpenAI → Responses conversion
- **Kiro**: map GPT-5.6 reasoning effort fields
- **Kiro**: validate terminal streams before emitting output
- **Kiro**: map GPT reasoning effort fields
- **Codex**: current `client_version` + refresh-aware model sync
- **Alicode-intl**: split into Coding Plan + Model Studio providers
- **Cursor**: HTTP/2 AgentService support + version bump 3.12.17
- **Dashboard**: cut duplicate API/icon spam, lazy-load provider assets

## Fork
- **Migrate upstream v0.5.40** — merges decolua/9router upstream v0.5.35 → v0.5.40 (16 commits) into the fork while preserving all custom features: ds2api (DeepSeek Web), gemini-web, genspark-web, proxy-group rotation, GitHub Releases update mechanism, DS2API autostart. Upstream merged `kimi-coding` into `kimi` (dual OAuth + API key auth) and added a new `alims-intl` (Model Studio) provider alongside the reverted `alicode-intl` (Coding Plan). Both `package.json` and `cli/package.json` bumped to `0.5.40` in lockstep per the release SOP.

# v0.5.37 (2026-07-18)

## Fixes (test-only — no runtime change)
- **Tests**: `force-stream-config.test.js` mock of `open-sse/rtk/headroom.js` was missing the `formatHeadroomSizeLog` and `isHeadroomPhantomSavings` exports that `chatCore.js` imports (added in upstream v0.5.35's RTK token-saver commit). The mock now exposes the full export surface, so the 2 previously-skipped force-stream tests pass instead of failing with "No 'formatHeadroomSizeLog' export is defined". This was a pre-existing bug in upstream v0.5.35 itself (verified by running on a clean upstream checkout).
- **Tests**: `golden-request.test.js`'s `clean()` helper (which strips dynamic fields before snapshot comparison) now also masks `agentContinuationId` — a per-session `crypto.randomUUID()` added to the OpenAI→Kiro translator by upstream's "Kiro direct session cache reuse" commit. Without this mask the snapshot comparison was flaky (failed on every run with a different UUID). Now deterministic.

# v0.5.36 (2026-07-17)

## Features (inherited from upstream v0.5.33–v0.5.35)
- **xAI**: Grok Imagine video generation (`/v1/videos`) + CLI (`9router xai video …`)
- **CLI tools**: Grok Build setup — writes `[model.9router]` to `~/.grok/config.toml`
- **GitHub Copilot**: route Claude models through Copilot's native `/v1/messages`
- **Kiro**: add GPT-5.6 model family (#2596)
- **RTK**: `X-9Router-Token-Saver` header to bypass token savers per request
- **Providers**: quota visibility settings
- **Translator**: drop temperature for all Claude models
- **i18n**: Thai (th) + Persian (fa) translations / README

## Fixes (inherited from upstream)
- **Providers**: bulk-add API keys no longer overwrite existing keys (gap-fill `Key N`)
- **Anthropic**: lowercase `anthropic-version` header to prevent duplication on `/v1/messages`
- **Alicode-intl**: use DashScope compatible-mode endpoint so standard keys work
- **Grok CLI**: align Grok Build with current subscription protocol (#2590)
- **Grok CLI**: surface `expiresAt` so proactive token refresh fires (#2546)
- **Kiro**: improve direct session cache reuse
- **Models**: populate capabilities for live-catalog LLM models
- **Models**: list compatible provider models in `/v1/models`
- **Thinking**: send explicit `thinking:{type:adaptive}` alongside `output_config.effort`
- **Translator**: strip `client_metadata` when converting openai-responses → openai

## Improvements (inherited)
- **Perf**: skip inactive background services on startup

## Fork
- **Migrate upstream v0.5.35** — merges decolua/9router upstream v0.5.32→v0.5.35 (27 commits) into the fork while preserving all custom features (DeepSeek Web/ds2api, gemini-web, genspark-web, proxy-group rotation, GitHub Releases update mechanism, DS2API autostart). Upstream's `runHeavyStartup()` perf refactor (gated cloudflared/mitm/quota-auto-ping) is adopted; the fork's `autoStartDs2api()` is preserved as an unconditional step. Both `package.json` and `cli/package.json` bumped to `0.5.36` in lockstep per the release SOP.

# v0.5.32 (2026-07-13)

## Fixes
- **CLI version sync**: the v0.5.32 release bumped `package.json` but left `cli/package.json` at `0.5.31`. Because the CLI launcher reads its own version from `cli/package.json`, it reported `v0.5.31` in the menu and permanently showed "★ Update to v0.5.32" (a false update loop — reinstalling pulled the same mismatched tarball). Both `package.json` files now ship at `0.5.32`, and the release SOP in `CLAUDE.md` documents that the two must move in lockstep.
- **Proxy-Pools**: rotating proxy groups (e.g. "Webshare") were silently ignored at runtime. `resolveConnectionProxyConfig` required a non-empty `proxyUrl`, but group pools intentionally leave `proxyUrl` empty (entries hold the proxies). The validity check now accepts groups with at least one entry.
- **Proxy-Pools (test)**: the `/proxy-pools/:id/test` endpoint always tested `pool.proxyUrl` and failed with "proxyUrl is required" for groups. Group pools now test each entry in parallel, report a per-entry breakdown (`passed/failed/total`), and auto-cool down failed entries.
- **Proxy-Pools (no-auth)**: the auto-rotate pool picker for no-auth free providers filtered pools by `proxyUrl`, excluding groups. Groups are now eligible candidates.
- **Proxy-Pools (strictProxy)**: `strictProxy` was dropped between `resolveConnectionProxyConfig`, `auth.js`, and `chatCore.js`, so a failing proxy silently fell back to direct instead of failing hard. It now propagates end-to-end.
- **Providers UI**: a bound rotating group now shows `Group: name · N entries` instead of an empty proxy URL.

# v0.5.31 (2026-07-12)

## Features
- **Migrate upstream v0.5.30** — merges decolua/9router upstream v0.5.20→v0.5.30 (32 commits) into the fork while preserving all custom features (DeepSeek Web/ds2api, gemini-web, genspark-web, proxy-group rotation, GitHub Releases update mechanism, external tunnel URL). New upstream providers (Grok CLI, Perplexity Agent API, Featherless) and features (PXPipe token saver, Headroom extras, proxy-pool auto-rotate for no-auth providers, deferred startup, version-endpoint caching, Cloudflare-AI accountId bulk import) are now available alongside the fork's custom providers.

# v0.5.30 (2026-07-10)

## Features
- **Perplexity**: add Agent API provider (#2492)
- **Grok CLI**: add Grok CLI / Grok Build provider with OAuth device-code flow (#2502)
- **Featherless**: add OpenAI-compatible provider presets
- **SearXNG**: configure endpoint via SEARXNG_URL env (#2499)
- **Providers**: add max thinking level for gpt-5.6-sol (#2500)
- **Headroom**: add extras detection and install UI (#2403)
- **Headroom**: activate/uninstall extras + fix interpreter detection
- **PXPipe**: PXPIPE token saver — multimodal prompt compression (#2465)
- **Proxy-Pools**: auto-rotate strategy for no-auth providers (#2409)

## Fixes
- **Cloudflare-AI**: support accountId in bulk key import (#2449)
- **DB**: backup on schema change, MCP child cleanup, codex models, usage providers OOM
- **Codex**: avoid bare-email OAuth dedup (#2477)
- **CLI**: allow staged app bundle builds (#2479)
- **Headroom**: compress Kiro conversation state (#2488)
- **Gemini-CLI**: raise output floor for thinking and add validated toolConfig (#2486)
- **GitHub**: label Copilot profiles by account identity (#2498)
- **OpenAI-to-Claude**: unwrap bare {function:{…}} tools without parent type (#2473)
- **Translator**: clamp thinking effort max->xhigh for OpenAI format (#2466)
- **RTK/find**: detect and group Windows backslash-style find output (#2448)
- **Codex**: handle fast tier and capacity SSE (#2452)
- **Volcengine-ark**: clamp Kimi max_tokens to 32768 endpoint cap
- **Antigravity**: align provider fingerprint with IDE Desktop 2.1.1 (#2389)
- **Pricing**: update Claude/Codex model rates and add new models

## Improvements
- **i18n(zh-CN)**: complete Chinese translations for all UI strings (#2436)
- **API**: caching for tunnel and version status endpoints
- **Perf**: faster dev startup and lighter bundle

# v0.5.26 (2026-07-10)

## Features
- **DeepSeek Web: update engine button** — the ds2api provider page now shows an **Update** button when a newer engine version is available (previously the "update available" text appeared with no action to take). Clicking it stops a running engine, waits for the process to release the binary lock (important on Windows), force-re-downloads the latest release, and restarts the engine if it was running. A new `POST /api/ds2api/update` route orchestrates the safe stop → reinstall → restart cycle; the legacy `POST /api/ds2api/install` route is unchanged.

# v0.5.25 (2026-07-10)

## Features
- **Genspark Web provider** — integrates the Genspark Copilot MOA backend as a web-cookie provider, including image generation via the COPILOT_MOA_IMAGE flow. Adds unit-test coverage for chat, image, search, and reasoning paths.

# v0.5.24 (2026-07-09)

## Features
- **Proxy Pools: group entries now support all proxy protocols + batch import** — rotating proxy group entries accept http, https, socks5, socks5h, socks4, and socks4a (matching the full network-layer support), not just http. The entry protocol is auto-detected from the URL. The group form gains a **Batch import** button: paste a proxy list (`protocol://user:pass@host:port` or `host:port:user:pass`) and all valid lines are appended to the group's entries in one go.

# v0.5.23 (2026-07-09)

## Features
- **Proxy Pools: rotating proxy groups** — a proxy pool can now be a "group" holding multiple proxy entries (plus an optional "direct" entry that uses the server's own IP). On each request the resolver picks one entry by rotation mode: **rotate on error** (least-recently-used, the default — spreads load and skips the entry that just failed), **round-robin** (cycle every request), or **random**. When a request fails with a rotatable error (429 / rate-limit / quota / capacity / overloaded / 5xx / 408), the current entry is cooled down (60s for rate-limits, 30s for 5xx) and the next available entry is tried on the SAME account — only falling back to the next account once the group is exhausted. This is especially useful for free providers (opencode, mimo-free, etc.) that rate-limit by IP: put several proxies + the server IP in a group and bind it to the connection / provider strategy. The Proxy Pools page gains a "Rotating proxy group" toggle in the create/edit form with an entries editor (+proxy / +direct buttons) and a rotation-mode selector; the list shows a group badge with mode, entry count, and cooldown summary. Backward compatible — legacy single-proxy pools are unchanged. Also fixes a bug where editing a Deno relay pool downgraded its type to http.

## Features
- **External tunnel URL** — register a tunnel the app does not manage itself (e.g. a `cloudflared` systemd service, or any reverse proxy) under **Endpoint → External tunnel URL**. Combined with *Allow dashboard access via tunnel*, this lets local-only actions — installing/starting/stopping the DeepSeek Web engine, Tailscale & tunnel controls, Headroom, MITM tooling — run over that tunnel after login. See `gitbook/content/en/deployment/cloud.md` → *Cloudflare Tunnel (external / systemd)*.

## Fixes
- **"Local only: CLI token required" over a tunnel** — local-only routes (DeepSeek Web install/start/stop, etc.) were blocked when the dashboard was reached through a tunnel, because `isLocalRequest()` deliberately returns `false` for proxied requests and the browser cannot present a CLI token. The guard now admits these routes over a recognized tunnel when the user has opted into *Allow dashboard access via tunnel* **and** is authenticated. Strict secret-handling routes (`reset-password`, `cowork-settings`) stay loopback-only even with tunnel access enabled, since they expose host secrets / the internal CLI token. Shared tunnel-host detection (`isKnownTunnelHost`) now also recognizes `externalTunnelUrl` in both the guard and the login route.

# v0.5.22 (2026-07-08)

## Features
- **DeepSeek Web (ds2api): proxy groups with rotation strategies** — an account can now reference a proxy group (a named list of proxies) instead of a single fixed proxy, and each request picks a proxy by the group's strategy: **round-robin** (advance every N requests via "sticky"), **random** (uniform per request), or **failover** (retry on the next proxy on transport error or 5xx/408/429, replaying the request body). The DeepSeek Web provider page gains a "Proxy groups (rotating)" section with create/edit/delete (choose name, strategy, sticky count, and pick multiple proxies), and each account row now has a proxy-mode selector (`direct` / `fixed` / `group`) plus a target dropdown. Accounts with a legacy fixed proxy keep working unchanged. The engine is pulled from `vibecoder11200/ds2api` release `v4.6.2-rotation` (6 platform binaries).

# v0.5.21 (2026-07-08)

## Features
- **DeepSeek Web (ds2api): HTTP/HTTPS proxy support + proxy management** — the ds2api engine previously only supported `socks5`/`socks5h` proxies. It now supports `http` and `https` proxies (HTTP CONNECT tunneling, with TLS to the proxy for `https` and HTTP Basic auth). The DeepSeek Web provider page gains: a per-proxy **Test** button (inline ✓/✗ + response time), a **Batch import** modal (paste a proxy list — `protocol://user:pass@host:port`, `host:port:user:pass`, or `host:port` — with a default-type selector, dedupe, and created/skipped/failed counts), and a per-account proxy dropdown to assign or change the outbound proxy on existing accounts (not only at creation). The engine is now pulled from the `vibecoder11200/ds2api` fork (release `v4.6.1-httpproxy`, 6 platform binaries) that ships the proxy patch, so installs/updates no longer override it with the upstream socks5-only build.

# v0.5.20 (2026-07-07)

## Features
- **Thinking**: per-model thinking level picker on provider page — appends `(level)` suffix to copied model names for forced reasoning effort across all formats (openai, claude, gemini, deepseek, kimi, qwen, zai, minimax, hunyuan, step)
- **RTK**: add JS-native git-log filter (#2423)
- **Caveman**: add targeted upstream-aligned style rules (#2424)
- **i18n**: add Farsi (fa) language support (#2385)

## Fixes
- **Thinking**: strip `(level)` suffix from upstream `body.model` so providers no longer reject requests
- **Translator**: preserve developer instructions in openai-responses conversion (#2434)
- **count_tokens**: count structured Anthropic blocks (#2419)
- **Volcengine-ark**: clamp GLM-5 max_tokens to model output ceiling (#2428)
- **Kimi**: normalize reasoning_effort to backend enum (#2427)
- **Claude**: reconcile max_tokens vs thinking budget and lift per-model ceiling (#2381)
- **Kiro**: deliver system prompt natively, add Opus 4.5/4.7/4.8, tolerate dash version ids (#2366)
- **Headroom**: proxy dashboard through app (#2372)
- **MITM**: recover from stale lock file on server start

# v0.5.18 (2026-07-03)

# v0.5.12 (2026-06-26)

## Features
- Add token-saver dashboard page — decolua
- Add bulk delete for provider connections — teddytkz
- Resolve GitHub Copilot model catalog from upstream — caiqinzhou
- Add Venice AI provider — Brokenc0de
- Add Kiro external_idp import for Microsoft SSO (CLIProxyAPI) — Stevanus Pangau
- Overhaul Blackbox provider catalog + WebUI test support — suryacagur

## Fixes
- Provider thinking compatibility (DeepSeek/Gemini) — Mink Nguyen
- Stop double-counting streaming usage at source — decolua
- Usage logging dedupe to reduce stats churn — Mink Nguyen
- Prevent non-JSON SSE lines / duplicate [DONE] from breaking clients (PR #2046) — qianze
- Resolve Gemini TTS models from catalog — nguyenha935
- Support Kiro IDC (organization) token import — quanturbo
- Preserve forced streaming for JSON clients (#2031) — Joseph Yaksich
- Preserve Responses text format (Codex) — tenglong
- Support Gemini native TTS generateContent endpoint — nguyenha935
- Add missing zh-CN endpoint key label (i18n) — weimaozhen
- CodeBuddy: only send reasoning params when client requests reasoning (#2071) — Rex
- Show custom provider models in combo picker — Sapto
- Docker: add docker-compose.yml with headroom enabled by default — nitsuahlabs
- Clarify token diagnostics vs provider billing (headroom, #1998) — Sutarto Jordan Chrisfivo
- Translate openai-responses input through OpenAI for compression (#1998) — Ankit
- Kiro: report 1M context window for claude-opus-4.8 — EdisonPVE
- Avoid stale redirects after auth changes (#2100) — Emirhan
- Mark Claude Opus 4.7 (dashed id) as 1M context — Brokenc0de
- Preserve reasoning effort through Codex translations — ntdung6868
- Token-saver: full width card layout — decolua
- Antigravity: retry transient upstream failures — Sutarto Jordan Chrisfivo
- Param-support: handle strip rules without match/drop (#1960) — Joseph Yaksich
- Translator: resolve custom provider prefix in debug endpoint (#1083) — hamsa0x7

# v0.5.8 (2026-06-21)

## Features
- **Antigravity**: native image generation support (image models tagged kind:image, hiển thị trong media-providers UI)
- **CodeBuddy CN**: API key auth + credit quota tracker
- **CodeBuddy CN**: short model prefix alias "cbcn"

## Fixes
- **MiniMax-M3**: enable vision capability
- **Headroom**: support Docker sidecar proxy
- **Antigravity**: image executor fixes
- **mimo-free**: Chrome User-Agent rotation to bypass anti-abuse gate
- **cloudflare-ai**: flatten content-part arrays to string to avoid oneOf 400 (#1926)
- **Translator**: normalize tools to Anthropic-native shape for non-Anthropic providers
- **CLI**: handle Next.js 16 nested standalone output path (#1940)
- **Codex**: preserve custom tools during request normalization
- **next.config**: add new route for responses endpoint to API

# v0.5.6 (2026-06-20)

## Features
- **Ponytail**: minimalist code generation feature
- **Headroom**: proxy lifecycle management + dashboard UI (one-click start/stop, install detection, status probing, token saver, claude↔openai shape conversion)
- **CodeBuddy CN**: new OAuth provider (copilot.tencent.com) — 15-model catalog, /v2 inference, forced streaming, OpenAI-style reasoning
- **OpenCode-Go**: align models with official endpoints; route Qwen 3.7 MiniMax via /v1/messages, GLM/Kimi/DeepSeek/MiMo via /chat/completions

## Fixes
- **Anthropic-compatible validation**: use POST /v1/messages (GET /models not spec, false "invalid" for valid keys)
- **CLI tools**: tolerate JSONC configs in all 8 settings routes (opencode, openclaw, kilo, droid, cowork, copilot, claude, cline)
- **Gemini/Antigravity**: preserve 'pattern' in tool schema translation (glob/grep)
- **Combo/Fusion**: flatten Anthropic-style tool messages in panel calls (prevent 503)
- **Models**: store provider custom models by provider scope
- **Perplexity**: use /v1/models endpoint for key validation

# v0.5.4 (2026-06-18)

## Fixes
- **Kiro**: honor thinking effort budgets
- **AG/Kiro/Xiaomi**: provider fixes
- **Combo/Fusion**: flatten tool history in panel calls to prevent 503
- **LLM selector**: show custom vision models in selector and model list
- **Image**: prevent compatible nodes from shadowing provider aliases

# v0.5.2 (2026-06-17)

## Features
- **Combo Fusion strategy** — fans the prompt out to all member models in parallel, then a configurable judge model synthesizes one final answer (quorum-grace, anonymized sources, graceful degradation)
- **Per-combo strategy selector** — pick `fallback` / `round-robin` / `fusion` / `capacity` per combo (replaces the old round-robin toggle), with a judge picker for fusion
- **Capacity auto-switch** — reorders models per request so images/PDFs route to capable models first
- **Kiro headless API-key auth** (`ksk_`) + direct `claude↔kiro` route that avoids the lossy OpenAI two-hop pivot
- **Claude auto-ping** — warms the 5h quota window right after reset so a fresh window starts immediately (per-connection toggle)

## Fixes
- **Claude 429**: stop hammering the OAuth usage endpoint — cache resetAt, throttle quota refresh to 3 min, cool down after a 429 (chat unaffected)
- **Usage logs always empty**: missing `await` on `getAdapter()` in `getRecentLogs` made `/api/usage/logs` & `/api/usage/request-logs` return nothing
- **Executors**: strip params unsupported by the provider/model (drops deprecated `temperature` for claude-opus-4 → Anthropic 400)
- **Translator**: derive deterministic tool_call ids for gemini/antigravity → OpenAI so function call/response pair correctly (fixes tool-pairing 400s)
- **Antigravity**: strip `optional` from tool schemas before sending to Gemini
- **Claude-to-OpenAI**: handle OpenAI-format responses in the non-streaming path (e.g. xiaomi-tokenplan)
- **Usage views**: show edited connection names consistently across Providers & Quota Tracker
- **Security**: hardened reverse-proxy local-access trust
- **Security**: SSRF hardening on web fetch

## Internal
- Large **open-sse / translator refactor** (~40 commits): unified provider/model registry (LiteLLM-style `models[]` + `kind` field, 100 co-located registry files), single-sourced media/OAuth/refresh/token URLs, registry-based dispatch for usage & token-refresh, DRY translator concerns (buildUsage, encodeDataUri, finishReasonMap, chunkBuilder, reasoningDelta…), ESM-safe registry init, large-file splits, dead-code removal, and golden/no-regression test gates

# v0.4.80 (2026-06-13)

## Features
- Vercel AI Gateway: support embeddings, images and credit usage (#1183)
- Add MiMo Free no-auth provider (#1789)
- Vertex: support ADC `authorized_user` credential
- Cowork: re-enable Claude Cowork with preset-only stdio MCP
- Codex: bulk add accounts via JSON (#1719)
- Kiro: enable multi-endpoint failover for GenerateAssistantResponse (#1722)

## Fixes
- Security: re-auth on DB export/import + SSRF guard on web fetch
- Auth: real client IP rate-limiting + remote default-password guard
- Cerebras/Mistral: strip unsupported `client_metadata` from downstream requests (#1742)
- SiliconFlow: update baseUrl `.cn` -> `.com` + curate verified model list (#1760)
- Gemini-to-OpenAI: route unsigned thought parts to `reasoning_content` (#1752)
- Claude-to-OpenAI: strip Anthropic billing header from system prompt (#1765)
- Anthropic-compatible: send Bearer auth for third-party gateways (#1795)
- Usage-stats: avoid partial stats on initial SSE race (#1767)
- Proxy: use `export default` in proxy.js for Next.js 16 middleware detection
- Claude passthrough: add body normalization
- GitHub Copilot: refresh missing/expired token on models discovery (#1727) + add mappable gpt-5-mini/gpt-5.4-nano slots for Copilot MITM (#1653)
- Kiro: auto-resolve profileArn to prevent 403 on IDC login, enhance profile ARN resolution, update endpoint to `runtime.us-east-1.kiro.dev` (#1713)
- Tunnel: detect system-installed Tailscale via dual-socket probe (#1723) + non-blocking probes to prevent UI freeze
- CommandCode: force `stream=true` in transformRequest (#1706)
- Qoder: increase timeouts for reasoning models and improve stream handling
- Dashboard: show provider node name instead of connection name in topology (#1770) + show explicit `kind="llm"` combos on combos page (#1684)

## Docs
- README: add Indonesian 9Router tutorial video (#1709)

# v0.4.71 (2026-06-06)

## Features
- Caveman: add wenyan classical Chinese levels and sync upstream prompts; locale-based visibility on endpoint page
- i18n: endpoint exposure notice across multiple languages + Russian README
- Antigravity: add gemini-3.5-flash-extra-low (Low) model
- xiaomi-tokenplan: add Claude-native MiMo V2.5 Pro alias via dedicated executor
- Qoder: fetch latest model + dashboard import-model button (#1642)
- MiniMax: add MiniMax-M3 + update Quota Tracker coding/CN (#1631)

## Fixes
- Codex: harden streaming timeouts (stall/connect raised to 60s, configurable per-provider), accept `response.done` event, and always emit a terminal `response.failed` + `[DONE]` for Responses passthrough when a stream closes, stalls, or aborts before a terminal event — prevents codex clients from hanging (#1648, #1680, #1688, #1618)
- Codex: durable OAuth refresh lifecycle (#1664)
- Tunnel: skip virtual interfaces to prevent false netchange watchdog
- Claude: fix forced tool_choice 400 on cc/ OAuth route (#1592)
- Proxy: raise Next client body limit to 128MB via `NINEROUTER_PROXY_CLIENT_MAX_BODY_SIZE` (#1529, #1572)
- MiniMax: echo `reasoning_content` on follow-up turns to avoid 400 (#1543)
- Kiro: handle 400 on tool-bearing history without client tools; add mappable "auto" model slot; fix binary EventStream crash + add models & TTS tool filtering
- Antigravity: passthrough tab-autocomplete + mark default agent slot mandatory
- Qoder: allow `qmodel_latest` model key (#1638)
- Providers: restore one-connection guard for compatible/embedding nodes
- Model-test: route image/STT probes to their real endpoints, harden STT ping; add opencode-go + xiaomi-tokenplan to connection test (#1576, #1628)

## Improvements
- Dashboard: reorganize menu actions across sidebar/header/profile
- Translator: add data-driven coverage, bug-exposing cases, and real provider smoke tests

# v0.4.66 (2026-05-29)

## Features
- Add Qoder provider: device-flow OAuth, COSY signing, WAF-bypass body encoding, live model catalog, dashboard quota tracker, 11 models (#1372)
- Add new models: Claude Opus 4.8 (Claude Code), GPT 5.4 Mini (Codex)

## Fixes
- DeepSeek thinking mode: echo `reasoning_content` back on follow-up/tool-call turns so OpenCode-free and custom providers no longer 400 with "reasoning_content must be passed back" (#1543)
- Reasoning injector: match deepseek/kimi model ids case-insensitively (covers custom providers using capitalized model names)
- OpenCode suggested-models: include free models without the `-free` suffix, e.g. `big-pickle` (#1535)

## Improvements
- Codex: trim sunset models, keep gpt-5.5 / gpt-5.4 / gpt-5.3-codex family, add gpt-5.4-mini
- volcengine-ark: refresh model list (add DeepSeek-V4-Flash/Pro, drop EOL entries)
- Lower stream stall timeout 35s → 30s for faster hang detection

# v0.4.63 (2026-05-26)

## Fixes
- GitHub Copilot: never route Gemini/Claude models to the `/responses` endpoint; prevents misleading "does not support Responses API" 400s (#1062)
- proxyFetch: restore missing `Readable` import causing runtime `ReferenceError` in DNS-bypass fetch path

## Improvements
- Lower stream stall timeout from 60s → 35s for faster hang detection

# v0.4.62 (2026-05-26)

## Fixes
- Codex: auto-retry when upstream drops mid-stream (no more hangs)
- Codex: fix random 400/404 errors, tool-calling failures, and unstable prompt cache
- MITM: support Antigravity 2.x 
- Sanitize Read tool args to prevent retry loops from non-Anthropic models (#1144)
- Implement json_schema fallback for OpenAI-compatible providers without native Structured Output (#1343)
- Strip empty Read pages argument in OpenAI-to-Claude translator (#1354)
- Forward Gemini output dimensions for embeddings (#1366)
- Resolve setState-in-effect errors in dashboard components (#1362)
- Gemini CLI: reuse stored OAuth project IDs for quota checks and show clearer setup guidance when the project is missing (#1271, #1428)

## Features
- Add Cloudflare Workers proxy deployer and pool integration (#1360)
- Add Deno Deploy relays support and improved proxy pools dashboard layout (#1437)

## Improvements
- Refactor Tunnel into dedicated Cloudflare and Tailscale manager modules
- Refactor tokenRefresh service with in-flight dedup to prevent refresh_token_reused errors

# v0.4.59 (2026-05-21)

## Fixes
- OAuth: fix login flow on Windows

# v0.4.58 (2026-05-21)

## Features
- xAI Grok provider (OAuth, API key, image)
- Provider limits: paginated accounts with page size controls

## Fixes
- Tailscale: fix connection status on Windows (#1300)
- Tunnel: fix false "checking" when tunnel URL is reachable
- Stream: fix pipe errors on client disconnect/abort

# v0.4.55 (2026-05-18)

## Features
- Xiaomi MiMo Token Plan: region selector (Singapore / China / Europe) — keys are cluster-specific
- Antigravity: risk confirmation dialog before first connection
- Gemini CLI: surface upstream retry delay on 429 errors

## Fixes
- MITM: cannot kill process on macOS under sudo (lsof not found in PATH)
- Stream: false-positive stall timeout on Claude reasoning / Kiro responses
- Tunnel: cannot re-enable after disable (stuck state)
- Tunnel: cloudflared error messages now include log tail for easier debugging
- Language switcher: applies selected locale immediately on close (#1234)
- Antigravity OAuth: metadata now matches the official client

## Improvements
- Gemini CLI: bump engine to 0.34.0
- Re-hide `qwen` (OAuth EOL) and `iflow` (not ready) providers

# v0.4.52 (2026-05-17)

## Features
- Add Vercel AI Gateway provider support (#1183)
- rtk: Kiro format tool result compression — handle conversationState.history & currentMessage, preserve error results, ~13.6% savings (#1194)

## Fixes
- openclaw: normalize agent.model object form `{primary, fallbacks}` before .startsWith → fix TypeError & 'not configured' status (#1216)
- Usage Details pagination: stay inside mobile viewport <640px (#1218)
- Fix test model error
- Fix MIMO provider in Codex
- Disable log file creation when using MITM AG

# v0.4.50 (2026-05-16)

## Fixes
- Fix duplicate tray icon on macOS when hiding to tray
- Fix tray not showing in background mode on macOS
- Fix hide to tray broken on Windows/Linux
- Fix Shutdown button in web UI not working

# v0.4.49 (2026-05-16)

## Features
- Add Kiro provider support: full request/response translation, live model listing, reasoning content support
- Add `buildOutput` RTK filter with autodetect for npm/yarn/cargo build logs
- Add MITM warning notification in tray and dashboard

## Improvements
- Add modalities (input/output) to model configuration for OpenCode
- Fix tray hide-to-tray: keep current process alive instead of spawning detached child (fixes macOS NSStatusItem ghost icon)
- Fix tray kill: graceful shutdown with SIGTERM/SIGKILL escalation
- Fix SIGHUP handling so macOS terminal close doesn't kill tray process
- Hide deprecated providers (qwen, iflow, antigravity)
- Update i18n across 32 languages

## Fixes
- Fix model check (test-models) blocked by dashboardGuard: pass machineId-based CLI token in internal self-calls

# v0.4.46 (2026-05-15)

## Breaking Changes
- Tunnel public URL changed — old tunnel links no longer work, please reconnect to get the new URL

# v0.4.44 (2026-05-15)

## Features
- Add Blackbox provider with `bb` alias (#1143)
- Add Xiaomi token plan provider
- Enhance model select modal UX + modal traffic lights (#1111)
- Default Usage dashboard period to Today (#1141)

## Fixes
- Fix Cowork model selection and Windows CLI packaging (#1129)
- Update provider name retrieval for compatibility provider (#1135)
- Update JWT_SECRET handling

# v0.4.41 (2026-05-14)

## Features
- Add jcode CLI tool integration with auto-configuration (#1047)
- Redesign CLI Tools dashboard: grid layout (1/2/3 cols) + dedicated detail page per tool
- Add drag-and-drop reordering for combo models (#1108)
- Add Today period option to Usage & Analytics (#1063)
- Add DeepSeek V4 Pro effort aliases (#950)

## Fixes
- fix(autostart): work on nvm + npm 9/10, actually register with launchctl (#1104, fixes #1082)
- Fix Ollama usage not tracked/shown in UI (#1102)
- fix(opencode): preserve DeepSeek reasoning content (#1099, fixes #1093)
- Fix TUI input lag (replace enquirer with native readline, persistent raw mode)
- fix(ui): show API key row actions on mobile (#1112)

## Improvements
- Sync DeepSeek TUI card style with other CLI tools (badges, layout, manual config modal)
- Add official logos for Amp CLI, jcode, Qwen Code (replace generic icons)
- Resize deepseek-tui icon 1024→128 with padding for visual consistency

# v0.4.39 (2026-05-14)

## Fixes
- fix(docker): restore `/app/server.js` (v0.4.38 regression)

# v0.4.38 (2026-05-13)

## Features
- Add DeepSeek TUI as CLI tool in dashboard (#1088)

## Fixes
- Fix broken Docker image in v0.4.36/v0.4.37 (#1096, #1097)

## Improvements
- Clean Docker tags + clearer pulls badge

# v0.4.37 (2026-05-13)

## Improvements
- Security hardening — upgrade recommended

# v0.4.36 (2026-05-13)

## Features
- Add MiniMax TTS provider support (#1043)
- Docker images now published on both Docker Hub (`decolua/9router`) and GHCR — pull from your preferred registry

## Improvements
- Replace browser confirm dialogs with custom ConfirmModal (#1060)

## Fixes
- Fix Docker `Cannot find module 'next'` error in standalone build
- Restore /app/server.js in Docker standalone build (#1064, #1067)
- Fix CLI TUI menu arrow-key escape sequences leaking (^[[A^[[B)
- Switch macOS/Linux tray to systray2 fork (fixes Kaspersky AV false-positive) (#1080)
- Fix zoom controls contrast in topology view (#1066)// retry build
