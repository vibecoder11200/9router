import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, expect } from "vitest";
import * as hb from "harfbuzzjs";
import fontverter from "fontverter";
import { collectCandidates } from "../../scripts/build-icon-font.mjs";

// The dashboard ships a subset icon font (scripts/build-icon-font.mjs). A name
// that is used in src but missing from the committed subset renders as literal
// text instead of a glyph — the sidebar "NOTIFICATIONS" regression. This test
// fails when src gains an icon the committed font does not cover.

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const SOURCE_FONT = join(ROOT, "node_modules/material-symbols/material-symbols-outlined.woff2");
const SUBSET_FONT = join(ROOT, "src/app/fonts/material-symbols-outlined.woff2");

async function loadFont(path) {
  const woff2 = await readFile(path);
  const ttf = await fontverter.convert(woff2, "truetype");
  const face = new hb.Face(new hb.Blob(ttf));
  return { face, font: new hb.Font(face) };
}

function glyphCount(font, text) {
  const buffer = new hb.Buffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  hb.shape(font, buffer);
  return buffer.getGlyphInfos().map((info) => info.codepoint);
}

describe("icon font subset", () => {
  it("covers every icon name used in the app", async () => {
    const source = await loadFont(SOURCE_FONT);
    const subset = await loadFont(SUBSET_FONT);
    const candidates = await collectCandidates(ROOT);

    const icons = [...candidates].filter((name) => {
      const glyphs = glyphCount(source.font, name);
      return glyphs.length === 1 && glyphs[0] !== 0;
    });
    expect(icons.length).toBeGreaterThan(50);

    const missing = icons.filter((name) => {
      const glyphs = glyphCount(subset.font, name);
      return glyphs.length !== 1 || glyphs[0] === 0;
    });

    expect(missing, "run `npm run icons:subset` to regenerate the committed font").toEqual([]);
  }, 60000);

  it("covers the icons that come from public/donate.json", async () => {
    const subset = await loadFont(SUBSET_FONT);
    const donate = JSON.parse(await readFile(join(ROOT, "public/donate.json"), "utf8"));
    const icons = [...new Set((donate.channels || []).map((channel) => channel.icon).filter(Boolean))];
    expect(icons.length).toBeGreaterThan(0);

    const missing = icons.filter((name) => {
      const glyphs = glyphCount(subset.font, name);
      return glyphs.length !== 1 || glyphs[0] === 0;
    });

    expect(missing, "run `npm run icons:subset` after editing public/donate.json").toEqual([]);
  }, 60000);
});
