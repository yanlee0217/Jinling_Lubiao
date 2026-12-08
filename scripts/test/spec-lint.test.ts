import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lintSpec } from "../spec-lint.ts";

const id = (...p: string[]) => p.join("-"); // keeps fixture IDs out of this file's own text

function repo(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "lint-"));
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), body);
  }
  return root;
}
const decisions = `**${id("D", "001")} (LOCKED)** x\n`;
const reqs = (row: string) => `| ID | Requirement | Decision | Verify |\n|---|---|---|---|\n${row}\n`;

describe("lintSpec", () => {
  it("REQ-PROC-01 passes a consistent repo", () => {
    const r = id("REQ", "AAA", "01");
    const root = repo({
      "docs/DECISIONS.md": decisions,
      "docs/REQUIREMENTS.md": reqs(`| ${r} | thing | ${id("D", "001")} | U |`),
      "packages/p/test/a.test.ts": `it("${r} works", () => {});`,
    });
    expect(lintSpec(root).errors).toEqual([]);
  });
  it("REQ-PROC-01 fails when a test cites a requirement that does not exist", () => {
    const r = id("REQ", "AAA", "01");
    const root = repo({
      "docs/DECISIONS.md": decisions,
      "docs/REQUIREMENTS.md": reqs(`| ${r} | thing | ${id("D", "001")} | U |`),
      "packages/p/test/a.test.ts": `it("${id("REQ", "ZZZ", "99")} works", () => {});`,
    });
    expect(lintSpec(root).errors.join("\n")).toContain(id("REQ", "ZZZ", "99"));
  });
  it("REQ-PROC-01 fails when a requirement cites an unknown decision", () => {
    const root = repo({
      "docs/DECISIONS.md": decisions,
      "docs/REQUIREMENTS.md": reqs(`| ${id("REQ", "AAA", "01")} | thing | ${id("D", "777")} | U |`),
    });
    expect(lintSpec(root).errors.join("\n")).toContain(id("D", "777"));
  });
  it("REQ-PROC-01 fails when a requirement has no verification", () => {
    const root = repo({
      "docs/DECISIONS.md": decisions,
      "docs/REQUIREMENTS.md": reqs(`| ${id("REQ", "AAA", "01")} | thing | ${id("D", "001")} |  |`),
    });
    expect(lintSpec(root).errors.join("\n")).toMatch(/no verification/);
  });
  it("REQ-PROC-01 fails when a test file cites no requirement", () => {
    const root = repo({
      "docs/DECISIONS.md": decisions,
      "docs/REQUIREMENTS.md": reqs(`| ${id("REQ", "AAA", "01")} | thing | ${id("D", "001")} | U |`),
      "packages/p/test/b.test.ts": `it("works", () => {});`,
    });
    expect(lintSpec(root).errors.join("\n")).toContain("b.test.ts");
  });
  it("REQ-PROC-01 reports automated requirements that no test covers yet", () => {
    const root = repo({
      "docs/DECISIONS.md": decisions,
      "docs/REQUIREMENTS.md": reqs(`| ${id("REQ", "AAA", "01")} | thing | ${id("D", "001")} | U |`),
    });
    expect(lintSpec(root).uncovered).toEqual([id("REQ", "AAA", "01")]);
  });
});
