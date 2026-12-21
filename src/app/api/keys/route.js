import { NextResponse } from "next/server";
import { getApiKeys, createApiKey, getApiKeyHashNameMap } from "@/lib/localDb";
import { getApiKeyPeriodUsage } from "@/lib/db/index.js";
import { getConsistentMachineId } from "@/shared/utils/machineId";
import { keyLimitStatus, validateKeyLimitInput } from "@/shared/utils/keyLimits.js";

export const dynamic = "force-dynamic";

// GET /api/keys - List API keys
export async function GET() {
  try {
    const keys = await getApiKeys();
    // Current-period usage for the dashboard meter; only keys with a limit/expiry.
    // Fork S7: usage rows key by the RAW key while listings carry only the
    // masked display value, so the meter cannot match on the listed `key`.
    // The hash map is server-side only (rowToKey never exposes keyHash); its
    // meta carries the key id, so invert it here and hand the repo the row's
    // hash — getApiKeyPeriodUsage then attributes spend by hashing the
    // window's distinct usage keys against it.
    const hashById = new Map([...(await getApiKeyHashNameMap()).entries()].map(([hash, meta]) => [meta.id, hash]));
    for (const k of keys) {
      if (!k.limit) continue;
      const hash = hashById.get(k.id) || null;
      // Corrupted rows (hash missing from the map) would silently meter 0 —
      // warn so an unmetered limit stays observable.
      if (!hash) console.warn(`api/keys: key ${k.id} has a limit but no keyHash in the map; meter reads 0`);
      k.limitStatus = keyLimitStatus(k, await getApiKeyPeriodUsage(k.key, k.limit.reset, undefined, hash));
    }
    // Global flag so the Endpoint page can show the re-key banner (phase-03).
    return NextResponse.json({ keys, needsRekey: keys.some((k) => k.needsRekey === true) });
  } catch (error) {
    console.log("Error fetching keys:", error);
    return NextResponse.json({ error: "Failed to fetch keys" }, { status: 500 });
  }
}

// POST /api/keys - Create new API key
export async function POST(request) {
  try {
    const body = await request.json();
    const { name } = body;

    if (!name) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const limits = validateKeyLimitInput(body);
    if (!limits.ok) return NextResponse.json({ error: limits.error }, { status: 400 });

    // Always get machineId from server
    const machineId = await getConsistentMachineId();
    const apiKey = await createApiKey(name, machineId, limits.value);

    return NextResponse.json({
      key: apiKey.key,
      name: apiKey.name,
      id: apiKey.id,
      machineId: apiKey.machineId,
    }, { status: 201 });
  } catch (error) {
    console.log("Error creating key:", error);
    return NextResponse.json({ error: "Failed to create key" }, { status: 500 });
  }
}
