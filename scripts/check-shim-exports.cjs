// Sweep every `import { ... } from "@/lib/localDb|usageDb"` across the codebase
// and verify each named import exists in the shim's re-export list. Catches the
// class of CI failure where webpack only warns on a missing named export but
// the strict Turbopack check errors ("Export X doesn't exist in target module").
const fs = require("fs");
const path = require("path");

const shimNames = {};
for (const f of ["src/lib/localDb.js", "src/lib/usageDb.js"]) {
  const src = fs.readFileSync(f, "utf8");
  const body = src.slice(src.indexOf("export {") + 9, src.indexOf("} from"));
  const names = new Set(
    body.split(/[,\n]/).map((s) => s.trim()).filter((s) => /^[A-Za-z_$][\w$]*$/.test(s))
  );
  shimNames[f.replace(/\.js$/, "")] = names;
}

const missing = {};
function scan(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name).split(path.sep).join("/");
    if (e.isDirectory()) {
      if (!/node_modules|\.next|\.git/.test(e.name)) scan(p);
    } else if (/\.(js|jsx|mjs)$/.test(e.name)) {
      const src = fs.readFileSync(p, "utf8");
      for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*"(@\/lib\/(?:localDb|usageDb)(?:\.js)?)"/g)) {
        const shim = m[2].replace("@/lib/", "src/lib/").replace(/\.js$/, "");
        for (const name of m[1].split(",").map((s) => s.trim().split(/\s+as\s+/)[0]).filter(Boolean)) {
          if (shimNames[shim] && !shimNames[shim].has(name)) {
            (missing[shim] = missing[shim] || []).push(`${name}  <-  ${p}`);
          }
        }
      }
    }
  }
}
scan("src");
scan("open-sse");
scan("cli/app");
console.log(Object.keys(missing).length ? JSON.stringify(missing, null, 1) : "ALL SHIM IMPORTS RESOLVE");
