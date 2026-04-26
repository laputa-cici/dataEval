# System Architecture

## Main Modules

### Dataset Registry

Stores dataset metadata, dataset type, domain, version, owner, license, file locations, schema, label taxonomy, source information, and evaluation history.

### Ingestion Layer

Loads datasets from local files or configured storage. The MVP should support manifest-based ingestion so each dataset can describe its files, fields, labels, timestamps, and documentation paths.

### Profiling Layer

Computes basic statistics shared by many operators:

- file count and total size;
- sample count;
- schema and field types;
- missing rate;
- duplicate rate;
- label distribution;
- timestamp distribution;
- text length/token distribution;
- source and license coverage when metadata is available.

### Operator Runtime

Runs metric operators. Each operator should be isolated and produce a standardized result:

- metric id;
- metric name;
- raw measurements;
- normalized score;
- pass/fail or risk level;
- evidence;
- failed samples or issue examples;
- confidence;
- runtime metadata.

### Scoring Engine

Aggregates operator outputs into:

- 17 indicator scores;
- three dimension scores: documentation, data quality, model application;
- transportation enhanced indicator scores;
- final quality score;
- high-quality dataset determination.

The national specification note in the research document says the three dimensions should each reach at least 90 points to be recognized as a high-quality dataset. This rule should be configurable.

### Report Service

Generates JSON reports for the dashboard and optional Markdown/PDF reports for offline review.

### Dashboard

Shows evaluation results, issue diagnosis, evidence, trend comparison, and report export.

## Suggested Data Flow

1. User registers a dataset with metadata and a manifest.
2. Ingestion layer validates access and loads samples.
3. Profiling layer creates reusable dataset statistics.
4. Operator runtime executes selected operators.
5. Scoring engine normalizes and aggregates scores.
6. Report service stores the evaluation report.
7. Dashboard displays score overview and drill-down details.

## MVP Dataset Types

Start with text/JSON/CSV datasets because they cover many LLM/RAG and structured traffic data scenarios. Add image/video operators after the core scoring framework is stable.

## Storage Candidates

- SQLite or PostgreSQL for dataset registry and evaluation task metadata.
- Local filesystem or object storage for datasets and reports.
- JSON files for early-stage metric configs.

## Current Backend

- Python for evaluation operators and data profiling.
- The MVP intentionally uses only the Python standard library so a new computer can run the demo immediately.
- FastAPI can be added after the operator/report contract stabilizes.
- Pandas, NumPy, Pydantic, scikit-learn, and optional Great Expectations can be introduced when larger datasets require them.

## Current Frontend

- Static HTML/CSS/JavaScript dashboard under `frontend/`.
- It reads `reports/latest-report.json`.
- React or Next.js can be added after the first dashboard workflows are validated.
