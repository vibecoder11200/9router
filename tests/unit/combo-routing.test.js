import { describe, it, expect, beforeEach } from "vitest";

import { getRotatedModels, resetComboRotation } from "../../open-sse/services/combo.js";

describe("combo round-robin routing", () => {
  beforeEach(() => {
    resetComboRotation();
  });

  it("keeps existing one-request round-robin behavior by default", () => {
    const models = ["provider/model-a", "provider/model-b"];

    const firstChoices = Array.from({ length: 4 }, () => (
      getRotatedModels(models, "code-xhigh", "round-robin")[0]
    ));

    expect(firstChoices).toEqual([
      "provider/model-a",
      "provider/model-b",
      "provider/model-a",
      "provider/model-b",
    ]);
  });

  it("sticks to each combo model for the configured number of requests", () => {
    const models = ["provider/model-a", "provider/model-b"];

    const firstChoices = Array.from({ length: 6 }, () => (
      getRotatedModels(models, "code-xhigh", "round-robin", 2)[0]
    ));

    expect(firstChoices).toEqual([
      "provider/model-a",
      "provider/model-a",
      "provider/model-b",
      "provider/model-b",
      "provider/model-a",
      "provider/model-a",
    ]);
  });

  it("tracks sticky rotation independently per combo", () => {
    const models = ["provider/model-a", "provider/model-b"];

    expect(getRotatedModels(models, "code-high", "round-robin", 2)[0]).toBe("provider/model-a");
    expect(getRotatedModels(models, "code-xhigh", "round-robin", 2)[0]).toBe("provider/model-a");
    expect(getRotatedModels(models, "code-high", "round-robin", 2)[0]).toBe("provider/model-a");
    expect(getRotatedModels(models, "code-high", "round-robin", 2)[0]).toBe("provider/model-b");
    expect(getRotatedModels(models, "code-xhigh", "round-robin", 2)[0]).toBe("provider/model-a");
  });

  it("does not rotate fallback combos", () => {
    const models = ["provider/model-a", "provider/model-b"];

    expect(getRotatedModels(models, "code-xhigh", "fallback", 2)).toEqual(models);
    expect(getRotatedModels(models, "code-xhigh", "fallback", 2)).toEqual(models);
  });

  it("pins the starting model to the session when session-sticky is on", () => {
    const models = ["provider/model-a", "provider/model-b", "provider/model-c"];

    const starts = Array.from({ length: 5 }, () => (
      getRotatedModels(models, "code-xhigh", "round-robin", 1, "conversation-1", true)[0]
    ));

    expect(new Set(starts).size).toBe(1);
    expect(starts[0]).toBeTruthy();
  });

  it("spreads different sessions across combo models without touching the counter", () => {
    const models = ["provider/model-a", "provider/model-b", "provider/model-c"];

    const picked = new Set(
      Array.from({ length: 12 }, (_, i) => (
        getRotatedModels(models, "code-xhigh", "round-robin", 1, `conversation-${i}`, true)[0]
      ))
    );

    expect(picked.size).toBeGreaterThan(1);
    // Session-sticky mode never advances the global rotation: the no-session
    // call that follows still starts at the first model.
    expect(getRotatedModels(models, "code-xhigh", "round-robin", 1)[0]).toBe("provider/model-a");
  });

  it("keeps the legacy rotation when the session id is missing", () => {
    const models = ["provider/model-a", "provider/model-b"];

    expect(getRotatedModels(models, "code-xhigh", "round-robin", 1, null, true)[0]).toBe("provider/model-a");
    expect(getRotatedModels(models, "code-xhigh", "round-robin", 1, null, true)[0]).toBe("provider/model-b");
  });
});
