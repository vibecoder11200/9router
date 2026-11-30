import { FREE_PROVIDERS } from "@/shared/constants/providers.js";

/**
 * True for no-auth free-lane providers (e.g. OpenCode Free, "Bearer public").
 * Every chat-shaped probe against them spends REAL free-tier quota, and all
 * probes share the process-wide stable session (noAuth virtual connection),
 * hopping it across every tested exit IP — the exact pattern the upstream
 * gate flags, which then 429s the user's own traffic (same policy as the
 * dashboard Test button, upstream PR #5193 / issue #5149). Filter probes
 * against such providers must judge nodes by tunnel connectivity instead of
 * a chat completion.
 */
export function isNoAuthFreeChatProvider(providerId) {
  return FREE_PROVIDERS?.[providerId]?.noAuth === true;
}

/**
 * True when a freeChatProbe failure measured the shared free lane's queue
 * instead of the exit node it names. The lane caps itself at 3 concurrent
 * children, so a saturated queue surfaces as a probe timeout (or the lane's
 * own "saturated" refusal) — never as evidence that a particular config is
 * dead. One such run recorded 1,243 timed-out configs as node failures while
 * a single lane was the bottleneck, so callers abort the run instead of
 * writing a verdict the probe never made.
 *
 * Only opt-in chat probes qualify: with freeChatProbe off the probe is a
 * tunnel check, where a timeout IS a fact about the node.
 */
export function isFreeLaneProbeStarvation({ provider, error, freeChatProbe = false } = {}) {
  if (freeChatProbe !== true || !isNoAuthFreeChatProvider(provider)) return false;
  if (error?.name === "TimeoutError") return true;
  return /free lane saturated|free lane unavailable|OPENCODE_FREE_LANE_UNAVAILABLE/i
    .test(String(error?.message || error || ""));
}

/**
 * True when a free-lane chat probe was refused because the exit IP's daily
 * free-tier bucket is spent (HTTP 429 `FreeUsageLimitError`). Every free model
 * draws from that one per-IP bucket, so a verdict recorded here would blame
 * this config for a fact about the whole IP — one exhausted morning produced
 * 1,110 "node failed" rows that no probe ever measured. Callers abort the run
 * and wait out `retry-after` instead.
 *
 * Only opt-in chat probes qualify: with freeChatProbe off the probe never
 * spends quota, so a 429 can only come from somewhere else.
 */
export function isFreeLaneQuotaExhausted({ provider, status, error, freeChatProbe = false } = {}) {
  if (freeChatProbe !== true || !isNoAuthFreeChatProvider(provider)) return false;
  if (Number(status) === 429) return true;
  return /FreeUsageLimitError|Free usage limit reached/i
    .test(String(error?.message || error || ""));
}

/** `retry-after` header → seconds, or null when absent/unparsable. */
export function parseRetryAfterSec(headers) {
  const raw = headers?.get?.("retry-after");
  const sec = Number(raw);
  return Number.isFinite(sec) && sec > 0 ? sec : null;
}

/**
 * Shared request payload for the Model Proxy Filter probes (spawn-mode
 * testSingleConfigWithModel and api-mode probeModelViaChatCore).
 *
 * `max_tokens` is deliberately omitted. Upstreams enforce different minimum
 * caps — e.g. opencode's muse-spark-1.2-contributor-free rejects anything
 * below 16 with HTTP 400, which made every xray config "fail" regardless of
 * proxy quality — and OpenAI reasoning models reject `max_tokens` outright in
 * favor of `max_completion_tokens`. With the field absent, each upstream
 * applies its own default, and target-format translators that require it
 * inject one during translation (openai→claude and openai→commandcode:
 * adjustMaxTokens/DEFAULT_MAX_TOKENS; openai→gemini simply omits the optional
 * maxOutputTokens). The probe's pass/fail signal is
 * HTTP 2xx, so the uncapped reply length only affects latency, which is
 * bounded by the job's timeoutMs.
 */
export function buildModelProbeBody(modelInfo) {
  return {
    model: `${modelInfo.provider}/${modelInfo.model}`,
    stream: false,
    messages: [{ role: "user", content: "hi" }],
  };
}

/**
 * Bound a model probe by timeoutMs. On timeout the rejection propagates to
 * the filter's per-config catch (config marked failed with "Probe timed
 * out ..."), freeing the worker instead of letting a slow-generating model
 * hold it indefinitely. `onTimeout` lets the caller kill the LOSING request
 * (e.g. abort the probe's AbortController feeding handleChatCore's abortSignal)
 * so a hung upstream cannot linger holding the pending slot and a socket —
 * previously the abandoned handleChatCore ran on until the usage tracker's
 * 60s force-stop cleared its pending entry. A late rejection of the losing
 * promise is swallowed so it can never surface as an unhandled rejection
 * after the race settles.
 */
export function withProbeTimeout(probePromise, timeoutMs, label = "", onTimeout = null) {
  if (!(Number(timeoutMs) > 0)) return probePromise;
  probePromise.catch(() => {});
  let timer = null;
  return Promise.race([
    probePromise,
    new Promise((_, reject) => {
      const err = new Error(`Probe timed out after ${timeoutMs}ms${label ? ` (${label})` : ""}`);
      err.name = "TimeoutError";
      timer = setTimeout(() => {
        try { onTimeout?.(); } catch { /* abort hook must not mask the timeout rejection */ }
        reject(err);
      }, timeoutMs);
    }),
  ]).finally(() => clearTimeout(timer));
}
