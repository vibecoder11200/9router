import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const readSource = (relativePath) =>
  readFile(fileURLToPath(new URL(relativePath, import.meta.url)), "utf8");

describe("Codex settings refresh", () => {
  it("bypasses cached status after applying a selected endpoint", async () => {
    const [routeSource, cardSource] = await Promise.all([
      readSource("../../src/app/api/cli-tools/codex-settings/route.js"),
      readSource("../../src/app/(dashboard)/dashboard/cli-tools/components/CodexToolCard.js"),
    ]);

    // Route Handlers already run on the server; a Server Action directive would reject this export.
    expect(routeSource).not.toContain('"use server";');
    expect(routeSource).toContain('export const dynamic = "force-dynamic";');
    expect(cardSource).toContain('fetch("/api/cli-tools/codex-settings", { cache: "no-store" })');
    expect(cardSource).toContain("setSelectedApiKey(apiKey);");
    expect(cardSource).toContain("setCustomBaseUrl(baseUrl);");
  });

  it("keeps an unmatched active URL selected (v0.6.98 upstream picker rewrite)", async () => {
    const selectorSource = await readSource("../../src/app/(dashboard)/dashboard/cli-tools/components/BaseUrlSelect.js");

    // Upstream v0.6.x rewrote BaseUrlSelect into a modal picker: the old
    // "unmatched URL lands in the custom input slot" (`if (current) {…}`)
    // became "unmatched URL stays the selected value" — `desired` (the
    // normalized active URL) is passed straight to onChange, and the display
    // falls back to the raw value when no option label matches. Same invariant,
    // new shape; asserting the fork's old source text would test nothing.
    expect(selectorSource).toContain("onChange(match ? match.url : desired);");
    expect(selectorSource).toContain('const displayValue = selected?.label || value || "Select endpoint";');
  });
});
