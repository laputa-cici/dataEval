# Metrics And Operators

This document maps the 17 quality evaluation indicators to implementable operators. The mapping is an initial design and should evolve with real datasets.

## Output Contract

Every operator should return:

- `metric_id`
- `metric_name`
- `status`
- `raw_values`
- `score`
- `risk_level`
- `evidence`
- `sample_issues`
- `confidence`
- `recommendations`

## Documentation Indicators

| ID | Indicator | Initial Operator Idea |
| --- | --- | --- |
| 1 | Basic information completeness | Check dataset size, sample count, format, file structure, access channel, and support contact in metadata/docs. |
| 2 | Content feature completeness | Check modality, distribution description, label statistics, sample examples, and limitation notes. |
| 3 | Construction process completeness | Check source, collection method, processing flow, annotation rules, and version control. |
| 4 | Application instruction completeness | Check license, target scenario, evaluation method, benchmark result, and application case. |

Documentation indicators can start as checklist-based scoring, then add LLM-assisted review and manual confirmation.

## Data Quality Indicators

| ID | Indicator | Candidate Operators |
| --- | --- | --- |
| 5 | Format compliance | Schema validation, file readability, JSON/CSV/parquet compliance, field type checks. |
| 6 | Safety compliance | Rule blacklist, sensitive content classifier, toxicity model, LLM-assisted review. |
| 7 | Annotation compliance | Required label fields, label taxonomy match, annotation format check, annotator/process metadata check. |
| 8 | Structural completeness | Missing rate, empty field ratio, required field coverage, constant-value ratio. |
| 9 | Content authenticity | Source traceability ratio, citation/source URL coverage, factuality checks for text corpora. |
| 10 | Content consistency | Text-label consistency, cross-field consistency, semantic similarity, cross-modal alignment later. |
| 11 | Type consistency | Domain relevance score, label/type distribution drift, embedding distribution comparison. |
| 12 | Content cleanliness | Exact/near duplicate rate, noise characters, invalid encoding, abnormal length, outlier detection. |

## Model Application Indicators

| ID | Indicator | Candidate Operators |
| --- | --- | --- |
| 13 | Content diversity | Category coverage, entropy, embedding cluster coverage, Self-BLEU, semantic distance. |
| 14 | Scale completeness | Sample count, token count, class sample thresholds, long-tail analysis. |
| 15 | Content timeliness | Timestamp coverage, update recency, version freshness, time-window distribution. |
| 16 | Annotation accuracy | Golden-set accuracy/F1/EM, manual audit pass rate, LLM-assisted spot checks. |
| 17 | Model adaptability | PPL, downstream benchmark score, RAG retrieval/factuality score, performance delta. |

## Score Layers

- Operator raw value: direct measurement, such as missing rate or duplicate rate.
- Operator score: normalized to 0-100 through configurable thresholds.
- Indicator score: weighted aggregation of one or more operators.
- Dimension score: weighted aggregation of indicators in the dimension.
- Final score: weighted aggregation of dimensions plus optional domain extension score.

## MVP Operator Priority

1. Format compliance.
2. Structural completeness.
3. Content cleanliness through duplicate and invalid-value checks.
4. Scale completeness.
5. Content timeliness.
6. Documentation checklist scoring.
7. Content diversity through distribution and entropy.

These operators are deterministic, cheap, and useful before introducing LLM or model-heavy evaluation.
