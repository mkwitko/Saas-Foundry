import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { loadArtifactWorkspace, validateArtifactWorkspace, buildArtifactStatus } from "./artifact-orchestration.js";
import { buildImprovementReport } from "./continuous-improvement.js";
import { validateRevenuePipeline, buildRevenueReport } from "./revenue-engine.js";

const SCHEMA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "schemas");

// Project file -> bundled schema. The bundled schema is authoritative; project copies are informational.
export const WORKSPACE_FILES = [
  { file: ".foundry/artifacts.yaml", schema: "artifact-registry.schema.json", copy: ".foundry/artifacts.schema.json", required: true },
  { file: ".foundry/evidence.yaml", schema: "evidence-ledger.schema.json", copy: ".foundry/evidence-ledger.schema.json", required: true },
  { file: ".foundry/state.yaml", schema: "foundry-state.schema.json", copy: ".foundry/state.schema.json", required: true },
  { file: ".foundry/acceptance.yaml", schema: "acceptance.schema.json", copy: ".foundry/acceptance.schema.json", required: false },
  { file: ".foundry/revenue/pipeline.yaml", schema: "revenue-pipeline.schema.json", copy: ".foundry/revenue-pipeline.schema.json", required: false }
];

const FORMATS = {
  "date-time": value => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value) && !Number.isNaN(Date.parse(value)),
  date: value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)),
  uri: value => /^[a-z][a-z0-9+.-]*:\S+$/i.test(value)
};

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (Number.isInteger(value)) return "integer";
  return typeof value;
}

const SUPPORTED_KEYWORDS = new Set([
  "$schema", "$id", "$comment", "$defs", "$ref", "title", "description", "default", "examples",
  "type", "const", "enum", "minLength", "maxLength", "pattern", "format", "minimum", "maximum",
  "minItems", "maxItems", "uniqueItems", "items", "required", "properties", "additionalProperties",
  "allOf", "if", "then", "else"
]);

// Lists keywords the validator would silently ignore, so a schema can never pass unchecked.
export function findUnsupportedKeywords(schema, at = "#") {
  if (typeof schema !== "object" || schema === null) return [];
  const found = Object.keys(schema).filter(key => !SUPPORTED_KEYWORDS.has(key)).map(key => `${at}/${key}`);
  const children = [
    ...Object.entries(schema.properties ?? {}).map(([key, child]) => [child, `${at}/properties/${key}`]),
    ...Object.entries(schema.$defs ?? {}).map(([key, child]) => [child, `${at}/$defs/${key}`]),
    ...(schema.allOf ?? []).map((child, index) => [child, `${at}/allOf/${index}`]),
    ...["items", "additionalProperties", "if", "then", "else"].map(key => [schema[key], `${at}/${key}`])
  ];
  for (const [child, path] of children) found.push(...findUnsupportedKeywords(child, path));
  return found;
}

// ponytail: subset of JSON Schema 2020-12 covering the keywords used in schemas/*.json; findUnsupportedKeywords rejects anything else. Swap for ajv if schemas need oneOf/anyOf.
export function validateAgainstSchema(schema, value, root = schema, at = "$") {
  const errors = [];
  if (schema.$ref) {
    const target = schema.$ref.replace(/^#\//, "").split("/").reduce((node, key) => node?.[key], root);
    if (!target) return [`${at}: unresolved $ref ${schema.$ref}`];
    return validateAgainstSchema(target, value, root, at);
  }
  const actual = typeOf(value);
  if (schema.type) {
    const allowed = [schema.type].flat();
    if (!allowed.includes(actual) && !(actual === "integer" && allowed.includes("number"))) return [`${at}: expected ${allowed.join("|")}, got ${actual}`];
  }
  if ("const" in schema && value !== schema.const) errors.push(`${at}: must equal ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${at}: must be one of ${schema.enum.join(", ")}`);
  if (actual === "string") {
    if (schema.minLength && value.length < schema.minLength) errors.push(`${at}: shorter than ${schema.minLength}`);
    if (schema.maxLength && value.length > schema.maxLength) errors.push(`${at}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern, "u").test(value)) errors.push(`${at}: does not match ${schema.pattern}`);
    if (schema.format && FORMATS[schema.format] && !FORMATS[schema.format](value)) errors.push(`${at}: invalid ${schema.format}`);
  }
  if (actual === "integer" || actual === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${at}: below ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${at}: above ${schema.maximum}`);
  }
  if (actual === "array") {
    if (schema.minItems && value.length < schema.minItems) errors.push(`${at}: fewer than ${schema.minItems} items`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${at}: more than ${schema.maxItems} items`);
    if (schema.uniqueItems && new Set(value.map(item => JSON.stringify(item))).size !== value.length) errors.push(`${at}: items must be unique`);
    if (schema.items) value.forEach((item, index) => errors.push(...validateAgainstSchema(schema.items, item, root, `${at}[${index}]`)));
  }
  if (actual === "object") {
    for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${at}: missing required ${key}`);
    for (const [key, child] of Object.entries(value)) {
      if (schema.properties?.[key]) errors.push(...validateAgainstSchema(schema.properties[key], child, root, `${at}.${key}`));
      else if (schema.additionalProperties === false) errors.push(`${at}: unsupported field ${key}`);
      else if (typeof schema.additionalProperties === "object") errors.push(...validateAgainstSchema(schema.additionalProperties, child, root, `${at}.${key}`));
    }
  }
  for (const sub of schema.allOf ?? []) errors.push(...validateAgainstSchema(sub, value, root, at));
  if (schema.if) {
    const branch = validateAgainstSchema(schema.if, value, root, at).length === 0 ? schema.then : schema.else;
    if (branch) errors.push(...validateAgainstSchema(branch, value, root, at));
  }
  return errors;
}

function git(root, args) {
  try { return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return null; }
}

function readYamlAt(root, ref, file) {
  const text = ref ? git(root, ["show", `${ref}:${file}`]) : fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), "utf8") : null;
  if (text === null) return null;
  return parseYaml(text);
}

// Canonical files edited after the registry's updated_at mean the registry entry has not been re-reviewed.
export function findRegistryDrift(root, registry) {
  if (git(root, ["rev-parse", "--is-inside-work-tree"]) !== "true") return { skipped: "not a git repository", drift: [] };
  if (git(root, ["rev-parse", "--is-shallow-repository"]) === "true") return { skipped: "shallow clone; checkout with fetch-depth: 0 to detect drift", drift: [] };
  const drift = [];
  for (const item of registry.artifacts ?? []) {
    if (item.status !== "current" || !item.path || !item.updated_at) continue;
    const reviewed = Date.parse(item.updated_at);
    const committed = git(root, ["log", "-1", "--format=%cI", "--", item.path]);
    if (!committed || Number.isNaN(reviewed)) continue;
    if (Date.parse(committed) > reviewed + 86_400_000) drift.push({ id: item.id, path: item.path, registry_updated_at: item.updated_at, last_commit_at: committed });
  }
  return { skipped: null, drift };
}

// Accepted decisions must never be rewritten in place (error). Owner-controlled documents edited without a
// registry bump only warn: feature work legitimately touches specs, and blocking it would add busywork.
export function findGovernanceViolations(root, base, registry, ledger) {
  const errors = [];
  const warnings = [];
  if (!git(root, ["rev-parse", "--verify", `${base}^{commit}`])) return { errors: [`Base ref not found: ${base}`], warnings };
  const changed = new Set((git(root, ["diff", "--name-only", `${base}...HEAD`]) ?? "").split("\n").filter(Boolean));
  const baseRegistry = readYamlAt(root, base, ".foundry/artifacts.yaml");
  const baseById = new Map((baseRegistry?.artifacts ?? []).map(item => [item.id, item]));
  for (const item of registry.artifacts ?? []) {
    if (!item.path || !changed.has(item.path) || item.change_policy === "safe_additive") continue;
    const before = baseById.get(item.id);
    if (before && !(Number(item.version) > Number(before.version) && item.updated_at !== before.updated_at)) {
      warnings.push(`${item.path} (${item.id}, ${item.change_policy}) changed without a registry version bump and updated_at; confirm owner approval and update .foundry/artifacts.yaml.`);
    }
  }
  const baseLedger = readYamlAt(root, base, ".foundry/evidence.yaml");
  const headDecisions = new Map((ledger?.decisions ?? []).map(item => [item.id, item]));
  for (const before of baseLedger?.decisions ?? []) {
    if (before.status !== "accepted") continue;
    const after = headDecisions.get(before.id);
    if (!after) errors.push(`Accepted decision ${before.id} was deleted; mark it superseded and add a new decision instead.`);
    else if (after.decision !== before.decision && after.status !== "superseded") errors.push(`Accepted decision ${before.id} text changed; keep the original, mark it superseded and record a new decision.`);
  }
  return { errors, warnings };
}

export function runProjectCheck(projectPath, { strict = false, base = null, now = new Date() } = {}) {
  const root = path.resolve(projectPath);
  const errors = [];
  const warnings = [];
  const data = {};
  for (const entry of WORKSPACE_FILES) {
    const full = path.join(root, entry.file);
    if (!fs.existsSync(full)) { (entry.required ? errors : warnings).push(`Missing ${entry.file}`); continue; }
    let value;
    try { value = parseYaml(fs.readFileSync(full, "utf8")); }
    catch (error) { errors.push(`Invalid YAML in ${entry.file}: ${error.message}`); continue; }
    data[entry.file] = value;
    const schema = JSON.parse(fs.readFileSync(path.join(SCHEMA_DIR, entry.schema), "utf8"));
    for (const keyword of findUnsupportedKeywords(schema)) errors.push(`${entry.schema} uses unsupported keyword ${keyword}; the validator would ignore it.`);
    for (const message of validateAgainstSchema(schema, value)) errors.push(`${entry.file} ${message}`);
    const copy = path.join(root, entry.copy);
    if (fs.existsSync(copy) && JSON.stringify(JSON.parse(fs.readFileSync(copy, "utf8"))) !== JSON.stringify(schema)) {
      warnings.push(`${entry.copy} differs from the bundled ${entry.schema}; the bundled schema was used.`);
    }
  }

  let summary = null;
  let drift = { skipped: "registry unavailable", drift: [] };
  try {
    const workspace = loadArtifactWorkspace(root);
    const validation = validateArtifactWorkspace(workspace);
    errors.push(...validation.errors);
    warnings.push(...validation.warnings);
    const status = buildArtifactStatus({ ...workspace, now });
    summary = status.summary ?? null;
    for (const item of status.artifacts) {
      if (item.status === "stale" || item.status === "missing") (strict ? errors : warnings).push(`Artifact ${item.id} is ${item.status} (${item.reason}).`);
    }
    drift = findRegistryDrift(root, workspace.registry);
    for (const item of drift.drift) (strict ? errors : warnings).push(`Artifact ${item.id}: ${item.path} changed at ${item.last_commit_at}, after registry review ${item.registry_updated_at}.`);
    if (drift.skipped) warnings.push(`Drift detection skipped: ${drift.skipped}.`);
    if (base) {
      const governance = findGovernanceViolations(root, base, workspace.registry, data[".foundry/evidence.yaml"]);
      errors.push(...governance.errors);
      (strict ? errors : warnings).push(...governance.warnings);
    }
  } catch (error) { errors.push(error.message); }

  const ledger = data[".foundry/evidence.yaml"];
  if (ledger) {
    try {
      const improvement = buildImprovementReport({ ledger, now });
      for (const claim of improvement.stale_claims) (strict ? errors : warnings).push(`Evidence ${claim.id} is stale.`);
      for (const decision of improvement.decisions_due ?? []) warnings.push(`Decision ${decision.id} is due for review (${decision.review_on}).`);
      for (const experiment of improvement.overdue_experiments ?? []) (strict ? errors : warnings).push(`Experiment ${experiment.id} exceeded its observation window.`);
      for (const experiment of improvement.incomplete_experiments ?? []) errors.push(`Experiment ${experiment.id} is completed without result and decision.`);
    } catch (error) { errors.push(error.message); }
  }

  for (const module of data[".foundry/acceptance.yaml"]?.modules ?? []) {
    for (const check of module.checks ?? []) {
      if (check.result === "failed") errors.push(`Acceptance ${module.id}: check "${check.name}" failed.`);
      if (check.result === "not_run") warnings.push(`Acceptance ${module.id}: check "${check.name}" not run.`);
    }
  }

  const pipeline = data[".foundry/revenue/pipeline.yaml"];
  if (pipeline) {
    try {
      validateRevenuePipeline(pipeline);
      const revenue = buildRevenueReport({ pipeline, now });
      for (const issue of revenue.permission_issues) errors.push(`Lead ${issue.id} is at ${issue.stage} without explicit contact permission.`);
    } catch (error) { errors.push(error.message); }
  }

  return { ok: errors.length === 0, strict, base, project_root: root, artifact_summary: summary, drift: drift.drift, errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}

export function formatCheckMarkdown(report) {
  const lines = [`# Foundry check: ${report.ok ? "PASS" : "FAIL"}`, "", `- Mode: ${report.strict ? "strict" : "default"}${report.base ? `, governance against ${report.base}` : ""}`];
  if (report.artifact_summary) lines.push(`- Artifacts: ${Object.entries(report.artifact_summary).map(([key, value]) => `${key} ${value}`).join(", ")}`);
  lines.push("", "## Errors", "", ...(report.errors.length ? report.errors.map(item => `- ${item}`) : ["None."]));
  lines.push("", "## Warnings", "", ...(report.warnings.length ? report.warnings.map(item => `- ${item}`) : ["None."]));
  return lines.join("\n") + "\n";
}
