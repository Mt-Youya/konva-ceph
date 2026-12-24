# `@ceph/hyperframes` — 690s Cephalometric Algorithm Explainer Composition

A contract-compliant **HyperFrames** (HTML + GSAP) 1920×1080 animated explainer video (`690s` / `11m 30s`, 30 fps) for `@ceph/algorithms`, synced to the 8-chapter plain-language Chinese storyboard in [`packages/explainer/src/storyboard.ts`](../../packages/explainer/src/storyboard.ts).

## Composition Architecture

- **`index.html`**: Root composition (`data-composition-id="main"`, `data-duration="690"`, `1920×1080`), declaring `data-composition-variables` (`title`, `accentColor`), loading GSAP and real computed data (`assets/ceph-data.js`), mounting all 8 scenes back-to-back on `data-track-index="1" data-track-kind="graphics"` and the Chinese captions overlay on `data-track-index="2" data-track-kind="captions"`.
- **`compositions/`**:
  1. `ch1-opening.html` (`0–75s`) — 58 anatomical landmarks constellation, 4 categories, Golden Five (`S, N, A, B, Pog`), 4-layer pipeline.
  2. `ch2-calibration.html` (`75–155s`) — Physical metal ruler, 30° tilted Pythagorean proof, double-scaling bug elimination, `5 / 10 / 15 / 20 mm` linear sweep.
  3. `ch3-planes.html` (`155–245s`) — Constructed geometry AST (`pt`, `mid`, `intersect`, `proj`, `rot`), `SN / FH / OP / HP`, `CONSTRUCTED_GO`, and 3 distinct mandibular planes (`MP_GO1_ME`, `MP_GO_ME`, `MP_GO_GN`).
  4. `ch4-primitives.html` (`245–355s`) — 8 orthogonal geometric primitives unifying 25 legacy formulas (`SNA`, `Z-Angle`, `S-N`, `UL-EP`, `Ptm-A`, `Wits / Overjet / Overbite`, `S-Go/N-Me`, `ANB & Jarabak Sum`).
  5. `ch5-dag.html` (`355–445s`) — 200 rows deduplicated to 125 canonical DAG nodes, Kahn topological compilation, `A +18px` incremental domino (`20` recomputed / `105` reference-reused), 5 structured `MetricOutcome` states.
  6. `ch6-orientation.html` (`445–530s`) — Left-vs-right mirroring via `canonicalizeCoordinates` and `unmirrorOverlay`, verified `200 / 200` parity across all 13 protocols.
  7. `ch7-protocols.html` (`530–615s`) — 13 isolated clinical protocols (`WestChina`, `SH9Hospital`, `DoctorLee`, etc.), `ProtocolValidationError` guards, and zero-recompute Adult vs Mixed-Dentition normative set switching.
  8. `ch8-finale.html` (`615–690s`) — 4-line deep-module facade (`evaluate`, `updateLandmark`, `updateCalibration`, `getMethodReport`), headless ESM targets, and real-time skeletal Class I → II → III morphing.
  9. `captions.html` (`0–690s`) — All 67 timed plain-language Chinese narration cues inside the 80% title-safe lower caption band.
- **`scripts/build-data.mjs`** → **`assets/ceph-data.js`**: Loads real `@ceph/algorithms` via Vite SSR on `packages/algorithms/src/__fixtures__/sample-ceph.json` and writes deterministic real coordinates, contours, measurements, DAG diffs, mirror parity, protocol summaries, and norm-set comparisons to `window.CEPH_EXPLAINER_DATA`.

## Commands

```bash
# Regenerate real @ceph/algorithms data asset
pnpm --filter @ceph/hyperframes build:data

# Run HyperFrames contract, lint, runtime, layout, motion & WCAG contrast check
cd apps/hyperframes && pnpm dlx hyperframes check --json

# Open interactive HyperFrames Studio preview
cd apps/hyperframes && pnpm dlx hyperframes preview

# Render 1920x1080 MP4 (requires FFmpeg & FFprobe)
cd apps/hyperframes && pnpm dlx hyperframes render
```
