# MineralVerse P1.41 — Independent Verification of Investigation 1

**Status:** PASS

**Investigation:** `investigation-1`

## Frozen source integrity

- Path: `src/data/beryl.cif`
- SHA-256: `e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c`
- Byte length: 2561
- Hash match: yes
- Byte-length match: yes

## Registered reference

Within beryl, is the Si–O bond to the Si-bridging oxygen (O1, bonded to two Si) shorter than the Si–O bonds to the O2 oxygens (bonded to Al, Be and one Si)?

- Accepted O1 mean: 1.5947 Å
- Accepted O2 mean: 1.6188 Å
- Accepted registered delta, O2 − O1: 0.0241 Å
- Operational threshold: +0.010 Å
- Accepted outcome: `consistent`

The registered sign convention is Δ = mean(Si–O2) − mean(Si–O1). The requested O1 − O2 value is reported separately with the opposite sign.

## Independent method

- Standalone P1.41 CIF parser and periodic Si–O enumerator; no production Investigation 1 imports.
- One core Si site with periodic images enumerated over shifts -1, 0, +1 on each axis.
- Symmetry-copy deduplication tolerance: 0.00001 fractional.
- Bond criterion: d >= 0.4 Å and d <= 1.25 × (1.11 + 0.66) = 2.2125 Å.
- Exactly four bonded oxygen ligands at the core Si site.
- Per crystallographic oxygen site, using the maximum number of Si neighbours over all expanded periodic copies; at least two means Si-bridging.
- Symmetry copies are deduplicated modulo the unit cell; each core-Si ligand is keyed by oxygen site, copy index and periodic shift.

## Reconstructed sites

- Symmetry operations: 24
- Asymmetric sites: 5
- Expanded atoms after deduplication: 58
- Core Si site: label Si, site index 2, multiplicity 12, coordination 4.

## Oxygen classification

| Site | Site index | Multiplicity | Maximum Si neighbours | Class | Bonds per core Si | Mean (Å) | Minimum (Å) | Maximum (Å) |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| O1 | 3 | 12 | 2 | Si-bridging | 2 | 1.5947002669 | 1.5940638442 | 1.5953366897 |
| O2 | 4 | 24 | 1 | non-bridging | 2 | 1.6188189773 | 1.6188189773 | 1.6188189773 |

## Individual Si–O bonds

| Bond | Oxygen site | Site index | Copy index | Periodic shift | Distance (Å) | Class |
| ---: | --- | ---: | ---: | --- | ---: | --- |
| 1 | O1 | 3 | 0 | 0, 0, 0 | 1.5940638442 | Si-bridging |
| 2 | O1 | 3 | 7 | 0, -1, 0 | 1.5953366897 | Si-bridging |
| 3 | O2 | 4 | 0 | 0, 0, 0 | 1.6188189773 | non-bridging |
| 4 | O2 | 4 | 11 | 0, 0, -1 | 1.6188189773 | non-bridging |

## Independent result

- O1 mean: 1.5947002669 Å
- O2 mean: 1.6188189773 Å
- Registered delta, O2 − O1: 0.0241187104 Å
- Requested O1 − O2: -0.0241187104 Å
- Threshold decision: `consistent`

## Comparison with accepted legacy values

- O1 mean difference: 0.0000002669 Å
- O2 mean difference: 0.0000189773 Å
- Registered delta difference: 0.0000187104 Å
- Accepted values reproduced at four decimal places: yes

**Discrepancies**

- None.

## Portfolio status

- Upgrade eligible: yes
- Upgrade applied: no
- Current frozen manifest status: `legacy-unverified`
- P1.41 independently passes, but the task scope prohibits modifying the frozen Investigation 1 manifest and accepted historical results.

## Limitations

- This verifies one beryl determination and does not establish causality, statistical significance or universality.
- Symmetry-equivalent oxygen copies are not independent observations.
- The CIF supplies no coordinate covariance or estimated standard deviations for propagation; the 0.010 Å threshold is operational, not scientific uncertainty.
- The registered decision quantity is O2 − O1; the requested O1 − O2 value is reported separately with the opposite sign.
- Periodic images are searched only over shifts -1, 0, +1. This is sufficient for the frozen beryl cell and cutoff, but the exported distance helper is not a general guarantee for arbitrary skewed cells.
- No replication or reinterpretation of Investigations 2–8 was performed.

No replication of Investigations 2–8 was performed.
