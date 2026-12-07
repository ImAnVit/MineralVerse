# MineralVerse

MineralVerse is an interactive crystallography and mineralogy explorer for nine
curated minerals. It visualizes imported crystal structures, computes geometric
and distortion descriptors from the deposited coordinates, and documents the
provenance of every displayed value.

Live site: https://imanvit.github.io/MineralVerse/

## Capabilities

- Interactive 3D crystal structures with symmetry-expanded sites and bonds.
- Derived geometry: bond lengths, coordination, polyhedral distortion indices
  (Baur Δ, quadratic elongation λ, angle variance σ²), calculated density,
  d-spacings and Bragg angles.
- Side-by-side mineral comparison.
- CIF import through the same parser and validation path used by the bundled
  records.
- Evidence ledger for eight frozen investigations, with separate verification
  status and scientific outcome, and a downloadable reproducibility archive.
- Provenance labels for experimental, calculated and illustrative content.

The bundled minerals are quartz, halite, calcite, beryl, rutile, gypsum,
pyrite, forsterite and grossular.

## Stack

React 19, TypeScript 5.8, Vite 7, three.js with React Three Fiber, and Zustand.
The application is a static site with no server-side code.

## Development

Requires Node.js 24 and npm.

```bash
npm ci
npm run dev          # local development server
npm test             # unit tests
npm run build:site   # production build of the published site
```

`npm run build` runs the full research pipeline, which additionally regenerates
the evidence archive from the verification records. Those records are not part
of this public repository; the frozen pipeline and its inputs are contained in
the reproducibility archive described below. The GitHub Pages workflow uses
`npm run build:site`, so the published archive is copied unchanged.

The site is served under the `/MineralVerse/` base path.

## Evidence archive

The site provides a frozen reproducibility bundle for the eight investigations:

- File: `public/evidence/mineralverse-p1.35.zip`
- Size: 3,963,391 bytes
- SHA-256: `83c6d9363b76312f9e8b3376510adc2f46a7dfe4c970c35d7b8167005ba0dc17`

The archive contains the investigation manifests, accepted evidence, related
diagnostics, deterministic reports and a source-code snapshot. It is not the
manuscript and does not contain the manuscript, its figures or the author's
contact details.

The website, the reproducibility archive and the published manuscript are three
separate artefacts. The archive documents how accepted computational results
were produced; the manuscript reports the scientific argument.

## Manuscript

The associated manuscript is:

> Andriiko, V. *Metric-Dependent Polyhedral Distortion Rankings: Reproducible
> Computational Evidence from Forsterite and Beryl.* ResearchGate publication
> 418888422.
> https://www.researchgate.net/publication/418888422_Metric-Dependent_Polyhedral_Distortion_Rankings_Reproducible_Computational_Evidence_from_Forsterite_and_Beryl_Running_title_Metric-dependent_distortion_rankings

The manuscript is not included in this repository or in the archive. Its text,
figures and any statements about peer review remain with the publication.

## Licence

The MIT licence in [LICENSE](LICENSE) applies to the original application code
in this repository. It does not apply to:

- the manuscript, its text or figures;
- the reproducibility archive or the third-party material it contains;
- third-party crystallographic structures and datasets, which remain subject to
  their original source terms and should be cited through the references shown
  in the application;
- the bundled fonts, which are third-party software under the SIL Open Font
  License 1.1.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for font copyright and
licence notices and for the scope of third-party crystallographic data.

MineralVerse is an independent-researcher project. Curated values are
transcribed from cited sources and checked against deposited structures, but
they should be verified against the primary literature before quantitative use.
Schematic spectra and phase diagrams are illustrative and are not measured data.
