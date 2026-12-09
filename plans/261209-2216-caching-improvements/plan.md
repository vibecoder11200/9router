# Caching improvements across 9router and goclaw

- Status: implemented, not committed/deployed (2026-12-09 23:55)
- Date: 2026-12-09 22:16 (Asia/Saigon)
- Repos: `D:/9router-mod/9router` (JS), `D:/goclaw` (Go)
- Source recommendation: `plans/reports/research-261209-2119-caching-where-to-improve.md`

## Outcome

9router preserves a stable prompt-cache key across translation and routes the same session to the same account/model. goclaw declares 9router as cache-capable, sends a stable `prompt_cache_key`, and keeps its system/tool prefix deterministic. Cache reads become measurable and stable instead of silently zero.

## Constraints

- No commit, deploy, or production DB change without explicit authorization.
- Preserve existing public behavior except the intentional `prompt_cache_key` translation change.
- Keep provider-specific stripping (NVIDIA etc.) intact.
- Match existing code style; KISS/DRY; no response cache.
- Run focused tests in each repo; do not weaken existing tests.

## Non-goals

- Rewriting goclaw's agent loop or 9router's transport layer.
- New response/semantic cache.
- Changing model pricing or provider catalogs.
- UI redesign beyond exposing the new routing option where practical.

## Phases

### Phase 1 — 9router key preservation

Files:
- `open-sse/translator/request/openai-responses.js`
- `open-sse/translator/formats/responsesApi.js`
- `tests/unit/responses-prompt-cache-key-3216.test.js`

Steps:
1. Stop deleting `prompt_cache_key` on Responses→Chat translation.
2. Keep provider-specific stripping for NVIDIA via `stripUnsupportedParams`.
3. Update the translation test to assert preservation; add a test for `convertResponsesApiFormat`.

Acceptance: Chat→Responses and Responses→Chat both preserve the key; NVIDIA still strips it.

### Phase 2 — 9router session affinity

Files:
- `src/sse/services/auth.js`
- `src/sse/handlers/chat.js`
- `open-sse/services/combo.js`
- tests under `tests/unit/`

Steps:
1. Add `session-sticky` account strategy using a stable SHA-256 hash over sorted connection IDs; fall back to round-robin when no session ID.
2. Pass `sessionId` from `handleSingleModelChat` into `getProviderCredentials`.
3. Make combo round-robin session-affine when `sessionId` and `sessionSticky` are present; keep the existing global rotation for no-session calls.
4. Add debug logs for the chosen key/account.
5. Add auth and combo tests.

Acceptance: same session selects the same account and combo model; different sessions distribute; no-session behavior unchanged; existing combo tests pass.

### Phase 3 — goclaw cache capability and prefix determinism

Files:
- `internal/providers/capabilities.go`
- `internal/providers/openai_config.go`
- `internal/providers/openai_request.go`
- `internal/providers/middleware_cache.go`
- `internal/providers/aimlapi.go`
- `internal/http/providers.go`
- `internal/store/provider_store.go`
- `internal/agent/loop_pipeline_callbacks.go`
- `internal/pipeline/prune_stage.go`
- `internal/tools/telegram_manager.go`
- provider tests

Steps:
1. Add `PromptCache` capability and an OpenAI provider flag/option; enable for native OpenAI, custom AIMLAPI/9router bases, and `prompt_cache: true` provider settings.
2. Inject `prompt_cache_key` for `PromptCache` providers; keep retention native-only.
3. Use `CacheControl || PromptCache` in the prune TTL gate and `supportsPromptCacheParams`.
4. Split the system prompt at `CacheBoundaryMarker` for cache-capable proxy providers; strip the marker.
5. Sort enum/required arrays in tool schemas for deterministic bytes; fix Telegram enum map iteration.
6. Add tests for capability, middleware, system split, tool determinism, prune gate.

Acceptance: goclaw sends a stable key to 9router, keeps system/tools byte-stable, and enables cache-aware prune; `go test` affected packages pass.

### Phase 4 — Verification and documentation

1. Run 9router focused + related tests and `node --check`.
2. Run goclaw affected package tests and `gofmt`.
3. Run `detect_changes`/impact checks for 9router.
4. Update the research report with implementation status and limitations.

## Risks

- Multiple system messages may be rejected by some strict OpenAI-compatible providers; split is gated to cache-capable proxy providers only.
- New `session-sticky` strategy changes account selection only when explicitly configured; round-robin fallback remains.
- Preserving `prompt_cache_key` could reach providers that reject unknown fields; known rejectors stay in the strip list.

## Rollback

Revert the phase commits/files; no schema or data migration is introduced. Provider behavior falls back to the existing defaults when the new settings/strategy are absent.

## Implementation record

### 9router

- `open-sse/translator/request/openai-responses.js`, `open-sse/translator/formats/responsesApi.js` — `prompt_cache_key` preserved through Responses ↔ Chat.
- `open-sse/utils/sessionManager.js` — `resolveRoutingSessionId()`: client signal or assistant-text hash, never a random id.
- `src/sse/services/auth.js` — `session-sticky` strategy via SHA-256 over sorted connection ids; read-only hot path; round-robin fallback.
- `src/sse/handlers/chat.js` — routing session passed to `getProviderCredentials`; combo branch uses the same resolver.
- `open-sse/services/combo.js` — `getRotatedModels(..., sessionId, sessionSticky)`; hash-derived start index, global counter untouched.
- `open-sse/handlers/chatCore/requestDetail.js`, `streamingHandler.js`, `nonStreamingHandler.js`, `sseToJsonHandler.js` — `SID` tag on the `📊 DONE` line next to the cache-read count.
- UI: `profile/page.js`, `providers/[id]/page.js`, `providers/components/ConnectionsCard.js` — Session Sticky toggle (global + per-provider override).
- Tests: `tests/unit/auth-session-sticky.test.js` (new), `tests/unit/combo-routing.test.js` (+3), `tests/unit/responses-prompt-cache-key-3216.test.js` (updated +1).

Evidence: 26/26 tests in the four affected files pass. Full `tests/unit` run fails 25 files, identical to the stashed HEAD baseline, so no new regressions.

### goclaw

- `internal/providers/capabilities.go`, `openai_config.go` — `PromptCache` capability and `WithPromptCache`.
- `internal/providers/aimlapi.go` — enabled for custom `api_base` (the 9router route).
- `internal/providers/middleware_cache.go` — inject the key for native or `PromptCache`; retention stays native-only.
- `internal/store/provider_store.go` — `prompt_cache` setting.
- `internal/http/providers.go` — settings applied for AIMLAPI and the default OpenAI branch (custom base enables by default).
- `internal/agent/loop_pipeline_callbacks.go` — `supportsPromptCacheParams` accepts any `PromptCache` provider.
- `internal/pipeline/prune_stage.go` — cache-TTL gate uses `CacheControl || PromptCache`.
- `internal/providers/openai_request.go` — system prefix split at `CacheBoundaryMarker`; tools canonicalized.
- `internal/providers/schema_canonical.go` (new) — `CanonicalizeSchemaArrays` for `enum`/`required`, non-mutating.
- `internal/tools/telegram_manager.go` — enum sorted at the source.
- Tests: `openai_prompt_cache_test.go` (new), `schema_canonical_test.go` (new), plus cases in `middleware_cache_test.go`, `loop_pipeline_callbacks_test.go`, `provider_store_test.go`, `stages_test.go`.

Evidence: `go build ./...` and `go vet` clean; `go test ./internal/providers ./internal/pipeline` pass; new agent test passes. `./internal/agent` has 7 failures from Windows path handling that fail identically on HEAD.

### Not done

- Toolset freeze within a session (agent policy, separate decision).
- `prompt_cache` UI control in goclaw (settings key works through the provider API; the target AIMLAPI route needs no setting).
- Commit, deploy, and the live cross-mode measurement.
