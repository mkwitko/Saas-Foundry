# Operating guide

Current entry point for using SaaS Foundry day to day and for adopting it in a new project. For the state of each capability see `docs/audit-2026-11-30.md`.

## Daily use with Claude Code

Inside a project with `.foundry/`, ask in plain language. The project skill `foundry-operate` loads `state.yaml`, the artifact registry, the evidence ledger and the latest report before answering, so you do not repeat documented context.

| You ask | What the agent does |
|---|---|
| "Analise o estado atual do negócio." | Runs `foundry check`, `improve report`, `revenue report`; returns bottleneck, evidence by class, open P0s, one next action with owner |
| "O que está impedindo o crescimento?" | Reads the bottleneck in `state.yaml` and the pipeline; names one constraint and what would falsify it |
| "Priorize as próximas entregas." | Ranks the task ledger using acceptance and evidence; each item gets owner, output, acceptance criteria and measure |
| "Prepare uma nova feature spec-driven." | Writes the spec in the project's format and runs `artifacts plan --changed <id>` to list affected documents and owners |
| "Revise esta implementação." | Picks the review level by risk (quick, technical, full, release) and runs only that level's commands |
| "Analise o funil de aquisição." | Uses `revenue report --format json` and the metrics artifact; reports numerators and denominators, never rates at pilot volume |
| "Prepare o próximo ciclo de experimentos." | Proposes one experiment with baseline, metric, guardrails, window, owner and decision date |
| "Atualize o roadmap com base nas evidências." | Runs `check --strict`, proposes a roadmap diff; owner-controlled changes wait for approval |

## Commands

```bash
foundry check <project> [--strict] [--base <git-ref>] [--format md|json]
foundry artifacts validate|status <project>
foundry artifacts plan <project> --changed <artifact-id[,id...]>
foundry improve report <project>
foundry revenue report <project> [--format md|json]
```

`foundry check` is the single gate. It exits 1 when any error is found.

| Mode | Errors | Warnings |
|---|---|---|
| default | ledger schema violations, invalid registry, failed acceptance checks, completed experiments without result, pipeline personal-data fields or missing contact permission | stale or missing artifacts, stale evidence, overdue experiments, git drift, `not_run` acceptance checks, diverging schema copies |
| `--strict` | default errors + every freshness warning above | the rest |
| `--base <ref>` | adds: accepted decision deleted or its text changed without being marked `superseded` | owner-controlled canonical file changed without registry `version` bump and `updated_at` (error with `--strict`) |

Run default mode plus `--base` on pull requests. Run `--strict` on a weekly schedule, so a review date passing never blocks an unrelated pull request.

## Recording changes

- Canonical document changed → bump `version` and `updated_at` of its entry in `.foundry/artifacts.yaml` in the same pull request.
- Decision changed → keep the old decision, set `status: superseded`, add a new decision with alternatives and evidence ids.
- Work finished → add or update an `acceptance.yaml` module with named checks and their real results.
- Prospect learned something → update the lead in `.foundry/revenue/pipeline.yaml` with tags only:

```yaml
- id: clinica-exemplo
  organization: "Clínica Exemplo"      # company name only
  segment: quiropraxia
  fit: high
  pain_evidence: reported
  buying_role: owner
  contact_permission: explicit
  source_channel: pilot-referrals        # must match a channels[].id
  problem_tags: [mensagens-sem-resposta]
  current_solution_tags: [whatsapp-manual]
  objection_tags: [confianca-ia]
  interest: medium
  demo_at: "2026-12-05"
  price_discussed: { plan: agenda, amount_cents: 29700, currency: BRL }
  stage: demo
  next_action: "Enviar proposta (rascunho para aprovação)"
  next_action_due: "2026-12-08"
  stage_history:
    - { stage: identified, entered_at: "2026-12-01" }
    - { stage: demo, entered_at: "2026-12-05" }
```

The example is illustrative; never commit fictitious prospects to a real project. Names of people, phone numbers, emails, message text and patient data are rejected by the validator.

## Adopting the Foundry in a new project

1. `foundry init <project>` — creates `.foundry/` ledgers and installs `foundry-run` and `foundry-operate` skills. Existing files are preserved.
2. Map existing documents in `.foundry/artifacts.yaml`. Point to the current source of truth; leave `path: null` and `status: unknown` when none exists. Do not create parallel documents.
3. Record existing decisions and their evidence class in `.foundry/evidence.yaml`.
4. Copy `templates/foundry-validation.yml` to `.github/workflows/`, replace `FOUNDRY_COMMIT` with a reviewed Foundry commit, and keep `fetch-depth: 0`.
5. Run `foundry check .` locally until it passes, then open the pull request.
6. Agree on the weekly review: who owns each artifact (the `owner` field) and who reads the strict run.

## IA Chat as the reference example

`mkwitko/ia-chat` is the first operating project. Its `.foundry/` workspace, integration map and readiness report show a real adoption: registry pointing to existing specs, evidence classes, an empty company-level pipeline, and P0 gates tracked in `acceptance.yaml`. Read `.foundry/README.md` and `.foundry/integration-map.md` there.
