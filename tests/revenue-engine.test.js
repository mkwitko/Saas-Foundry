import test from "node:test";
import assert from "node:assert/strict";
import { buildRevenueReport, validateRevenuePipeline } from "../src/revenue-engine.js";

const pipeline = () => ({
  schema_version: "0.1",
  leads: [
    { id: "clinic-a", organization: "Clinic A", segment: "independent clinic", fit: "high", pain_evidence: "reported", buying_role: "owner", contact_permission: "explicit", stage: "conversation" },
    { id: "clinic-b", organization: "Clinic B", segment: "independent clinic", fit: "high", pain_evidence: "hypothesis", buying_role: "owner", contact_permission: "unknown", stage: "researched" },
    { id: "clinic-c", organization: "Clinic C", segment: "independent clinic", fit: "medium", pain_evidence: "reported", buying_role: "practice manager", contact_permission: "unknown", stage: "qualified" }
  ],
  channels: [{ id: "referrals", channel: "warm referrals", hypothesis: "Trusted introductions will create qualified conversations.", status: "proposed", primary_metric: "qualified conversations" }]
});

test("validates company-level pipeline records and rejects personal contact fields", () => {
  const data = pipeline();
  assert.equal(validateRevenuePipeline(data), data);
  data.leads[0].email = "person@example.com";
  assert.throws(() => validateRevenuePipeline(data), /prohibited personal-data field/);
  delete data.leads[0].email;
  data.leads[0].notes = "Free text that could contain patient information";
  assert.throws(() => validateRevenuePipeline(data), /unsupported lead field/);
});

test("calculates stage counts and qualifies only fit plus real pain evidence and buying role", () => {
  const report = buildRevenueReport({ pipeline: pipeline(), now: new Date("2026-11-27T12:00:00Z") });
  assert.equal(report.summary.total_leads, 3);
  assert.equal(report.summary.qualified_leads, 2);
  assert.equal(report.stage_counts.conversation, 1);
  assert.equal(report.summary.low_sample, true);
});

test("flags contact permission violations and never recommends outreach without permission", () => {
  const data = pipeline();
  data.leads[0].contact_permission = "unknown";
  const report = buildRevenueReport({ pipeline: data, now: new Date("2026-11-27T12:00:00Z") });
  assert.equal(report.summary.permission_issues, 1);
  assert.ok(report.permission_issues.some(item => item.organization === "Clinic A"));
  assert.ok(report.next_actions.every(item => !item.action.toLowerCase().includes("send")));
});

test("identifies buyer access as the bottleneck when qualified leads lack permission", () => {
  const data = pipeline();
  data.leads[0].stage = "researched";
  data.leads[0].contact_permission = "unknown";
  data.leads[2].stage = "qualified";
  const report = buildRevenueReport({ pipeline: data });
  assert.equal(report.bottleneck.stage, "buyer_access");
});

test("uses complete stage history only when calculating reached-stage counts", () => {
  const data = pipeline();
  const history = (stages) => stages.map((stage, index) => ({ stage, entered_at: `2026-10-${String(index + 1).padStart(2, "0")}T00:00:00Z` }));
  data.leads[0].stage_history = history(["identified", "researched", "qualified", "permissioned", "contacted", "conversation"]);
  data.leads[1].stage_history = history(["identified", "researched"]);
  data.leads[2].stage_history = history(["identified", "researched", "qualified"]);
  const report = buildRevenueReport({ pipeline: data });
  assert.ok(report.funnel_history);
  assert.equal(report.funnel_history.find(item => item.stage === "conversation").reached, 1);
  assert.match(report.funnel_history_note, /not inferred/);
});

test("does not infer funnel rates when stage history is absent", () => {
  const report = buildRevenueReport({ pipeline: pipeline() });
  assert.equal(report.funnel_history, null);
  assert.match(report.funnel_history_note, /unknown/);
});

test("does not calculate funnel history from a partial set of lead records", () => {
  const data = pipeline();
  data.leads[0].stage_history = [{ stage: "identified", entered_at: "2026-10-01T00:00:00Z" }];
  const report = buildRevenueReport({ pipeline: data });
  assert.equal(report.funnel_history, null);
  assert.match(report.funnel_history_note, /incomplete/);
});

test("requires a documented basis when contact permission is not required", () => {
  const data = pipeline();
  data.leads[0].contact_permission = "not_required";
  assert.throws(() => validateRevenuePipeline(data), /permission_basis/);
  data.leads[0].permission_basis = "Inbound request through the public business form";
  assert.equal(validateRevenuePipeline(data), data);
});

test("rejects invalid stage, permission and channel status", () => {
  const data = pipeline();
  data.leads[0].contact_permission = "assumed";
  assert.throws(() => validateRevenuePipeline(data), /contact_permission/);
  data.leads[0].contact_permission = "explicit";
  data.channels[0].status = "launched";
  assert.throws(() => validateRevenuePipeline(data), /channel.status/);
});

test("records commercial learning as tags and groups outcomes by source and price without rates", () => {
  const data = pipeline();
  Object.assign(data.leads[0], { source_channel: "referrals", problem_tags: ["missed-messages"], current_solution_tags: ["manual-whatsapp"], objection_tags: ["trust-ai", "price"], interest: "high", demo_at: "2026-11-28", price_discussed: { plan: "agenda", amount_cents: 24700, currency: "BRL" }, stage: "won" });
  Object.assign(data.leads[2], { source_channel: "referrals", objection_tags: ["price"], price_discussed: { plan: "agenda", amount_cents: 29700, currency: "BRL" }, stage: "lost", outcome_reason: "price" });
  const report = buildRevenueReport({ pipeline: data, now: new Date("2026-11-30T12:00:00Z") });
  assert.deepEqual(report.by_source.find(row => row.key === "referrals"), { key: "referrals", leads: 2, demos: 1, won: 1, lost: 1 });
  assert.equal(report.by_price.length, 2);
  assert.deepEqual(report.objections[0], { tag: "price", count: 2 });
  assert.deepEqual(report.outcome_reasons, [{ tag: "price", count: 1 }]);

  data.leads[0].objection_tags = ["Patient said she was worried"];
  assert.throws(() => validateRevenuePipeline(data), /slug tags/);
  data.leads[0].objection_tags = ["price"];
  data.leads[0].source_channel = "cold-list";
  assert.throws(() => validateRevenuePipeline(data), /reference a channel id/);
  data.leads[0].source_channel = "referrals";
  data.leads[0].price_discussed = { amount_cents: 247.5, currency: "BRL" };
  assert.throws(() => validateRevenuePipeline(data), /amount_cents/);
});
