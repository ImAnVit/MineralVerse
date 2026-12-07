# CIF regression corpus — sources, identifiers, licences

All real fixtures **except pyrite** were retrieved from the **Crystallography Open
Database (COD)**, https://www.crystallography.net/cod/, on the retrieval dates
recorded per fixture below. Each file
is preserved byte-for-byte as downloaded. SHA-256 checksums below were computed at
retrieval. Pyrite is the one publisher-sourced fixture; see
[Publisher-sourced real fixture: pyrite](#publisher-sourced-real-fixture-pyrite).

COD licence terms (verbatim from the file headers):
- **Public-domain entries** (beryl, gypsum-I): "All data on this site have been
  placed in the public domain by the contributors."
- **Attribution entries** (quartz, rutile, gypsum, calcite, anorthoclase, halite,
  forsterite, grossular, forsterite-1572966):
  "The file may be used within the scientific community so long as proper
  attribution is given to the journal article from which the data were obtained."
  Original data provided by the American Mineralogist Crystal Structure Database
  (AMCSD, http://rruff.geo.arizona.edu/AMS/amcsd.php) or IUCr Journals
  (http://journals.iucr.org/). Attribution to the original publication is required.

## Real fixtures

| File | Mineral | COD id | Source URL | Original publication (as in CIF) | AMCSD/IUCr | Licence | Retrieved | SHA-256 |
|---|---|---|---|---|---|---|---|---|
| quartz-9000775.cif | α-quartz | 9000775 | https://www.crystallography.net/cod/9000775.cif | Levien, Prewitt & Weidner (1980) "Structure and elastic properties of quartz at pressure P = 1 atm", American Mineralogist 65, 920–930 | AMCSD 0000789 | attribution | 2026-11-12 | 573e4a570f2cf9e5c338cfb4f23c94fe6c6254de5ee90d9851204d912aa5ea48 |
| rutile-9004141.cif | rutile | 9004141 | https://www.crystallography.net/cod/9004141.cif | Meagher & Lager (1979) "Polyhedral thermal expansion in the TiO2 polymorphs…", The Canadian Mineralogist 17, 77–85 | AMCSD 0005164 | attribution | 2026-11-12 | ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce |
| beryl-1010541.cif | beryl | 1010541 | https://www.crystallography.net/cod/1010541.cif | Bragg (1926) "The Structure of Beryl, Be3 Al2 Si6 O18", Proc. R. Soc. Lond. A 111, 691–714, DOI 10.1098/rspa.1926.0088 | MPOD/ROD | public domain | 2026-11-12 | ebd3aa572e97fe702db2dfc140a8661f36f7f7b863c37bb142922289c4a3a0c4 |
| gypsum-2300258.cif | gypsum | 2300258 | https://www.crystallography.net/cod/2300258.cif | Henry, Weller & Wilson (2009) "Neutron powder diffraction in materials with incoherent scattering: an illustration of Rietveld refinement quality from nondeuterated gypsum", Journal of Applied Crystallography 42(6), 1176–1188, DOI 10.1107/S0021889809043210 | IUCr | attribution | 2026-11-12 | 7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b |
| gypsum-I-5000039.cif | gypsum (I2/c setting) | 5000039 | https://www.crystallography.net/cod/5000039.cif | Cole & Lancucki "A refinement of the crystal structure of gypsum" | — | public domain | 2026-11-12 | 459cb8143bdc98a2ff26d07cdfdc7e558592b4cd0a2d33cc741c993767307d39 |
| calcite-9000965.cif | calcite | 9000965 | https://www.crystallography.net/cod/9000965.cif | Markgraf & Reeder "High-temperature structure refinements of calcite and magnesite", American Mineralogist | AMCSD 0000984 | attribution | 2026-11-12 | c596e4a99149426e0ec393bc53cc6048f3ab3a682f65a8da83668ea16777a112 |
| anorthoclase-9000856.cif | anorthoclase | 9000856 | https://www.crystallography.net/cod/9000856.cif | Harlow "Anorthoclase…", American Mineralogist | AMCSD 0000875 | attribution | 2026-11-12 | cb43a02d51057c2a88ce3ffdf34177ddd18a91f9052db09426b2af34535ba362 |
| halite-9000629.cif | halite | 9000629 | https://www.crystallography.net/cod/9000629.cif | Finger & King "…halite…", American Mineralogist | AMCSD 0000641 | attribution | 2026-11-12 | 13e13dd4ffecc864efe30f4d0e3b008e670c697053bc56a4c9e50bca1bd95d61 |
| beryl-9001018.cif | beryl | 9001018 | https://www.crystallography.net/cod/9001018.cif | Hazen, Au & Finger (1986) "High-pressure crystal chemistry of beryl (Be3Al2Si6O18) and euclase (BeAlSiO4OH) Sample: Pressure = .001 kbar", American Mineralogist 71, 977–984 | AMCSD 0001040 | attribution | 2026-11-14 | e8b34d7d7f39c09bf232ecc1cfdd80b7f7ab1dcf1759ebb62b30a1f72ad75e2c |
| forsterite-9000319.cif | forsterite | 9000319 | https://www.crystallography.net/cod/9000319.cif | Smyth & Hazen (1973) "The crystal structures of forsterite and hortonolite at several temperatures up to 900 °C, T = 25 °C", American Mineralogist 58, 588–593 | AMCSD 0000328 | attribution | 2026-11-16 | 550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd |
| forsterite-1572966.cif | forsterite (defect-rich) | 1572966 | https://www.crystallography.net/cod/1572966.cif | Jundullah Hanafi et al. (2024) "Synthesis, structural and spectroscopic characterization of defect-rich forsterite as a representative phase of Martian regolith", IUCrJ 11(6), DOI 10.1107/S2052252524009722 | IUCr | attribution | 2026-11-16 | 850ff8455b5c08928876e6cfbff5c4e399a9d8f45a9ffbd2d9f72cc9c6956f15 |
| grossular-9000439.cif | grossular | 9000439 | https://www.crystallography.net/cod/9000439.cif | Meagher (1975) "The crystal structures of pyrope and grossularite at elevated temperatures, T = 25 °C", American Mineralogist 60, 218–228 | AMCSD 0000450 | attribution | 2026-11-18 | 8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8 |

### Two beryl fixtures, two determinations

`beryl-1010541.cif` (Bragg 1926) is the **parser regression** fixture: public
domain, 2-decimal coordinates, and a different origin setting (Si at z = 0.25).
It is covered by corpus.test.ts category 3 and must stay byte-identical.

`beryl-9001018.cif` (Hazen, Au & Finger 1986) is the **bundled curated**
determination, copied byte-for-byte to `src/data/beryl.cif`. It is a separate
source with its own licence (attribution, not public domain), 5-decimal
coordinates, Si at z = 0, and isotropic ADPs. Neither fixture's values are
borrowed by the other. COD revision 291269 (2024-04-18) inserted `_cell_formula_units_Z 2`
("cif/9: Inserting Z values for entries in the 9 range"); Z was not reported by
AMCSD. The file carries no `_chemical_compound_source`, so the sample origin is
not asserted, and no `_diffrn_ambient_temperature`, so conditions reads
"P = 100 kPa" only.

### Rutile: one determination, a bundled copy and a synthetic derivative

`rutile-9004141.cif` (Meagher & Lager 1979) is both the **parser regression**
fixture and the **bundled curated** determination: `src/data/rutile.cif` is a
byte-for-byte copy of it, with the same SHA-256
`ce9abab142351e802bde3eb40dbb554bb3ccec08e8c6ddc4299c0c532e9794ce`. There is no
second rutile determination in the corpus. Bundled copy is COD revision 291351
dated 2024-04-25, licence **attribution** (not public domain).

The file carries no `_atom_site_occupancy` column, so the parser defaults every
site to occupancy 1; that default is disclosed in the record provenance rather
than presented as a reported measurement. It also carries no
`_diffrn_ambient_temperature` or `_diffrn_ambient_pressure` tag, so
`structure.conditions` stays null: the 25 °C sample temperature appears only in
the publication title text ("Sample at 25 degrees C") and the pressure is
undocumented. Anisotropic ADPs are present and read; `_atom_site_U_iso_or_equiv`
is present but not read by the parser and survives in `rawCif` alone. No
`_chemical_compound_source` tag is present, so no sample origin is asserted.

`rutile-fullcell.cif` (see Synthetic fixtures below) is **not** a database entry
and is never used as the curated source. It is a derived expansion of this same
asymmetric unit, kept only to reproduce the over-expansion defect.

The Handbook of Mineralogy rutile entry reports a different cell
(a = 4.5937 Å, c = 2.9587 Å, marked "synthetic") and its own D(meas.) 4.23(2) and
D(calc.) 4.25. Those are curated separately in `RUTILE_PROPERTIES` and are never
substituted for the diffraction values (a = b = 4.593 Å, c = 2.959 Å,
`_exptl_crystal_density_diffrn` 4.250).

### Gypsum: two determinations, one bundled copy

`gypsum-2300258.cif` (Henry, Weller & Wilson 2009) is both the **parser
regression** fixture for hydrogen/water sites and the **bundled curated**
determination: `src/data/gypsum.cif` is a byte-for-byte copy of it, with the same
SHA-256 `7974b03dd8eecddb694edab459a1e808ee4b5f8515b78cd42410cd98c8528b3b`.
Bundled copy is COD revision 176809 dated 2016-02-21, licence **attribution**
(not public domain); the original data were provided by IUCr Journals. It is a
neutron powder diffraction refinement in C2/c (#15), monoclinic, Z = 4, with all
seven reported sites including the two hydrogen sites, anisotropic displacement
parameters and explicit occupancy 1.0.

Four parser limitations are disclosed in the record provenance rather than
silently worked around:

- `_cell_measurement_temperature 300` is present, but the parser reads only
  `_diffrn_ambient_temperature`, so `structure.conditions` stays null. The 300 K
  measurement temperature is therefore reported in the provenance detail, not as
  a structured condition. No pressure tag of any kind is present.
- `_chemical_name_common Gypsum` is present, but the parser reads only
  `_chemical_name_mineral`, so `mineralName` is null.
- `_chemical_formula_sum 'Ca H4 O6 S'` canonicalizes to `CaH4SO6`. The
  conventional mineral formula CaSO4·2H2O appears only in
  `_chemical_formula_moiety CaSO4.2H2O`; the canonicalizer output is never
  presented as the mineral formula.
- No `_diffrn_*` tag, no R-factor and no `_exptl_crystal_density_diffrn` are
  present, so `classifyProvenance` returns **unknown** despite the documented
  experimental neutron-diffraction evidence. The curated record overrides this
  to `experimental` and states that the classifier result was unknown.

There is no reported density. The 2.30576 g/cm³ shown for the record is derived
from the structural formula, Z and cell volume, and is labelled calculated.

`gypsum-I-5000039.cif` (Cole & Lancucki) is a **separate determination** in the
I2/c setting, public domain, kept as a regression fixture only. It lists five
sites with no hydrogen positions: the water hydrogen survives only as
`_atom_site_attached_hydrogens 2` on O3, and the COD depositor (Antanas Vaitkus,
2017-08-16) records "Removing the dummy hydrogen atom 'H1+'." It carries no
anisotropic or isotropic displacement parameters and no `_diffrn_*` or
`_cell_measurement_*` tag, so no measurement conditions are available. It is
never used as the curated source and none of its structural values — including
its own `_exptl_crystal_density_meas 2.31` and cell volume 494.4 — are borrowed
by the bundled record.

### Forsterite: one curated determination and one defective regression fixture

`forsterite-9000319.cif` (Smyth & Hazen 1973) is both the **parser regression**
fixture and the **bundled curated** determination: `src/data/forsterite.cif` is a
byte-for-byte copy of it, 2,490 bytes, LF line endings, with the same SHA-256
`550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd`. Bundled copy is
COD revision 303136 dated 2025-11-01, licence **attribution**; the original data
were provided by AMCSD (0000328). It is orthorhombic **Pbnm** (#62, Hall
`-P 2c 2ab`, H-M `P b n m`), Z = 4, a = 4.756 / b = 10.207 / c = 5.980 Å,
V = 290.296 Å³, six asymmetric sites expanding to 28 atoms per cell
(Mg₈Si₄O₁₆ = 4 × Mg₂SiO₄), with two distinct Mg octahedral sites (M1/M2) and
isolated SiO₄ tetrahedra — the nesosilicate end-member of the olivine group.

Parser limitations are disclosed in the record provenance rather than silently
worked around:

- No `_atom_site_occupancy` column is present, so the parser defaults every site to
  occupancy 1. That default is disclosed as **assumed**, not presented as a reported
  measurement.
- Six isotropic `_atom_site_U_iso_or_equiv` values are present (Mg1 0.00329,
  Mg2 0.00279, Si 0.00101, O1 0.00342, O2 0.00304, O3 0.00342 Å²), but the parser
  maps only anisotropic `_atom_site_aniso_U_*` into `uij`. All six sites therefore
  have **`uij === null`**; the refined U_iso values are carried as curated metadata
  with their units. No anisotropic ADP is invented, and U_iso is **not** asserted to
  equal trace(U)/3 of any other determination.
- There is **no Wyckoff-letter tag** and the parser has no Wyckoff slot, so
  `wyckoff === null` for every site. Mg1 4a; Mg2/Si/O1/O2 4c; O3 8d are curated
  metadata, not read from the bytes.
- `_diffrn_ambient_temperature 298.15` is present and read, so
  `structure.conditions` is "T = 298.15 K". **No pressure tag** of any kind is
  present, so no pressure is invented.
- The refinement R-factor (R = 0.048) and the cell esds (~1 part per thousand) come
  from the **publication**, not from CIF tags; both are curated metadata. The CIF
  carries no esd on the cell lengths and no `_refine_ls_R_factor_*` tag.
- The specimen is **synthetic melt-grown forsterite** (Union Carbide, supplied by
  A. Duba) with a 0.16 wt% MnO trace impurity. This is disclosed from the
  publication; the file's own `_chemical_compound_source` says only "Synthetic", so
  the detailed origin is never asserted from the bytes.
- No `_exptl_crystal_density_meas` is present. The 3.2191 g/cm³ shown for the record
  is **derived** from Z × formula and cell volume and labelled calculated. The
  Handbook of Mineralogy forsterite entry reports D(meas.) 3.275 and D(calc.) 3.271;
  those are curated separately in `FORSTERITE_PROPERTIES` and are never substituted
  for the diffraction values.

`forsterite-1572966.cif` (Jundullah Hanafi et al. 2024) is a **separate, defect-rich
synthetic determination** kept only as a regression fixture. COD revision 295660
dated 2024-10-29, licence **attribution**, original data from IUCr Journals. It
parses cleanly (zero parser errors and warnings) but its minimum Si–O contact is
**1.47875 Å**, below the mandatory **1.55–1.85 Å Si–O sanity gate**.
`forsterite.test.ts` asserts that the gate rejects it while the curated 9000319
determination passes (Si–O 1.6149–1.65303 Å). It is never used as the curated source
and none of its structural values are borrowed by the bundled record. COD 9000535
is **not** used as a source for forsterite anywhere in this corpus.

### Grossular: one curated determination

`grossular-9000439.cif` (Meagher 1975) is both the **parser regression** fixture and
the **bundled curated** determination: `src/data/grossular.cif` is a byte-for-byte
copy of it, 4,037 bytes, LF line endings, with the same SHA-256
`8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8`. Bundled copy is
COD revision 291269 dated 2024-04-18, licence **attribution**; the original data
were provided by AMCSD (0000450). It is cubic **Ia-3d** (#230, Hall `-I 4bd 2c 3`,
H-M `I a -3 d`), Z = 8, a = b = c = 11.846 Å, V = 1662.322 Å³, four asymmetric
sites expanding to 160 atoms per cell (Ca₂₄Al₁₆Si₂₄O₉₆ = 8 × Ca₃Al₂Si₃O₁₂):
SiO₄ tetrahedra (Si 1.647 Å), AlO₆ octahedra (Al 1.921 Å) and CaO₈ dodecahedra
(Ca–O 2.319–2.493 Å). This is the first garnet and the first structure in the
corpus where CN 4, 6 and 8 coexist.

Parser limitations and publication-derived values are disclosed in the record
provenance rather than silently worked around:

- No `_atom_site_occupancy` column is present, so every site defaults to occupancy
  1.000, disclosed as **assumed** (the analysed Table 1 composition is not the model).
- The anisotropic loop covers **Ca, Si and O only**; Al has
  `_atom_site_U_iso_or_equiv 0.00507` and no anisotropic row, so Al's `uij` stays
  **null** while Ca, Si and O carry tensors. The publication refined the octahedral
  site isotropically in its final cycles.
- There is **no Wyckoff-letter tag**, so `wyckoff === null` for every site. Ca 24c,
  Al 16a, Si 24d and O 96h are curated for the Ia-3d setting, not read from the bytes.
- `_diffrn_ambient_temperature 298.15` is read into `structure.conditions`; **no
  pressure tag** is present, so no pressure is inferred.
- The weighted residual wR = 0.024 and the cell esd 11.845(2) Å come from the
  **publication**, not from CIF tags. The CIF carries no parenthetical esds and no
  `_refine_ls_*` tag.
- The publication specimen is a grossularite from Asbestos, Quebec, analysed as
  Ca₂.₉₆Mg₀.₀₄Al₁.₉₅Ti₀.₀₅Si₃O₁₂ with a calculated density of 3.62 g/cm³. The CIF
  has no `_chemical_compound_source` tag and its `_chemical_formula_sum` is the ideal
  Ca₃Al₂Si₃O₁₂; the analysed composition is disclosed but is **not** the record
  formula.
- No `_exptl_crystal_density_meas` is present. The 3.5997 g/cm³ shown for the record
  is **derived** from Z × formula and cell volume; the CIF diffraction value is 3.600
  and the Handbook of Mineralogy grossular entry reports D(meas.) = D(calc.) = 3.594
  for a different cell (a = 11.851 Å). All are kept separate.
- COD 9000236 (idealized formula that hides ~2.5 % Fe³⁺) and COD 9000622 (not
  primary-verified) are **not** used.
- When the Hall symbol is present the resolver uses it, so a declared IT number that
  contradicts the H-M symbol is not rejected on its own. The negative regression
  therefore removes the Hall symbol before changing #230 to #227, as for the other
  COD records; the bundled file is internally consistent (Hall, H-M and #230 agree).

### Coverage map (brief Task 1 categories)

1. α-quartz → quartz-9000775
2. rutile → rutile-9004141
3. beryl → beryl-1010541
4. gypsum → gypsum-2300258
5. calcite → calcite-9000965
6. partial occupancies → anorthoclase-9000856 (Al/Si and K/Na mixed sites)
7. hydrogen + water sites → gypsum-2300258 (CaSO4·2H2O, explicit H + water O)
8. centered lattice → halite-9000629 (F), gypsum-2300258 (C), calcite-9000965 (R),
   gypsum-I-5000039 (I)
9. sulfide S–S dimer with corner-sharing FeS₆ → pyrite (added in P1.9p;
   publisher-sourced, not COD — see below)
10. isolated SiO₄ nesosilicate with two distinct Mg octahedral sites → forsterite-9000319
    (added in P1.11; orthorhombic Pbnm, M1/M2 MgO₆ + SiO₄; forsterite-1572966 is the
    defective Si–O regression fixture — see above)
11. garnet with CN 4 + 6 + 8 coexistence and a 160-atom cubic cell → grossular-9000439
    (added in P1.14; cubic Ia-3d, SiO₄ / AlO₆ / CaO₈; 2×2×2 is the largest
    budget-compliant equal-axis supercell)

## Publisher-sourced real fixture: pyrite

Pyrite is the only fixture in this corpus that does **not** come from COD. It is an
extracted datablock from a publisher's supplementary CIF, so it has no COD id, no
AMCSD id and no COD revision date.

### The original publisher file (not bundled)

| Field | Value |
|---|---|
| Filename | `j-55-01572-sup8.cif` |
| Bytes | 353,526 |
| SHA-256 | `9650df5dfc6bf7ff094de2deadbef4e874076bf2d6bb7608bae3156cf6d23f28` |
| Source URL | https://pmc.ncbi.nlm.nih.gov/articles/instance/9721321/bin/j-55-01572-sup8.cif |
| Publisher supplement DOI | https://doi.org/10.1107/S1600576722009888/vb5042sup8.cif |
| Publication | McDougall et al. (2022), *Journal of Applied Crystallography* **55**, 1572–1582, DOI 10.1107/S1600576722009888 |
| Licence | CC-BY |
| Line endings | CRLF |
| Retrieved | 2026-11-15 (P1.9n) |

The original is a **multi-phase GSAS-II Rietveld output with eight datablocks**, not
a single-mineral entry:

| # | Datablock | Original lines | Byte range | Bytes | Content |
|---|---|---|---|---|---|
| 0 | `data_NEW5minmill_publ` | 2–164 | [2, 5195) | 5193 | narrative fields, all `?` |
| 1 | `data_NEW5minmill_overall` | 165–188 | [5195, 6072) | 877 | refinement method, GSAS-II, GoF, Rwp |
| 2 | `data_NEW5minmill_phase_0` | 189–330 | [6072, 10690) | 4618 | **pyrite FeS₂** |
| 3 | `data_NEW5minmill_phase_2` | 331–564 | [10690, 21291) | 10601 | albite |
| 4 | `data_NEW5minmill_phase_4` | 565–718 | [21291, 27136) | 5845 | pyrrhotite-4M |
| 5 | `data_NEW5minmill_phase_1` | 719–869 | [27136, 32359) | 5223 | quartz |
| 6 | `data_NEW5minmill_phase_3` | 870–1041 | [32359, 38487) | 6128 | rutile |
| 7 | `data_NEW5minmill_pwd_0` | 1042–end | [38487, 353526) | 315039 | powder pattern, radiation, phase fractions, R-factors |

At 353 KB it is far larger than any bundled CIF (2–9 KB) and `parseCif` reads only
`blocks[0]`, which here is the empty narrative block. It is therefore **kept outside
the application bundle**; its URL, filename, byte size, SHA-256 and datablock byte
range are carried in the pyrite record's provenance instead. The relationship
between original and derivative is never dropped.

### The bundled derivative

| Field | Value |
|---|---|
| Fixture | `pyrite-FeS2-NEW5minmill-phase_0.derivative.cif` |
| Bundled copy | `src/data/pyrite.cif` (byte-for-byte identical) |
| Bytes | 4,618 |
| SHA-256 | `218c4c99d66682ecd162eba949e8c2ec062091bf4393bab3fff85038259415d2` |
| Datablock | `data_NEW5minmill_phase_0` |
| Extraction | original bytes **[6072, 10690)**, original lines **189–330** |
| Line endings | CRLF, inherited from the original (142 CRLF, 0 bare LF) |
| Licence | CC-BY, from the publication — the derivative carries **no header licence statement** |

**This is an extracted datablock, not an original standalone publisher file.** The
extraction is byte-identical: `original[6072:10690] == derivative`, verified with
`cmp` at acquisition (P1.9n), at qualification (P1.9o) and again before bundling
(P1.9p). No coordinate, occupancy, ADP, symmetry operation or other scientific value
was edited. CRLF is preserved deliberately — converting to LF would change the hash
and break byte-identity with the source slice.

All 65 tags of the original datablock are present, with the same multiset. **171 tags
that exist elsewhere in the original are genuinely absent from the derivative**,
because they live in the `_overall` and `_pwd_0` blocks: every `_diffrn_*`,
`_refine_ls_*`, `_refln_*` and `_reflns_*` tag, `_pd_calc_method`,
`_computing_structure_refinement`, `_pd_meas_*`, `_publ_*` and `_vrf_*`. The
diffraction conditions, wavelength doublet, reflection count and R-factors are
therefore **curated metadata sourced to the publication**, not values the parser can
read from this file.

Tags the derivative does retain: `_cell_measurement_temperature 300`,
`_exptl_crystal_density_diffrn 5.0054`, `_pd_phase_name FeS2`,
`_pd_proc_ls_pref_orient_corr` (March–Dollase 1.000, axis [0,0,1]) and
`_pd_proc_ls_profile_function` (crystallite size 0.2144(14) µm, microstrain 0.000).

### Parser limitations disclosed in the record provenance

- `_cell_measurement_temperature 300` is present, but the parser reads only
  `_diffrn_ambient_temperature`, which lives in the `_pwd_0` block. So
  `structure.conditions` stays **null** and T = 300 K / P = 100 kPa are curated
  values, exactly as for gypsum.
- `_atom_site_U_iso_or_equiv` is present (Fe1 0.0079(3), S2 0.0097(3) Å²) with
  `_atom_site_adp_type Uiso`, but the parser maps only anisotropic `_atom_site_aniso_U_*`
  into `uij`. Both sites therefore have **`uij === null`**; the refined Uiso values
  are carried as curated metadata with their units. No anisotropic ADP is invented.
- `_atom_site_symmetry_multiplicity` is read (4 and 8), but there is **no Wyckoff-letter
  tag** in the file and the parser has no Wyckoff slot, so `wyckoff === null` for both
  sites. Wyckoff 4a (Fe1) and 8c (S2) are curated metadata.
- `_chemical_compound_source` is present but its value is `?`, so no sample origin is
  asserted by the file. The specimen description comes from the publication.
- `_chemical_name_common` is `?` and `_chemical_name_mineral` is absent, so
  `mineralName` is null.
- The file starts directly with `data_NEW5minmill_phase_0` and has no header comments,
  so `extractLicense()` and `extractRetrieved()` both return `undefined`. The CC-BY
  licence is set explicitly from the publication and the absence of a header
  statement is disclosed.
- `classifyProvenance` returns **experimental** on `_exptl_crystal_density_diffrn`
  alone. That is not sufficient evidence on its own, so the provenance detail carries
  the full Rietveld refinement record from the `_overall` and `_pwd_0` blocks.

### Reported geometry, independently corroborated

The file's own `_geom_bond` loop lists six Fe1–S2 contacts at 2.26580(16) Å (one at
2.2658(5)), three S2–Fe1 contacts at 2.26580(16) Å, and one **S2–S2 contact at
2.1528(7) Å** — the persulfide dumbbell. This independently confirms three Fe plus one
S per sulfur, which is why sulfur must not become a polyhedral centre despite having
four neighbours. The app's own expansion reproduces Fe–S 2.26579 Å and S–S 2.15287 Å.

The Handbook of Mineralogy pyrite entry reports a different cell
(a = 5.4179(11) Å) and D(meas.) 5.018 / D(calc.) 5.013. Those are curated separately
in `PYRITE_PROPERTIES` and are never substituted for the diffraction values
(a = 5.419730(29) Å, V = 159.1963(26) Å³, `_exptl_crystal_density_diffrn` 5.0054).

## Synthetic fixtures

- `rutile-fullcell.cif` — derived from COD 9004141 by expanding its asymmetric unit
  (Ti 0,0,0; O 0.3051,0.3051,0) with its own 16 symmetry operations to list the full
  conventional cell (6 sites). Reproduces the over-expansion defect. Not a real
  database entry; provenance is the parent COD 9004141 (attribution licence).
  SHA-256: 6112f24df1d5b89482d463f3f02971caf60a674282701c08c892268f5e64ac66
- `synthetic/*.cif` — hand-authored malformed and deliberately inconsistent files
  (no real-source provenance). See corpus.test.ts for the expected behaviour of each.