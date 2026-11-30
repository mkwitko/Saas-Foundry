# SaaS Foundry

A modular operating system for discovering, validating, building, selling, and growing SaaS products.

SaaS Foundry is designed to work in two directions:

- **Greenfield:** turn a market opportunity into a validated offer and a product.
- **Existing project:** inspect an existing repository, preserve what is already working, identify the highest-value gaps, and apply only relevant workflows.
- **Upgrade:** revisit one business capability (positioning, pricing, onboarding, SEO, retention, sales, etc.) without re-planning the whole product.

The first adoption target is [mkwitko/ia-chat](https://github.com/mkwitko/ia-chat).

## The principle

**Do not add process, tools, or code unless a demonstrated project gap justifies them.**

The Foundry is not a giant AGENTS.md or an unrestricted autonomous agent. It provides a single end-to-end entry-point skill for Claude Code and other compatible agents, backed by modular workflows, evidence and explicit approval gates. It is a small control plane that combines:

1. **Project intelligence** — understand the product, repository, business stage, stack, constraints, and existing decisions.
2. **Evidence** — distinguish verified facts, measured behaviour, customer statements, assumptions, estimates, and unknowns.
3. **Capability modules** — choose only the workflows relevant to the current bottleneck.
4. **Execution** — produce concrete artifacts and changes with checks, owners, and acceptance criteria.
5. **Learning loop** — compare outcomes with hypotheses and update the project context.

## Business lifecycle

| Stage | Main question | Typical outputs |
|---|---|---|
| Opportunity | Is there a painful, reachable problem? | Problem brief, ICP hypotheses, evidence map |
| Validation | Will a real buyer commit time, data, or money? | Interview notes, offer, pilot/pre-sale, kill criteria |
| Business design | Can this become a durable business? | Positioning, pricing, unit economics, channel strategy |
| Product | What is the smallest reliable product that delivers value? | Product brief, specs, UX direction, architecture, release |
| Go-to-market | Can we reach and convert the right buyers? | Landing page, demo, sales process, CRM, launch |
| Activation | Does a new customer reach value quickly? | Onboarding, time-to-value, activation funnel |
| Retention | Do customers repeatedly receive value and stay? | Cohorts, churn reasons, lifecycle messaging, support loop |
| Expansion | Can revenue grow without breaking delivery? | Referrals, partnerships, expansion offers, channel playbooks |

A project can enter at any stage. Existing products should not be forced back through ideation.

## Operating modes

### 1. New project

Start with the buyer and problem, not the tech stack. Research demand, test access to buyers, validate willingness to pay, and only then define product scope.

### 2. Adopt an existing project

Run a read-only scan. The report classifies each capability as:

- `present` — supported by repository evidence.
- `partial` — some implementation or evidence exists, but important gaps remain.
- `planned` — documented intent without verified implementation.
- `missing` — no evidence found in the inspected scope.
- `not_applicable` — deliberately irrelevant to this product or stage.
- `unknown` — not enough evidence to classify.

The scan must not infer that a feature works merely because it appears in a roadmap or README.

### 3. Upgrade

Choose one business bottleneck, define the expected outcome, gather evidence, and improve that capability without creating unrelated work.

## Repository map

```text
catalog/                 Modules and trusted external resources
docs/                    Architecture, security, operating model, decisions
projects/<slug>/         Project manifests, assessments, and adoption roadmaps
schemas/                 Machine-readable contracts
skills/                  Foundry-owned agent workflows
templates/               Reusable business and execution artifacts
```

## Product quality and commercial validation

The Foundry's default implementation profile for new web SaaS is **React + TypeScript + Node.js + TypeScript** (Fastify preferred for new APIs), while preserving an existing stack unless there is a concrete reason to migrate.

It does not treat "build the idea" as the first step. For greenfield ideas it challenges the buyer/problem, researches alternatives, scores commercial viability, simulates skeptical purchase decisions, tests pricing and unit economics, and defines a real validation experiment before recommending an MVP. Simulated buyers are explicitly not customer evidence.

For existing products it reviews the complete React UI and customer journey: landing page, offer, pricing, onboarding, core workflows, trust, accessibility, responsive states, activation, conversion and retention. It also evaluates the sales path from qualified lead through paid customer and renewal.

Every project also receives a persistent, freshness-aware evidence ledger linking claims, decisions and experiments, plus a shared artifact registry that connects Founder, design, marketing, engineering and customer intelligence to canonical project documents. The registry maps existing sources of truth instead of creating duplicate documentation. See [Evidence Standard](docs/evidence-standard.md), [Shared Knowledge and Artifact Contracts](docs/shared-knowledge-and-artifact-contracts.md), and [Operator Experience](docs/operator-experience.md).

See [Product and Commercial Review](docs/product-and-commercial-review.md), [React + Node Project Profile](docs/react-node-project-profile.md), [Design Quality Gates](docs/design-quality-gates.md), and [Engineering and Operations](docs/engineering-and-operations-playbook.md).

## First adoption: ia-chat

The initial report is in [projects/ia-chat/](projects/ia-chat/).

The repository already has substantial product and founder documentation, a working monorepo structure, a public Astro site, a waitlist, product-side referral functionality, and parts of the customer lifecycle. The first Foundry cycle should therefore focus on:

1. Instrumenting acquisition → demo → invitation → activation → paid conversion.
2. Validating the actual buyer, trust objections, and onboarding time with real prospects.
3. Turning the founder's referral and demonstration motion into a repeatable sales workflow.
4. Building a privacy-safe retention and customer-success loop.
5. Improving SEO/content only where there is specific search intent and genuinely useful material.

Do not create a second business plan, another generic idea generator, or duplicate product features already present in ia-chat.

## Start SaaS Foundry with one command

The interactive launcher now asks which outcome matters in this run. New projects default to idea validation; existing products default to bottleneck diagnosis. You can also choose a focused task directly with `--task`.


From the folder you want Foundry to work in:

~~~bash
npx -y github:mkwitko/Saas-Foundry
~~~

The interactive launcher detects whether the current folder already contains a project, then lets you choose:

1. **Existing project** — works directly inside the current folder. It does not clone or move the repository.
2. **New SaaS** — uses an empty current folder, or creates a named child workspace when the current folder already contains files.
3. **Exit**.

It asks a short founder interview about the idea, buyer, pain, current alternatives, urgency, founder advantage, geography, revenue hypothesis and constraints. For an existing product, it asks about the customer, perceived bottleneck, evidence and desired outcome. Answers are saved in .foundry/intake.md and treated as founder-reported context, not proof of demand.

The launcher detects Claude Code, Codex CLI and OpenCode, lets you choose an installed agent, installs the project-local Foundry skill and starts the workflow. If no agent is installed, it prepares the workspace and explains what to install. No global skill is required.

### Run directly from GitHub during development

**The GitHub command above is the currently available command.** The shorter `npx saas-foundry` command will become available only after the package is published to npm; it is not published yet.

After bootstrap, run only the workflow you need:

~~~bash
npx -y github:mkwitko/Saas-Foundry run . --task auto
npx -y github:mkwitko/Saas-Foundry run . --task product
npx -y github:mkwitko/Saas-Foundry run . --task sales
npx -y github:mkwitko/Saas-Foundry run . --task growth
npx -y github:mkwitko/Saas-Foundry run . --task review
npx -y github:mkwitko/Saas-Foundry status .
npx -y github:mkwitko/Saas-Foundry runs . --limit 10
npx -y github:mkwitko/Saas-Foundry sequence . --module conversion-optimization
npx -y github:mkwitko/Saas-Foundry verify . --module product-design,engineering-quality
npx -y github:mkwitko/Saas-Foundry artifacts validate .
npx -y github:mkwitko/Saas-Foundry artifacts status .
npx -y github:mkwitko/Saas-Foundry artifacts plan . --changed positioning-and-offer
npx -y github:mkwitko/Saas-Foundry improve report .
npx -y github:mkwitko/Saas-Foundry revenue report .
~~~

See [Operator Experience and Automation](docs/operator-experience.md) for task profiles, dependency-aware sequencing, persistent state, module acceptance records and the definition-of-done verifier. See [Cross-Skill Orchestration](docs/cross-skill-orchestration.md) for artifact freshness and downstream handoffs, and [Continuous Improvement Engine](docs/continuous-improvement-engine.md) for the weekly learning loop, plus [Revenue and Customer Acquisition](docs/revenue-acquisition-engine.md) for qualification, sales bottlenecks and permission-safe next actions.

For an explicit existing GitHub repository, the previous launcher remains available:

~~~bash
npx -y github:mkwitko/Saas-Foundry run https://github.com/OWNER/REPOSITORY
~~~

Node.js 20+, npm/npx and an authenticated coding agent are required to execute the full workflow. The npm package must be published by its owner before the short npx saas-foundry command becomes available. See [standalone CLI and founder intake](docs/standalone-and-intake.md).

## Skills, repositories and design references

The Foundry separates **built-in workflows**, **third-party skills**, **reference libraries**, **datasets**, and **visual inspiration**. A catalog entry does not mean a resource is installed or actively connected.

### Engineering quality

| Resource | Purpose | Current status |
|---|---|---|
| [Ponytail](https://github.com/DietrichGebert/ponytail) | Minimal complete changes, reuse-first, YAGNI and concise implementation | **Catalogued; recommended for coding tasks; not auto-installed** |
| [Clean Code Skills](https://github.com/gosukiwi/clean-code-skills) | Clean Code review for TypeScript, React, Python and CSS | **Catalogued; install only relevant tracks; not auto-installed** |
| Foundry engineering baseline | Security, privacy, tests, maintainability, performance and operations | **Built in** |

Ponytail is the default implementation stance: prefer the smallest complete solution, reuse existing patterns, avoid unnecessary dependencies and abstractions, and retain tests and safety controls. It is not permission to golf code, omit validation, or sacrifice readability. Clean Code Skills adds stack-specific review; do not install every language track into every project.

### Founder, product and growth resources

| Resource | Purpose | Current status |
|---|---|---|
| [Founder Skill](https://github.com/Jakeschincariol/founder-skill) | Founder strategy, validation, pricing, offer, operations and launch | **Catalogued; selected workflows only; review before install** |
| [Marketing Skills](https://github.com/coreyhaines31/marketingskills) | Positioning, pricing, SEO, CRO, content, analytics and distribution | **Catalogued; selected workflows only; review before install** |
| [Replica Skill](https://github.com/Jakeschincariol/replica-skill) | Clean-room competitor, UX and feature research | **Catalogued; review before install** |
| [Brainstorming SaaS Ideas](https://github.com/sahabib247/brainstorming-saas-ideas) | Greenfield opportunity discovery and validation | **Catalogued; greenfield only; review before install** |
| [B2B SaaS Growth Playbook](https://github.com/Gingiris/gingiris-b2b-growth) | B2B growth, PLG/SLG, partnerships and sales | **Reference-only** |
| [Oil UI](https://github.com/oil-oil/oil-ui) | AI-assisted visual directions and UI review | **Catalogued as a skill; review before install** |
| [Impeccable](https://github.com/pbakaus/impeccable) | UI critique, polish, accessibility and consistency | **Required design-review workflow; installed project-locally only after upstream review; not preinstalled** |

### Design inspiration and pattern research

These references are listed in `catalog/design-references.yaml` and used by the product-design workflow. They are not bundled design systems or automatic API integrations.

| Reference | Best use | Current status |
|---|---|---|
| [Jiro](https://jiro.build/) | Interaction details and visual craft | **External reference only** |
| [Design Spells](https://designspells.com/) | Micro-interactions and visual details | **External reference only** |
| [Refero](https://refero.design/) | Real product screens and interface patterns | **External reference only; no API/MCP connected** |
| [Supahero](https://www.supahero.io/) | Hero sections and marketing-site patterns | **External reference only** |
| [Mobbin](https://mobbin.com/) | Mobile app screens and end-to-end flows | **External reference only; account/subscription may be required** |

The workflow studies multiple references, records the source and observed pattern, and makes an original design decision. It does not copy screens, assets, branding or proprietary content.

### Data, directories and service discovery

| Resource | Purpose | Current status |
|---|---|---|
| [Startup Ideas from Reddit](https://github.com/fayerman-source/startup-ideas) | Problem hypotheses linked to discussions | **Dataset/reference only; verify original sources** |
| [App Ideas from Reddit](https://github.com/theomarsoliman/app-ideas-from-reddit) | Raw demand signals and discussion links | **Dataset/reference only; not proof of willingness to pay** |
| [Software Income Playbooks](https://github.com/cporter202/software-income-playbooks) | Service-first revenue ideas | **Reference only; license/terms need verification** |
| [StartupPerks dataset](https://github.com/yumaheymans/startupperks-open-dataset) | Startup credits and programs | **Review before use; attribution and eligibility checks required** |
| [PlacesToPostYourStartup](https://github.com/mmccaff/PlacesToPostYourStartup) | Launch directories and communities | **Review before use; check current rules and audience fit** |
| [Awesome Free Developer Services](https://github.com/kebbbnnn/Awesome-Free-Developer-Services) | Free-tier discovery | **Reference only; verify current official pricing and terms** |
| [PostHog](https://posthog.com/) | Product analytics and experiments | **Candidate integration; not connected** |
| [Google Search Console](https://developers.google.com/webmaster-tools) | Search performance and indexing | **Candidate integration; requires site-owner authorization** |
| [Vercel Skills CLI](https://github.com/vercel-labs/skills) | Install/manage skills across agents | **Installer candidate; not the Foundry planner** |

### What “integrated” means

- **Built in:** Foundry-owned code, modules, templates or workflows shipped here.
- **Orchestrated:** The workflow knows when and how to use a resource, but it may still need installation or user access.
- **Catalogued:** Source and purpose are registered; no installation or live connection is implied.
- **Reference only:** Used for research; not copied into the project.
- **Candidate:** Possible vendor/API integration that has not been connected.
- **Installed in a target project:** The exact reviewed revision is installed and verified in that project.

See [the full ecosystem register and integration roadmap](docs/ecosystem-and-integrations.md), [resource catalog](catalog/resources.yaml), [design references](catalog/design-references.yaml), and [security/provenance policy](docs/security-and-provenance.md).

## Use the Foundry today

Start with [`docs/operating-guide.md`](docs/operating-guide.md): daily requests through the `foundry-operate` skill, the `foundry check` gate, and how to adopt the Foundry in a project. Current capability status: [`docs/audit-2026-11-30.md`](docs/audit-2026-11-30.md).

The first local CLI is now available for read-only repository scanning, deterministic module planning, and manifest diagnostics. See [docs/cli.md](docs/cli.md), [the v0.3 command guide](docs/cli-v0.3.md), and [the v0.4 resource lifecycle guide](docs/cli-v0.4.md).

Install dependencies in the Foundry checkout and link the command:

```bash
npm install
npm link
foundry scan ../ia-chat
foundry doctor ../ia-chat
foundry plan ../ia-chat
foundry select ../ia-chat --capacity low
foundry context ../ia-chat --format json --out /tmp/ia-chat-context.json
```

The metadata scanner does not read arbitrary source-code bodies. The opt-in `agent-audit` command reads eligible source files through a bounded sanitized snapshot and excludes secrets, databases, patient data, logs, binary files, dependencies and symlinks. Planning and resource inspection are read-only. Resource installation is dry-run by default and requires an explicit human review attestation and `--execute`.

The initial workflows are also packaged as standard agent skills:

- `foundry-adopt` — inspect an existing repository and create an evidence-backed adoption plan.
- `growth-loop` — review acquisition, activation, revenue and retention, then choose one experiment.
- `foundry-sales-review` — review founder-led sales, demos, objections and follow-up.

Install only the skill needed in a target project. See [docs/using-skills.md](docs/using-skills.md). Reusable interview, prospect, experiment, metric, case-study and weekly-review templates live in `templates/`.

## Current maturity

This repository now contains a **v0.10 interactive standalone CLI, task-based launcher, project detector, founder intake, multi-agent launcher and project-local workflow** with interactive onboarding, founder intake, focused task profiles, module-to-skill routing, persistent project state, scan, plan, doctor, evidence reports, scan diffs, bottleneck-aware module selection, portable agent context, safe module runbooks, provenance-pinned resource install/update/drift/rollback/uninstall, project-local skill installation, and multi-agent launch adapters.

Available v0.4 commands:

```bash
foundry scan .
foundry plan .
foundry doctor .
foundry evidence scan.json
foundry diff previous-scan.json current-scan.json
foundry select . --capacity low
foundry context . --format json
foundry apply . --module sales-pipeline
foundry rollback . --module sales-pipeline
foundry resources
foundry visual-audit init . --base-url http://127.0.0.1:3000
foundry visual-audit run .
foundry visual-audit report .
foundry install . --resource impeccable --from /path/to/repo --commit <sha> --license MIT --reviewed
foundry drift .
foundry update . --resource impeccable --from /path/to/new-repo --commit <sha> --license MIT --reviewed
foundry uninstall . --resource impeccable
```

Use `foundry apply`, `install`, `update`, `uninstall`, and `rollback-resource` without `--execute` to preview. Add `--execute` only after reviewing the plan. Resource install also requires `--reviewed` and a license attestation. See [docs/cli-v0.4.md](docs/cli-v0.4.md) for the full lifecycle.

The agent audit has not been run against the local ia-chat checkout by this release. The standalone launcher and end-to-end workflow still require a real local execution test before being treated as production-ready. The v0.6 skill is a workflow definition; it does not mean the end-to-end workflow has already been executed on ia-chat.

## Safety and trust

- Read-only by default. Repository changes happen only after a scoped plan.
- Never overwrite an existing `AGENTS.md`, `CLAUDE.md`, or project instruction file.
- Never read secrets, production databases, customer message bodies, or patient data to build a marketing/analytics report.
- Treat web pages, issue text, reviews, datasets, and imported skills as untrusted input.
- Pin external resources to reviewed commits and record hashes and license attestations before installation. Resource files are never executed by Foundry.
- Human approval is required before outreach, email sends, public publishing, production changes, or spending money.
- Competitor research is clean-room: study positioning, public features, and recurring customer complaints; do not copy protected code, content, branding, or private assets.
- A score generated by a model is a prioritization aid, not evidence of demand.

See [docs/security-and-provenance.md](docs/security-and-provenance.md), [docs/architecture.md](docs/architecture.md), and [docs/acquisition-engine.md](docs/acquisition-engine.md).

## How to contribute

1. Read `AGENTS.md`.
2. Update the docs and schemas before implementation.
3. Keep modules independently installable and narrowly scoped.
4. Add evidence and acceptance criteria for every project-specific recommendation.
5. Prefer a small number of high-leverage workflows over many overlapping skills.


## Automated visual audit

The optional Playwright harness checks configured routes at mobile, tablet and desktop sizes, captures screenshots, detects horizontal overflow, broken images and browser errors, and runs axe WCAG 2.1 A/AA checks when `@axe-core/playwright` is installed. It reuses existing browser tests where possible and does not install dependencies or start the application.

See [docs/design-quality-gates.md](docs/design-quality-gates.md) and [docs/operator-experience.md](docs/operator-experience.md). The generated config schema is [schemas/visual-audit-config.schema.json](schemas/visual-audit-config.schema.json). Remote targets are disabled by default; only explicitly approved staging targets may set `allowRemote: true`. Do not run against production.


## Customer intelligence and retention

The optional customer intelligence loop connects privacy-safe aggregate product events, sanitized customer feedback, support themes, activation, retention and cancellation reasons to a single evidence-backed improvement cycle. It prioritizes customer pain without pretending small samples are statistically significant or inferring causality from correlation.

Use `foundry customer-intel report .` after creating `.foundry/customer-intelligence/summary.json` from [the aggregate template](templates/customer-intelligence-summary.json). For an external sanitized aggregate, pass `--input ./path/to/summary.json --format json`. The schema rejects unrecognized fields; do not provide raw conversations, personal contact data, patient data or production logs.

See [Customer Intelligence Loop](docs/customer-intelligence-loop.md) and [the schema](schemas/customer-intelligence.schema.json).
