import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { stringify } from "yaml";
import { initializeProject } from "../src/init.js";
import { findUnsupportedKeywords, runProjectCheck, validateAgainstSchema } from "../src/check.js";

const NOW = new Date("2026-12-01T12:00:00Z");

function git(root, ...args) {
  execFileSync("git", ["-C", root, ...args], { stdio: "ignore", env: { ...process.env, GIT_AUTHOR_DATE: process.env.GIT_DATE, GIT_COMMITTER_DATE: process.env.GIT_DATE } });
}

function commitAt(root, date, message) {
  process.env.GIT_DATE = date;
  git(root, "add", "-A");
  git(root, "-c", "user.email=t@example.invalid", "-c", "user.name=t", "commit", "-qm", message);
}

function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "foundry-check-"));
  initializeProject({ projectPath: root });
  fs.writeFileSync(path.join(root, "PRODUCT.md"), "product");
  const registryPath = path.join(root, ".foundry/artifacts.yaml");
  const registry = { schema_version: "1.0", updated_at: "2026-11-20T00:00:00Z", artifacts: [{
    id: "product-brief", contract_id: "product-brief", path: "PRODUCT.md", owner: "product", status: "current", version: 1,
    updated_at: "2026-11-20T00:00:00Z", review_after_days: 60, sensitivity: "internal", change_policy: "owner_approval",
    producers: [], consumers: [], depends_on: [], evidence_ids: [], sources: []
  }] };
  fs.writeFileSync(registryPath, stringify(registry));
  return { root, registry, registryPath, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test("schema subset validates types, enums, formats, required and additional properties", () => {
  const schema = { type: "object", additionalProperties: false, required: ["a"], properties: {
    a: { type: "array", items: { $ref: "#/$defs/d" } }, b: { enum: ["x"] } }, $defs: { d: { type: "string", format: "date" } } };
  assert.deepEqual(validateAgainstSchema(schema, { a: ["2026-01-01"] }), []);
  const errors = validateAgainstSchema(schema, { a: "2026-01-01", b: "y", c: 1 });
  assert.ok(errors.some(e => e.includes("expected array")));
  assert.ok(errors.some(e => e.includes("one of x")));
  assert.ok(errors.some(e => e.includes("unsupported field c")));
  assert.ok(validateAgainstSchema(schema, { a: ["2026-13-45x"] }).some(e => e.includes("invalid date")));
  assert.ok(validateAgainstSchema(schema, {}).some(e => e.includes("missing required a")));
});

test("conditional keywords are enforced and unknown keywords are rejected", () => {
  const schema = { type: "object", allOf: [{ if: { properties: { p: { const: "x" } }, required: ["p"] }, then: { required: ["basis"] } }] };
  assert.deepEqual(validateAgainstSchema(schema, { p: "y" }), []);
  assert.ok(validateAgainstSchema(schema, { p: "x" }).some(e => e.includes("missing required basis")));
  assert.deepEqual(findUnsupportedKeywords({ properties: { a: { oneOf: [] } }, $defs: { d: { not: {} } } }), ["#/properties/a/oneOf", "#/$defs/d/not"]);
  const dir = new URL("../schemas/", import.meta.url);
  for (const file of fs.readdirSync(dir).filter(name => name.endsWith(".schema.json"))) {
    assert.deepEqual(findUnsupportedKeywords(JSON.parse(fs.readFileSync(new URL(file, dir), "utf8"))), [], file);
  }
});

test("freshly initialized project passes; schema violations fail", () => {
  const p = project();
  try {
    const ok = runProjectCheck(p.root, { now: NOW });
    assert.deepEqual(ok.errors, []);
    assert.equal(ok.ok, true);
    const evidencePath = path.join(p.root, ".foundry/evidence.yaml");
    fs.writeFileSync(evidencePath, fs.readFileSync(evidencePath, "utf8").replace("claims: []", "claims:\n  - id: X\n    claim: c"));
    const bad = runProjectCheck(p.root, { now: NOW });
    assert.equal(bad.ok, false);
    assert.ok(bad.errors.some(e => e.includes("evidence.yaml") && e.includes("missing required")));
  } finally { p.cleanup(); }
});

test("stale artifacts warn by default and fail only in strict mode", () => {
  const p = project();
  try {
    const later = new Date("2027-03-01T00:00:00Z");
    const normal = runProjectCheck(p.root, { now: later });
    assert.equal(normal.ok, true);
    assert.ok(normal.warnings.some(w => w.includes("product-brief is stale")));
    const strict = runProjectCheck(p.root, { now: later, strict: true });
    assert.equal(strict.ok, false);
  } finally { p.cleanup(); }
});

test("detects canonical files committed after registry review", () => {
  const p = project();
  try {
    git(p.root, "init", "-q");
    commitAt(p.root, "2026-11-19T00:00:00Z", "init");
    fs.writeFileSync(path.join(p.root, "PRODUCT.md"), "changed");
    commitAt(p.root, "2026-11-25T00:00:00Z", "edit product");
    const report = runProjectCheck(p.root, { now: NOW });
    assert.equal(report.drift.length, 1);
    assert.equal(runProjectCheck(p.root, { now: NOW, strict: true }).ok, false);
  } finally { p.cleanup(); }
});

test("governance blocks silent edits to owner-controlled artifacts and accepted decisions", () => {
  const p = project();
  try {
    const evidencePath = path.join(p.root, ".foundry/evidence.yaml");
    const ledger = { schema_version: "0.1", updated_at: "2026-11-20T00:00:00Z", claims: [], experiments: [], decisions: [{
      id: "DEC-1", decision: "Keep price", owner: "founder", status: "accepted", decided_at: "2026-11-20T00:00:00Z",
      evidence_ids: [], alternatives: [], expected_outcome: "x" }] };
    fs.writeFileSync(evidencePath, stringify(ledger));
    git(p.root, "init", "-q");
    commitAt(p.root, "2026-11-20T00:00:00Z", "base");
    git(p.root, "tag", "base");
    fs.writeFileSync(path.join(p.root, "PRODUCT.md"), "rewritten");
    ledger.decisions[0].decision = "Raise price";
    fs.writeFileSync(evidencePath, stringify(ledger));
    commitAt(p.root, "2026-11-21T00:00:00Z", "silent change");
    const blocked = runProjectCheck(p.root, { now: NOW, base: "base" });
    assert.ok(blocked.warnings.some(e => e.includes("PRODUCT.md") && e.includes("version bump")));
    assert.ok(runProjectCheck(p.root, { now: NOW, base: "base", strict: true }).errors.some(e => e.includes("PRODUCT.md")));
    assert.ok(blocked.errors.some(e => e.includes("DEC-1")));

    ledger.decisions[0].decision = "Keep price";
    ledger.decisions[0].status = "superseded";
    ledger.decisions.push({ ...ledger.decisions[0], id: "DEC-2", decision: "Raise price", status: "accepted" });
    fs.writeFileSync(evidencePath, stringify(ledger));
    p.registry.artifacts[0].version = 2;
    p.registry.artifacts[0].updated_at = "2026-11-21T00:00:00Z";
    fs.writeFileSync(p.registryPath, stringify(p.registry));
    commitAt(p.root, "2026-11-21T01:00:00Z", "recorded change");
    const allowed = runProjectCheck(p.root, { now: NOW, base: "base" });
    assert.deepEqual(allowed.errors, []);
    assert.ok(!allowed.warnings.some(w => w.includes("version bump")));
  } finally { p.cleanup(); }
});

test("revenue pipeline with personal-data fields fails the check", () => {
  const p = project();
  try {
    const file = path.join(p.root, ".foundry/revenue/pipeline.yaml");
    fs.writeFileSync(file, stringify({ schema_version: "0.1", leads: [{ id: "l1", organization: "Org", segment: "s", fit: "high", pain_evidence: "observed", contact_permission: "explicit", stage: "identified", email: "a@b.invalid" }], channels: [] }));
    const report = runProjectCheck(p.root, { now: NOW });
    assert.equal(report.ok, false);
    assert.ok(report.errors.some(e => e.includes("email")));
  } finally { p.cleanup(); }
});
