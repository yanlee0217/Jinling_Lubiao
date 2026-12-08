import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export interface LintResult {
  errors: string[];
  /** Automated (U/I/E/O) requirements that no test cites yet. Informational unless --strict. */
  uncovered: string[];
}

const REQ_RE = /REQ-[A-Z]+-\d+/g;
const D_RE = /D-\d{3}/g;
const SKIP = new Set(["node_modules", ".git", "dist", ".superpowers", "research"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

export function lintSpec(root: string): LintResult {
  const errors: string[] = [];
  const read = (rel: string) => (existsSync(join(root, rel)) ? readFileSync(join(root, rel), "utf8") : "");

  const decisionIds = new Set(read("docs/DECISIONS.md").match(D_RE) ?? []);
  const reqs = new Map<string, { decisions: string[]; verify: string }>();
  for (const line of read("docs/REQUIREMENTS.md").split("\n")) {
    const cells = line.split("|").map((c) => c.trim());
    const id = cells[1];
    if (!id || !/^REQ-[A-Z]+-\d+$/.test(id)) continue;
    reqs.set(id, { decisions: cells[3]?.match(D_RE) ?? [], verify: cells[4] ?? "" });
  }

  for (const [id, r] of reqs) {
    if (!r.verify) errors.push(`${id}: requirement has no verification`);
    for (const d of r.decisions) if (!decisionIds.has(d)) errors.push(`${id}: cites unknown decision ${d}`);
  }

  const cited = new Set<string>();
  const testFiles = walk(root).filter((p) => /\.(test|spec)\.ts$/.test(p));
  for (const file of testFiles) {
    const ids = readFileSync(file, "utf8").match(REQ_RE) ?? [];
    const rel = relative(root, file);
    if (ids.length === 0) errors.push(`${rel}: test file cites no requirement`);
    for (const id of ids) {
      cited.add(id);
      if (!reqs.has(id)) errors.push(`${rel}: cites unknown requirement ${id}`);
    }
  }

  const uncovered = [...reqs]
    .filter(([id, r]) => /[UIEO]/.test(r.verify) && !cited.has(id))
    .map(([id]) => id);
  return { errors, uncovered };
}

if (import.meta.main) {
  const strict = process.argv.includes("--strict");
  const { errors, uncovered } = lintSpec(process.cwd());
  for (const e of errors) console.error(`spec-lint: ${e}`);
  if (uncovered.length) console.log(`spec-lint: ${uncovered.length} automated requirements not yet covered by a test`);
  if (errors.length || (strict && uncovered.length)) process.exit(1);
  console.log("spec-lint: ok");
}
