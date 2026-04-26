# Project Roadmap

## Goal

Build a complete dataset quality evaluation system with:

- an evaluation engine for dataset profiling, metric operators, scoring, and report generation;
- a frontend dashboard for score presentation, issue diagnosis, trend tracking, and drill-down analysis;
- a specification-driven metric framework based on the 17 indicators in "High Quality Dataset - Quality Evaluation Specification";
- domain extensions for Zhejiang transportation datasets.

## Phase 0: Project Foundation

- Define repository structure, collaboration rules, and project memory files.
- Choose the initial tech stack for backend, evaluation engine, storage, and frontend.
- Define supported dataset types for the MVP.
- Define sample dataset manifests and metadata schema.
- Create versioned metric configuration files.

## Phase 1: Metric System Design

- Convert the 17 specification indicators into measurable operator definitions.
- Define input requirements for every indicator.
- Define operator output format: raw value, normalized score, evidence, issue list, and confidence.
- Define scoring rules for dimension scores and final dataset quality score.
- Separate general indicators from transportation-domain enhanced indicators.
- Mark each metric as automatic, semi-automatic, LLM-assisted, or manual-review.

## Phase 2: Evaluation Engine MVP

- Implement dataset ingestion for local files and manifest-based datasets.
- Implement basic dataset profiling: file count, size, schema, sample count, field stats, label distribution, time distribution.
- Implement core automatic operators first:
  - format compliance;
  - structural completeness;
  - duplication rate;
  - basic cleanliness checks;
  - scale completeness;
  - label/category coverage;
  - timeliness from metadata or timestamp fields.
- Generate machine-readable evaluation reports.
- Generate a human-readable summary report.

## Phase 3: Advanced Operators

- Add text quality operators:
  - perplexity or language-model quality proxy;
  - semantic diversity through embeddings;
  - Self-BLEU or similarity-based redundancy;
  - terminology consistency for traffic-domain corpora.
- Add safety operators:
  - rule-based sensitive content checks;
  - toxicity or policy risk model integration;
  - LLM-assisted safety review.
- Add label quality operators:
  - annotation coverage;
  - annotation consistency;
  - golden-set based accuracy/F1/EM where reference labels exist.
- Add model-application operators:
  - benchmark evaluation hooks;
  - downstream performance comparison;
  - RAG factuality and traceability checks.

## Phase 4: Frontend Dashboard

- Build dataset list and evaluation task list.
- Build dataset overview page with total score, dimension scores, risk level, and latest run status.
- Build indicator detail pages with:
  - score explanation;
  - operator evidence;
  - failed samples;
  - issue distribution;
  - improvement suggestions.
- Build visualizations:
  - score radar or grouped bar chart for 17 indicators;
  - dataset profile cards;
  - missingness and duplication charts;
  - label/category distribution charts;
  - time distribution charts;
  - embedding/cluster visualization when available.
- Add report export.

## Phase 5: Transportation Domain Extension

- Add highway operation indicators:
  - road section coverage;
  - toll station coverage;
  - event type coverage;
  - peak/off-peak coverage;
  - weather and holiday coverage;
  - incident handling chain completeness.
- Add smart maintenance indicators:
  - disease category coverage;
  - disease severity balance;
  - multi-season and multi-angle coverage;
  - asset code match rate;
  - maintenance closure linkage.
- Add video/perception indicators:
  - video clarity pass rate;
  - valid frame ratio;
  - occlusion rate;
  - night/rain/fog usability;
  - camera-point stability;
  - device-vendor coverage.
- Add transportation LLM/RAG corpus indicators:
  - document structure quality;
  - chunking accuracy;
  - citation traceability;
  - version timeliness;
  - QA alignment;
  - hallucination-risk sample ratio;
  - terminology standardization.

## Phase 6: Productization

- Add user/project management if needed.
- Add scheduled evaluation and historical trend comparison.
- Add evaluation template management for different dataset types.
- Add manual review workflow for semi-automatic indicators.
- Add API documentation.
- Add deployment scripts and environment templates.
