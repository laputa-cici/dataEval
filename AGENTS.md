# AGENTS.md

## Project

dataEval is a dataset quality evaluation system. The goal is to implement a quality assessment engine and a frontend dashboard around the 17 indicators from the authoritative specification "High Quality Dataset - Quality Evaluation Specification".

The first target domain is Zhejiang transportation datasets, including highway operations, smart maintenance, video/perception datasets, and transportation LLM/RAG corpora.

## Collaboration Rules

- Keep project knowledge in repository files so work can continue across computers.
- Update docs when project scope, architecture, metric definitions, or execution commands change.
- Commit and push meaningful changes to GitHub frequently.
- Do not commit secrets, local credentials, raw private datasets, or large generated artifacts.
- Use `.env.example` for required environment variables and keep real `.env` files ignored.

## Key Documents

- `数据集质量评估工作调研.md`: original research notes and indicator background.
- `docs/roadmap.md`: implementation phases and work breakdown.
- `docs/architecture.md`: system modules and data flow.
- `docs/metrics.md`: mapping from the 17 evaluation indicators to operators and scoring outputs.

## Current Direction

Build an MVP that can ingest datasets and metadata, run a configurable set of metric operators, produce indicator-level scores, aggregate them into dimension and overall scores, and present the result in a dashboard.

## Expected Commands

Run the demo evaluation:

```bash
python3 -m dataeval examples/sample_traffic_dataset/manifest.json -o reports/latest-report.json
```

Run tests:

```bash
python3 -m unittest discover -s tests
```

Preview the dashboard:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/frontend/`.
