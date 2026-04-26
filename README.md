# dataEval

Dataset quality evaluation system based on specification-driven indicators and executable quality operators.

The project goal is to build:

- a dataset evaluation engine;
- a scoring system aligned with the 17 indicators from "High Quality Dataset - Quality Evaluation Specification";
- a frontend dashboard for dataset quality reports;
- transportation-domain enhanced indicators for Zhejiang traffic datasets.

See:

- `数据集质量评估工作调研.md`
- `docs/roadmap.md`
- `docs/architecture.md`
- `docs/metrics.md`

## Quick Start

Run the demo evaluation:

```bash
python3 -m dataeval examples/sample_traffic_dataset/manifest.json -o reports/latest-report.json
```

Or:

```bash
./scripts/run_demo.sh
```

Run tests:

```bash
python3 -m unittest discover -s tests
```

Preview the dashboard:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000/frontend/
```

## Current MVP

The first executable version includes:

- manifest-based dataset registration;
- CSV profiling;
- 7 initial operators covering documentation completeness, format compliance, structural completeness, duplicate cleanliness, diversity, scale completeness, and timeliness;
- JSON report generation;
- a static dashboard that reads `reports/latest-report.json`.
