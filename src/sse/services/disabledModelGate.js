import { getDisabledByProvider } from "@/lib/db/index.js";
import { PROVIDER_ID_TO_ALIAS } from "@/shared/constants/models";
import { stripThinkingSuffix } from "open-sse/translator/concerns/thinkingUnified.js";

// Disabled-model gate for the CHAT ROUTING layer.
//
// The dashboard has always let users hide a model (kv scope "disabledModels",
// keyed by provider alias), and /v1/models correctly filters those ids out of
// the listing — but the chat path never consulted the flag, so a client that
// calls the id directly still burned a full upstream attempt (credentials,
// proxy egress, lane slot) on a model the user had already disabled. This
// module is the single chat-side enforcement point: handleSingleModelChat
// calls it right after getModelInfo resolves provider+model, before any
// credential lookup, and fails fast with an explicit error naming the flag.
//
// Keying mirrors /api/v1/models' isDisabled(): a row may be keyed by EITHER
// the provider alias or the provider id, so both are checked. The requested
// id is normalized with the shared thinking-suffix stripper FIRST — the
// suffix ("model(low)") is only unwrapped later in chatCore, and without the
// strip a suffixed call would bypass the gate entirely.

/** HTTP status for a disabled-model rejection. 403, not 404: the model EXISTS
 * (it is merely hidden from listings) — the call is REFUSED by local policy.
 * 404 would mislead clients into "typo" retries. */
export const DISABLED_MODEL_HTTP_STATUS = 403;

export async function isModelDisabled(providerId, modelId) {
  if (!providerId || !modelId) return false;
  const clean = stripThinkingSuffix(modelId);
  const alias = PROVIDER_ID_TO_ALIAS[providerId] || providerId;
  // Rows are usually keyed by alias ("oc"); fall back to the id keying so a
  // disabled row written through either surface still matches.
  const [byAlias, byId] = await Promise.all([
    getDisabledByProvider(alias),
    alias === providerId ? Promise.resolve([]) : getDisabledByProvider(providerId),
  ]);
  return byAlias.includes(clean) || byId.includes(clean);
}

/** Error body text for a disabled-model rejection (errorResponse payload). */
export function disabledModelMessage(providerId, modelId) {
  const label = PROVIDER_ID_TO_ALIAS[providerId] || providerId;
  return `Model ${label}/${stripThinkingSuffix(modelId)} is disabled in 9router settings — enable it on the provider page to route requests to it.`;
}
