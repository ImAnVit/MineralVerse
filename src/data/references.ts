import type { SourceRef } from '../types/mineral'

export const REFERENCES: SourceRef[] = [
  {
    id: 'levien1980',
    citation:
      'Levien, L., Prewitt, C. T. & Weidner, D. J. (1980). Structure and elastic properties of quartz at pressure P = 1 atm. American Mineralogist 65, 920–930.',
    url: 'https://www.crystallography.net/cod/9000775.cif',
    usedFor:
      'α-quartz crystal structure: cell parameters, atomic coordinates, symmetry operations, anisotropic displacement parameters, diffraction density. CIF deposited in the Crystallography Open Database (COD 9000775), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000789).',
    accessed: '2026-11-11',
  },
  {
    id: 'sato1987',
    citation:
      'Sato, R. K. & McMillan, P. F. (1987). An infrared and Raman study of the isotopic species of α-quartz. The Journal of Physical Chemistry 91, 3494–3498.',
    doi: '10.1021/j100297a008',
    usedFor:
      'Experimental Raman band positions of α-quartz (experimental column of Table 2 in Li et al. 2024).',
  },
  {
    id: 'li2024',
    citation:
      'Li, Y., Lee, D. K. J., Cai, P., Zhang, Z., Gorai, P. & Canepa, P. (2024). A database of computed Raman spectra of inorganic compounds with accurate hybrid functionals. Scientific Data 11, 105.',
    doi: '10.1038/s41597-024-02924-x',
    url: 'https://www.nature.com/articles/s41597-024-02924-x',
    usedFor:
      'Γ-point mode symmetries (A1/E) and mode numbering for α-quartz Raman bands (PBE0 hybrid-functional calculation, Table 2).',
    accessed: '2026-11-11',
  },
  {
    id: 'hom',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineralogical Society of America, Chantilly, VA.',
    url: 'https://www.handbookofmineralogy.org',
    usedFor:
      'Physical and optical properties of quartz: hardness, luster, streak, fracture, cleavage, tenacity, diaphaneity, refractive indices, optic sign, melting point.',
  },
  {
    id: 'hemley1994',
    citation:
      'Hemley, R. J., Prewitt, C. T. & Kingma, K. J. (1994). High-pressure behavior of silica. Reviews in Mineralogy and Geochemistry 29, 41–81.',
    usedFor:
      'SiO2 polymorph phase relations and the α–β quartz transition (573 °C at ambient pressure) as context for the schematic stability diagram.',
  },
  {
    id: 'cordero2008',
    citation:
      'Cordero, B., Gómez, V., Platero-Prats, A. E., Revés, M., Echeverría, J., Cremades, E., Barragán, F. & Alvarez, S. (2008). Covalent radii revisited. Dalton Transactions 2832–2838.',
    doi: '10.1039/B801115J',
    usedFor: 'Covalent radii used for sphere sizing and the bond-detection criterion.',
  },
  {
    id: 'bondi1964',
    citation: 'Bondi, A. (1964). van der Waals volumes and radii. The Journal of Physical Chemistry 68, 441–451.',
    doi: '10.1021/j100785a001',
    usedFor: 'van der Waals radii used in space-filling display mode.',
  },
  {
    id: 'iupac2021',
    citation:
      'IUPAC Commission on Isotopic Abundances and Atomic Weights (2021). Standard atomic weights (conventional values).',
    url: 'https://iupac.org/what-we-do/periodic-table-of-elements/',
    usedFor: 'Atomic masses for molar mass, weight composition and calculated density.',
  },
  {
    id: 'jmol',
    citation: 'Jmol / JSmol open-source element color palette (jmol.org).',
    url: 'https://jmol.org',
    usedFor: 'Default CPK/Jmol atom colors.',
  },
  {
    id: 'mindat',
    citation: 'Mindat.org — Hudson Institute of Mineralogy. Quartz variety and locality summaries.',
    url: 'https://www.mindat.org',
    usedFor: 'Encyclopedic context: quartz varieties, color causes and notable localities.',
  },
  {
    id: 'finger1978',
    citation:
      'Finger, L. W. & King, H. E. (1978). A revised method of operation of the single-crystal diamond cell and refinement of the structure of NaCl at 32 kbar. American Mineralogist 63, 337–342.',
    url: 'https://www.crystallography.net/cod/9000629.cif',
    usedFor:
      'Halite crystal structure: cell parameters, atomic coordinates, symmetry operations, isotropic displacement parameters, diffraction density. Determined at 32 kbar (3.2 GPa), not at ambient pressure. CIF deposited in the Crystallography Open Database (COD 9000629), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000641); bundled copy is COD revision 291269 dated 2024-04-18. The file reports no _diffrn_ambient_pressure or _diffrn_ambient_temperature tags, so structure.conditions is left null and the pressure is recorded here and in the structure provenance only.',
  },
  {
    id: 'hom-halite',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001–2005), version 1. Halite entry.',
    url: 'https://www.handbookofmineralogy.org/pdfs/halite.pdf',
    usedFor:
      'Independently reported ambient-pressure properties of halite: hardness 2–2.5, D(meas.) 2.168, D(calc.) 2.165, cleavage {001} perfect, conchoidal fracture, brittle tenacity, vitreous luster, white streak, transparency, isotropic optical character (weakly anisotropic due to stress), n = 1.5443, moderately strong dispersion, colors, occurrence, association and distribution. The handbook also lists an ambient cell (a = 5.6404(1) Å, Fm3m, Z = 4) which differs from the bundled 32 kbar CIF; the two are kept separate. Melting point, piezoelectricity, phase transition, bonding, stability field, polymorphs, varieties and uses are not reported by this entry and are recorded as unknown or empty.',
    accessed: '2026-11-14',
  },
  {
    id: 'markgraf1985',
    citation:
      'Markgraf, S. A. & Reeder, R. J. (1985). High-temperature structure refinements of calcite and magnesite. American Mineralogist 70, 590–600.',
    url: 'https://www.crystallography.net/cod/9000965.cif',
    usedFor:
      'Calcite crystal structure: cell parameters, atomic coordinates, symmetry operations, anisotropic displacement parameters, diffraction density. The bundled file is the 24 °C determination (the publication title carries "Sample: T = 24 C"), deposited in the Crystallography Open Database (COD 9000965), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000984); bundled copy is COD revision 291269 dated 2024-04-18. COD generated _diffrn_ambient_temperature = 297.15 from that comment, so structure.conditions reads "T = 297.15 K"; the file carries no _diffrn_ambient_pressure tag, so no pressure is inferred. The handbook ambient cell and its measured and calculated densities are curated separately in CALCITE_PROPERTIES and are not substituted for these diffraction values.',
    accessed: '2026-11-14',
  },
  {
    id: 'hom-calcite',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001–2005), version 1. Calcite entry.',
    url: 'https://www.handbookofmineralogy.org/pdfs/calcite.pdf',
    usedFor:
      'Independently reported ambient properties of calcite: hardness 3, D(meas.) 2.7102(2), D(calc.) 2.711, cleavage {1011} perfect, conchoidal fracture, brittle tenacity, vitreous luster (pearly on cleavages and {0001}), white streak, transparency to opacity, uniaxial (−) optical character with anomalous biaxial behavior, nω = 1.658, nε = 1.486, very strong dispersion, 2V 0° to small, absorption O > E, colors, occurrence, association and distribution. The handbook also lists an ambient cell (a = 4.9896(2) Å, c = 17.0610(11) Å, Z = 6) which differs from the bundled 24 °C CIF in a; the two determinations are kept separate, and its "Hexagonal" crystal-family label is not substituted for the crystal system trigonal reported by the structure. Melting point, piezoelectricity, phase-transition conditions, bonding, stability field, varieties, uses and oxidation states are not reported by this entry and are recorded as unknown or empty. Birefringence is not reported and no value is derived from the two refractive indices. The ε and ω glyphs and several Hungarian locality names were recovered from the PDF content stream and its legacy font encoding; the ω/ε assignment is independently fixed by the uniaxial-negative sign.',
    accessed: '2026-11-14',
  },
  {
    id: 'hazen1986',
    citation:
      'Hazen, R. M., Au, A. Y. & Finger, L. W. (1986). High-pressure crystal chemistry of beryl (Be3Al2Si6O18) and euclase (BeAlSiO4OH). American Mineralogist 71, 977–984.',
    url: 'https://www.crystallography.net/cod/9001018.cif',
    usedFor:
      'Beryl crystal structure: cell parameters, atomic coordinates, symmetry operations, diffraction density and ambient pressure. The bundled file is the sample at "Pressure = .001 kbar" (100 kPa), deposited in the Crystallography Open Database (COD 9001018), originally from the American Mineralogist Crystal Structure Database (AMCSD 0001040); bundled copy is COD revision 291269 dated 2024-04-18. COD inserted _cell_formula_units_Z 2 in that revision ("cif/9: Inserting Z values for entries in the 9 range"), so Z was not reported by AMCSD. The file carries _diffrn_ambient_pressure 100 but no _diffrn_ambient_temperature, so structure.conditions reads "P = 100 kPa" and no temperature is inferred. It reports only _atom_site_U_iso_or_equiv, which the parser does not read, so sites[].uij stays null and the isotropic ADPs are preserved in rawCif alone. The file carries no _chemical_compound_source and AMCSD was unreachable, so no natural or synthetic sample origin is asserted. No spectroscopy is taken from this source.',
    accessed: '2026-11-14',
  },
  {
    id: 'hom-beryl',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001), version 1.2. Beryl entry.',
    url: 'https://www.handbookofmineralogy.org/pdfs/beryl.pdf',
    usedFor:
      'Independently reported properties of beryl: hardness 7.5–8 (VHN 1190–1450, 1300 average), D(meas.) 2.63–2.97 increasing with alkali content (2.7 average), D(calc.) 2.640, cleavage {0001} imperfect, conchoidal to uneven fracture, brittle tenacity, vitreous to resinous luster, white streak, transparency to translucency, uniaxial (−) optical character, nω = 1.567–1.610, nε = 1.565–1.599 (both increasing with alkali content), weak to distinct pleochroism, colors, crystal habit, occurrence, association and distribution. The handbook also lists cell ranges (a = 9.205–9.274 Å, c = 9.187–9.249 Å, P6/mcc, Z = 2) spanning many compositions, kept separate from the single bundled refinement; its D(calc.) 2.640 is not substituted for the CIF diffraction density 2.646. Melting point, piezoelectricity, phase transition, bonding, stability field, polymorphs, uses and oxidation states are not reported by this entry and are recorded as unknown or empty. Birefringence, dispersion, 2V and an absorption formula are not reported and no value is derived from the two refractive indices. The entry has no varieties section, so varieties is left empty. The ω and ε glyphs and the locality diacritics were recovered from the PDF content stream and its embedded legacy font encoding (cmmi10 post-table names omega and epsilon1); the assignment is independently consistent with the uniaxial-negative sign. The entry is ©2001 Mineral Data Publishing, all rights reserved: factual values are transcribed with attribution and the PDF is not bundled.',
    accessed: '2026-11-14',
  },
  {
    id: 'meagher1979',
    citation:
      'Meagher, E. P. & Lager, G. A. (1979). Polyhedral thermal expansion in the TiO2 polymorphs: refinement of the crystal structure of rutile and brookite at high temperature. The Canadian Mineralogist 17, 77–85.',
    url: 'https://www.crystallography.net/cod/9004141.cif',
    usedFor:
      'Rutile crystal structure: cell parameters, atomic coordinates, symmetry operations, anisotropic displacement parameters, diffraction density. The bundled file is the "Sample at 25 degrees C" determination, deposited in the Crystallography Open Database (COD 9004141), originally from the American Mineralogist Crystal Structure Database (AMCSD 0005164); bundled copy is COD revision 291351 dated 2024-04-25. The file carries no _diffrn_ambient_temperature or _diffrn_ambient_pressure tag, so structure.conditions is null: the 25 °C temperature is taken from the publication title only and the pressure is undocumented. The file has no _atom_site_occupancy column, so the parser defaults every site to occupancy 1; that default is disclosed rather than presented as a reported measurement. It reports _atom_site_aniso_U_ij, which the parser reads, and also _atom_site_U_iso_or_equiv, which it does not. No _chemical_compound_source tag is present, so no natural or synthetic sample origin is asserted. The handbook cell (a = 4.5937 Å, c = 2.9587 Å, labelled "synthetic") and its D(meas.) 4.23(2) and D(calc.) 4.25 are curated separately in RUTILE_PROPERTIES and are not substituted for these diffraction values. No spectroscopy is taken from this source.',
    accessed: '2026-11-12',
  },
  {
    id: 'hom-rutile',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001–2005), version 1. Rutile entry.',
    url: 'https://www.handbookofmineralogy.org/pdfs/rutile.pdf',
    usedFor:
      'Independently reported properties of rutile: hardness 6–6.5 (VHN 894–974, 100 g load), D(meas.) 4.23(2) increasing with Nb–Ta content, D(calc.) 4.25, cleavage {110} good / {100} moderate / {111} in traces, conchoidal to subconchoidal to uneven fracture, brittle tenacity, adamantine to submetallic luster, pale brown to yellowish brown streak (gray to greenish black with high Nb–Ta), opaque with transparency in thin fragments, photosensitivity, uniaxial (+) optical character, nω = 2.605–2.613, nε = 2.899–2.901, distinct pleochroism, strong dispersion, absorption E > O, strong anisotropism, the R1–R2 reflectance table at the listed wavelengths 400–700, colors, crystal habit, twinning, trimorphism with anatase and brookite, rutile-group membership, occurrence, association and distribution. The handbook also lists a cell (a = 4.5937 Å, c = 2.9587 Å, P4₂/mnm, Z = 2) labelled "synthetic" which differs from the bundled 25 °C CIF; the two are kept separate, and its D(calc.) 4.25 is not substituted for the CIF diffraction density 4.250. Its chemical analysis (TiO2 97.46, Fe2O3 2.62, total 100.08) is an Fe-bearing sample from Graves Mountain, Georgia, not ideal TiO2, and is not used as the composition of this record. Melting point, piezoelectricity, phase-transition conditions, bonding, stability field, varieties, uses and oxidation states are not reported by this entry and are recorded as unknown or empty. Birefringence and 2V are not reported and no value is derived from the two refractive indices. The ω and ε glyphs were recovered from the PDF content stream and its embedded cmmi10 encoding (code 33 omega, code 15 epsilon1); the assignment is independently consistent with the uniaxial-positive sign and E > O. The fi ligature (code 12) and the Graubünden dieresis (code 127) were recovered the same way. The entry is ©2001–2005 Mineral Data Publishing, all rights reserved: factual values are transcribed with attribution and the PDF is not bundled.',
    accessed: '2026-11-15',
  },
  {
    id: 'henry2009',
    citation:
      'Henry, P. F., Weller, M. T. & Wilson, C. C. (2009). Neutron powder diffraction in materials with incoherent scattering: an illustration of Rietveld refinement quality from nondeuterated gypsum. Journal of Applied Crystallography 42, 1176–1188.',
    doi: '10.1107/S0021889809043210',
    url: 'https://www.crystallography.net/cod/2300258.cif',
    usedFor:
      'Gypsum crystal structure: cell parameters (a = 6.28689 Å, b = 15.2131 Å, c = 6.52996 Å, β = 127.4304°, reported V = 495.95 Å³), Z = 4, space group C 1 2/c 1 (#15, monoclinic, Hall symbol -C 2yc), the eight listed symmetry operations, all seven crystallographic sites including the two hydrogen sites H6 and H7, occupancy 1.0 throughout, and the anisotropic displacement parameters of every site. The determination is a Rietveld refinement of neutron powder diffraction data on nondeuterated gypsum; the bundled file is COD 2300258, whose data were provided by IUCr Journals, and the bundled copy is COD revision 176809 dated 2016-02-21. The CIF header states the file may be used within the scientific community so long as proper attribution is given to the journal article from which the data were obtained; that attribution licence is carried on structure.provenance.license. The citation, DOI, journal, volume and page range above are transcribed from the _journal_* tags inside the CIF: they have not been independently resolved against the publisher, and no publisher verification is claimed. The provenance classifier returns unknown for this file because it carries no _diffrn_* tag, no _refine_ls_* factor and no _exptl_crystal_density_* tag; the curated builder overrides that to experimental on the documented neutron-diffraction evidence and discloses the override in structure.provenance.detail. _cell_measurement_temperature records 300 K, but the parser reads conditions only from _diffrn_ambient_temperature and _diffrn_ambient_pressure, so structure.conditions is null and the measurement temperature is not carried into the curated record; no pressure is reported at all. _chemical_name_common records Gypsum, but the parser reads the mineral name only from _chemical_name_mineral, so meta.mineralName is null and the curated name comes from the record builder. _chemical_formula_sum is "Ca H4 O6 S", which the app canonicalizer renders as CaH4SO6; that is not the conventional mineral formula and is not presented as one. The record uses CaSO4·2H2O, taken from _chemical_formula_moiety "CaSO4.2H2O". No density is reported by this file: 2.30576 g/cm³ is derived by the app from Z = 4, M = 172.164 g/mol and V = 495.95 Å³ and is labelled calculated, never measured. There is no _atom_site_wyckoff_symbol column and no _chemical_compound_source tag, so Wyckoff letters are null and no natural or synthetic sample origin is asserted. The published bond and angle geometry is reproduced within the stated standard uncertainties, with one exception disclosed in the structure provenance: the near-linear S–Ca–S and Ca–S–Ca angles. The separate gypsum-I-5000039 determination (Cole & Lancucki, I 1 2/c 1, five sites, no located hydrogen positions, reported measured density and V = 494.4 Å³) is retained only as a parser regression fixture; none of its structural values, densities or oxidation numbers are used for this record. No physical, optical, hardness, occurrence or locality property is taken from this source, and no spectroscopy is taken from it either.',
    accessed: '2026-11-12',
  },
  {
    id: 'mcdougall2022',
    citation:
      'McDougall, H., Hibberd, M., Tong, A., Neville, S., Peterson, V. & Didier, C. (2022). Preparation of pyrite concentrate powder from the Thackaringa mine for quantitative phase analysis using X-ray diffraction. Journal of Applied Crystallography 55, 1572–1582.',
    doi: '10.1107/S1600576722009888',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9721321/',
    usedFor:
      'Pyrite crystal structure and its experimental provenance: the Rietveld-refined cell (a = b = c = 5.419730(29) Å, α = β = γ = 90°, V = 159.1963(26) Å³), space group P a -3 (#205, cubic), Z = 4, the Fe1 site at (0, 0, 0) with multiplicity 4 and the S2 site at (u, u, u), u = 0.38533(11), with multiplicity 8, the refined isotropic displacement parameters Uiso(Fe) = 0.0079(3) Å² and Uiso(S) = 0.0097(3) Å², the diffraction density 5.0054 g/cm³, the fixed occupancies 1.000, and the published Fe–S (2.26580(16) Å) and S–S (2.1528(7) Å) distances. The bundled file is an extracted datablock, data_NEW5minmill_phase_0, taken byte-for-byte from the publisher supplementary CIF j-55-01572-sup8.cif (supplement DOI 10.1107/S1600576722009888/vb5042sup8.cif), bytes [6072, 10690), lines 189–330 of the original eight-datablock file; the original is 353,526 bytes with SHA-256 9650df5dfc6bf7ff094de2deadbef4e874076bf2d6bb7608bae3156cf6d23f28 and the extracted derivative is 4,618 bytes with SHA-256 218c4c99d66682ecd162eba949e8c2ec062091bf4393bab3fff85038259415d2. The derivative is not an original standalone publisher file and is identified as such. Experimental conditions and refinement statistics are taken from the _overall and _pwd_0 datablocks of that same original file, which the extraction does not carry: laboratory X-ray powder diffraction on a Malvern Panalytical Empyrean II in Bragg–Brentano geometry, Co Kα radiation with the two-row doublet Kα₁ = 1.78892 Å (weight 1.0) and Kα₂ = 1.79278 Å (weight 0.5) against the single nominal wavelength 1.7891 Å quoted in the paper text, T = 300 K, P = 100 kPa, 1184 reflections, Rietveld refinement in GSAS-II (Toby & Von Dreele 2013), Rwp = 0.09317, Rp = 0.07083, Rexp = 0.04032, goodness of fit = 2.319, and the pyrite phase RF = 0.02912 — a per-phase residual, not the overall Rietveld residual. The starting model for pyrite was ICDD 04-014-3191 (Wu et al. 2004); only the pyrite coordinates and displacement parameters could be refined stably among the five phases. The specimen was a multiphase flotation concentrate from pyrite–quartz–albite gneiss at Pyrite Hill, Thackaringa mine, Broken Hill, New South Wales, Australia, collected in February 2019 and ball-milled for five minutes in a tungsten-carbide jar; the reported concentrate composition is pyrite 80.29(27) wt%, albite 9.12 wt%, quartz 5.80 wt%, pyrrhotite-4M 4.13 wt% and rutile 0.65 wt%. It is not a pure natural pyrite specimen. WD-XRF gives the molar ratio Fe:Co:Ni = 0.987(8):0.012(10):0.002(4); Co-for-Fe substitution is established, Ni-for-Fe and As-for-S substitution are possible but not established, PbS and Y impurities are possible only, and W contamination from the milling jar is noted. The authors consider XRD insensitive to these substitutions, so occupancies were not refined and pure end-member phase compositions were used for quantitative phase analysis. The structural model is therefore an ideal FeS₂ end-member refined from a real, predominantly pyrite concentrate, and no compositional correction is invented. Neutron powder data were attempted but were unusable, so this is an X-ray determination only. The article metadata records the detector as PIXcel1D in reflection–transmission geometry while the paper text describes a point detector; that difference is disclosed rather than reconciled. The article is open access under the Creative Commons Attribution (CC-BY) Licence; the derivative CIF itself carries no header licence, and the CC-BY terms of the parent publication are carried on the structure provenance. No spectroscopy is taken from this source: the paper reports diffraction and chemical analysis only, so raman stays null. The Handbook of Mineralogy cell (a = 5.4179 Å) is a different determination and is never substituted for this refined cell.',
    accessed: '2026-11-15',
  },
  {
    id: 'hom-pyrite',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001–2005), version 1. Pyrite entry.',
    url: 'https://www.handbookofmineralogy.org/pdfs/pyrite.pdf',
    usedFor:
      'Independently reported properties of pyrite: hardness 6–6.5 (VHN 1505–1520, 100 g load), D(meas.) 5.018, D(calc.) 5.013, cleavage {001} indistinct with partings on {011} and {111} indistinct, conchoidal to uneven fracture, brittle tenacity, metallic splendent luster, greenish black to brownish black streak, opacity, pale brass-yellow color tarnishing darker and iridescent (creamy white in polished section), rare anisotropism, the reflectance R series at the sixteen listed wavelengths 400–700 nm, crystal habit and twinning, dimorphism with marcasite, the series with cattierite, pyrite-group membership, occurrence, association and distribution. The entry also states "Paramagnetic; a semiconductor": MineralProperties has no slot for magnetic or electrical behaviour, so that statement is preserved here verbatim and nothing is curated into a misfiled property. The handbook Cell Data text prints the space group as "Pa3" without the overbar; the reported point group 2/m 3̄ fixes the bar, and the overbar rule is drawn in the PDF content stream above the baseline, so the record carries P a -3 (#205) as the CIF reports it. The handbook cell (a = 5.4179 Å) differs from the bundled Rietveld cell (a = 5.419730(29) Å) and the two are kept separate; its D(calc.) 5.013 implies a = 5.41696 Å, inconsistent with its own stated a, and that inconsistency is disclosed rather than resolved. Four densities are kept apart: handbook measured 5.018, handbook calculated 5.013, CIF diffraction 5.0054 and app-derived 5.00531. The four chemical analyses are specimen analyses (Elba, Mill Close, Gladhammar and ideal FeS₂), not the composition of this record, and none is curated as one; the ideal analysis Fe 46.55 / S 53.45 is reproduced by the app from FeS₂ and is labelled calculated. The synthetic powder pattern has no schema slot and is not curated. Refractive indices, birefringence, dispersion, 2V, pleochroism, absorption and optical character are not reported for this opaque mineral and no value is derived. Melting point, piezoelectricity, phase-transition conditions, bonding, stability field, varieties, uses and oxidation states are not reported by this entry and are recorded as unknown or empty; formal Fe²⁺(S₂)²⁻ bookkeeping is contested and is not presented as a measured charge. The entry has no varieties section, so varieties is left empty. The en-dash in the VHN range and the braces in the cleavage and twinning indices were recovered from the PDF content stream and its embedded legacy font encoding (T1_5 code 123, T1_3 codes 102 and 103); the Logroño and Santo Niño diacritics were recovered the same way, while Navajun is printed without an accent and is transcribed as printed with the standard form noted. The entry is ©2001–2005 Mineral Data Publishing, all rights reserved: factual values are transcribed with attribution and the PDF is not bundled.',
    accessed: '2026-11-15',
  },
  {
    id: 'smyth1973',
    citation:
      'Smyth, J. R. & Hazen, R. M. (1973). The crystal structures of forsterite and hortonolite at several temperatures up to 900 °C. American Mineralogist 58, 588–593.',
    url: 'https://www.crystallography.net/cod/9000319.cif',
    usedFor:
      'Forsterite crystal structure and its experimental provenance: the single-crystal X-ray refinement of pure synthetic forsterite at 25 °C (cell a = 4.756 Å, b = 10.207 Å, c = 5.980 Å, α = β = γ = 90°, reported V = 290.296 Å³, Z = 4), space group Pbnm (#62, orthorhombic, Hall symbol -P 2c 2ab), the eight listed symmetry operations, and the six sites Mg1 (0, 0, 0), Mg2 (0.99150, 0.27740, 0.25000), Si (0.42620, 0.09400, 0.25000), O1 (0.76570, 0.09130, 0.25000), O2 (0.22150, 0.44740, 0.25000), O3 (0.27770, 0.16280, 0.03310), expanding to 28 atoms per cell (Mg8Si4O16 = 4 × Mg2SiO4). The bundled file is the forsterite "T = 25 C" datablock data_9000319, deposited in the Crystallography Open Database (COD 9000319), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000328); the bundled copy is COD revision 303136 dated 2025-11-01, 2,490 bytes, SHA-256 550b8c89c617267d39e7cb6a07fe6f55cd2343453c1c45ec77738bf6fd25d9cd. The CIF header states the file may be used within the scientific community so long as proper attribution is given to the journal article from which the data were obtained; that attribution licence is carried on structure.provenance.license. The specimen is a pure synthetic forsterite grown from a melt by the Crystal Products Division, Union Carbide Corporation, and supplied by A. Duba, with 0.16 wt% MnO trace impurity reported in the publication (Table 1); _chemical_compound_source records "Synthetic". This is the forsterite end-member determination, not the natural manganoan hortonolite studied in the same paper, and COD 9000535 is not used as the source. The file has no _atom_site_occupancy column, so the parser defaults every site to occupancy 1.000; that default is disclosed as assumed, not presented as a reported measurement. It reports only _atom_site_U_iso_or_equiv (Mg1 0.00329, Mg2 0.00279, Si 0.00101, O1 0.00342, O2 0.00304, O3 0.00342 Å²), which the parser does not read, so sites[].uij stays null and no anisotropic tensor is invented; these six isotropic values are preserved in rawCif and carried as curated metadata, corresponding to the publication’s isotropic temperature factors B = 0.26(1), 0.22(1), 0.08(1), 0.27(2), 0.24(2), 0.27(2) Å² (Table 4, U = B/8π²). There is no _atom_site_wyckoff_symbol or _atom_site_symmetry_multiplicity column, so Wyckoff letters are null in the parsed sites; the assignments Mg1 4a, Mg2/Si/O1/O2 4c and O3 8d are curated metadata for the Pbnm setting, not read from the bytes. The publication reports a final agreement factor R = 0.048 for the room-temperature forsterite refinement (Table 2, 956 observations with I > 2σ); the CIF carries no _refine_ls_R_factor tag, so R is curated from the publication and never asserted from the file. The publication footnote states cell-parameter esds of about one part per thousand; the CIF carries no parenthetical esds, so none are invented. _diffrn_ambient_temperature 298.15 is parsed into structure.conditions ("T = 298.15 K"); the file carries no _diffrn_ambient_pressure tag, so no pressure is inferred. _exptl_crystal_density_diffrn 3.219 is the reported diffraction density (the app recomputes 3.2191 g/cm³ from Z = 4 and Mg2SiO4); there is no _exptl_crystal_density_meas tag, so no measured density is reported by this file. _chemical_formula_sum "Mg2 O4 Si" canonicalizes to Mg2SiO4. The provenance classifier returns experimental on the diffraction metadata (_diffrn_ambient_temperature, _exptl_crystal_density_diffrn), with no override. The handbook "synthetic" cell (a = 4.7540 Å, b = 10.1971 Å, c = 5.9806 Å) and its D(meas.) 3.275 / D(calc.) 3.271 are curated separately in FORSTERITE_PROPERTIES and are not substituted for these diffraction values. No spectroscopy is taken from this source: the paper reports diffraction and chemical analysis only, so raman stays null.',
    accessed: '2026-11-16',
  },
  {
    id: 'hom-forsterite',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001), version 1.2. Forsterite entry.',
    url: 'https://www.handbookofmineralogy.org/pdfs/forsterite.pdf',
    usedFor:
      'Independently reported properties of forsterite: hardness 7, D(meas.) 3.275, D(calc.) 3.271, cleavage {010} and {100} imperfect, conchoidal fracture, brittle tenacity, vitreous luster, white streak, transparency to translucency, biaxial (+) optical character with orientation X = b, Y = c, Z = a, dispersion r > v, α = 1.635, β = 1.651, γ = 1.670, 2V(meas.) = 82°, colors (green, yellowish, lemon-yellow, white, grayish, blue-gray; colorless in thin section), crystal habit and twinning on {100}, {011}, {012}, olivine-group membership, trimorphism with ringwoodite and wadsleyite, the two solid-solution series with fayalite and tephroite, occurrence, association and distribution. The handbook also lists a cell (a = 4.7540 Å, b = 10.1971 Å, c = 5.9806 Å, Pbnm, Z = 4) labelled "synthetic" which differs from the bundled 25 °C CIF (a = 4.756 Å); the two are kept separate, and its D(calc.) 3.271 is not substituted for the CIF diffraction density 3.219. Four densities are kept apart: handbook measured 3.275, handbook calculated 3.271, CIF diffraction 3.219 and app-derived 3.2191. The handbook D(calc.) 3.271 is inconsistent with ideal Mg2SiO4 and its own cell volume (289.92 Å³ gives 3.223 g/cm³), and that inconsistency is disclosed rather than resolved. Its chemical analysis (SiO2 41.72, FeO 1.11, MgO 57.83, total 100.66) is an Fe-bearing natural sample from Mogok, Myanmar, (Mg2.02Fe0.02)Σ2.04Si0.98O4, not ideal Mg2SiO4, and is not used as the composition of this record. The X-ray powder pattern (Ojamo, Finland; ICDD 7-74) has no schema slot and is not curated. Melting point, piezoelectricity, phase-transition conditions, bonding, stability field, varieties, uses and oxidation states are not reported by this entry and are recorded as unknown or empty. Birefringence and pleochroism are not reported and no value is derived from the refractive indices. The α, β, γ glyphs and the 2V degree sign were recovered from the PDF content stream and its embedded legacy font encoding (the extracted text renders them as replacement glyphs); the assignment is independently fixed by the ascending order 1.635 < 1.651 < 1.670 for a biaxial (+) mineral. The {hkl} braces (rendered f/g), the parallel-to-elongation striation symbol, the Møre ø, the mafic/ultramafic fi ligature and the 1739–1806 en-dash were recovered the same way. The entry is ©2001 Mineral Data Publishing, version 1.2, all rights reserved: factual values are transcribed with attribution and the PDF is not bundled.',
    accessed: '2026-11-16',
  },
  {
    id: 'meagher1975',
    citation:
      'Meagher, E. P. (1975). The crystal structures of pyrope and grossularite at elevated temperatures. American Mineralogist 60, 218–228.',
    url: 'https://www.crystallography.net/cod/9000439.cif',
    usedFor:
      'Grossular crystal structure and its experimental provenance: the single-crystal X-ray refinement at 25 °C of a near-end-member grossularite (cell a = b = c = 11.846 Å, α = β = γ = 90°, reported V = 1662.322 Å³, Z = 8), space group Ia-3d (#230, cubic, Hall symbol -I 4bd 2c 3), the 96 listed symmetry operations, and the four sites Ca (0.12500, 0, 0.25), Al (0, 0, 0), Si (0, 0.25, 0.375), O (0.03800, 0.04470, 0.65120), expanding to 160 atoms per cell (Ca24Al16Si24O96 = 8 × Ca3Al2Si3O12). The bundled file is the grossular "T = 25 deg C" datablock data_9000439, deposited in the Crystallography Open Database (COD 9000439), originally from the American Mineralogist Crystal Structure Database (AMCSD 0000450); the bundled copy is COD revision 291269 dated 2024-04-18, 4,037 bytes, SHA-256 8871e6b800ee64ea1ec4c1c04ea746ac463b6a367283357981a6539f6ecf94c8. The CIF header states the file may be used within the scientific community so long as proper attribution is given to the journal article from which the data were obtained; that attribution licence is carried on structure.provenance.license. The publication Table 1 specimen is a grossularite from Asbestos, Quebec, with the analysed composition Ca2.96 Mg0.04 Al1.95 Ti0.05 Si3 O12 and a calculated density of 3.62 g/cm³ for that composition; the paper states that this near-end-member crystal is the one used by Novak & Gibbs (1971). That analysis is not the record composition, which follows the CIF _chemical_formula_sum "Al2 Ca3 O12 Si3" (ideal Ca3Al2Si3O12), and the file carries no _chemical_compound_source tag, so no sample origin is asserted from the bytes. This is the grossular determination, not the pyrope determination in the same paper; COD 9000236 (idealized formula that hides approximately 2.5 % Fe3+) and COD 9000622 (not primary-verified) are not used. The file has no _atom_site_occupancy column, so the parser defaults every site to occupancy 1.000; that default is disclosed as assumed, not presented as a reported measurement. It has no _atom_site_Wyckoff_symbol or _atom_site_symmetry_multiplicity column, so Wyckoff letters are null in the parsed sites; the assignments Ca 24c, Al 16a, Si 24d and O 96h are curated for the Ia-3d setting, not read from the bytes. The anisotropic loop covers Ca, Si and O only; its 12 values reproduce the publication’s β_ij × 10^−5 multiplied by a²/2π² = 7.1091 × 10^−5 in 12 of 12 components. Al appears only in the site loop with _atom_site_U_iso_or_equiv 0.00507 Å², so its parsed uij stays null and no anisotropic tensor is invented for it; the publication refined the octahedral-site atom isotropically in its final cycles (Table 2: Ca B = 0.37(9), Al 0.39(10), Si 0.40(6), O 0.30(11) Å²). The publication reports a weighted residual wR = 0.024 (Table 2); the CIF carries no _refine_ls_wR_factor or _refine_ls_R_factor tag, so wR is curated from the publication and never asserted from the file. The publication gives a = 11.845(2) Å at 25 °C, which differs from the CIF value 11.846 in the last digit; the difference is disclosed, not reconciled, and the CIF carries no parenthetical esds, so none are invented. _diffrn_ambient_temperature 298.15 is parsed into structure.conditions ("T = 298.15 K"); the file carries no _diffrn_ambient_pressure tag, so no pressure is inferred. _exptl_crystal_density_diffrn 3.600 is the reported diffraction density (the app recomputes 3.5997 g/cm³ from Z = 8 and ideal Ca3Al2Si3O12, M = 450.441 g/mol); there is no _exptl_crystal_density_meas tag, so no measured density is reported by this file. The reported diffraction density 3.600, the paper’s calculated 3.62 for the analysed natural composition, the app-derived 3.5997 and the handbook measured/calculated 3.594/3.594 are five separate quantities and are never substituted for one another. The 96 operations are closed, contain the identity and match the library operation set for Ia-3d. The provenance classifier returns experimental on the diffraction metadata (_diffrn_ambient_temperature, _exptl_crystal_density_diffrn), with no override. The handbook cell (a = 11.851 Å) is curated separately in GROSSULAR_PROPERTIES and is not substituted for these diffraction values. No spectroscopy is taken from this source, so raman stays null.',
    accessed: '2026-11-18',
  },
  {
    id: 'hom-grossular',
    citation:
      'Anthony, J. W., Bideaux, R. A., Bladh, K. W. & Nichols, M. C. (eds.). Handbook of Mineralogy. Mineral Data Publishing (©2001), version 1.2. Grossular entry.',
    url: 'https://handbookofmineralogy.org/pdfs/grossular.pdf',
    usedFor:
      'Independently reported properties of grossular: hardness 6.5–7, D(meas.) 3.594, D(calc.) 3.594, parting on {110} rarely observed with no cleavage listed, uneven to conchoidal fracture, brittle tenacity, vitreous to resinous luster, white streak, transparent to opaque diaphaneity, isotropic optics with weak strain birefringence, n = 1.734, weak golden-yellow fluorescence under long-wave or short-wave ultraviolet light, colors (yellow-green, pale to dark green; golden yellow, pink, red, orange, brownish red, yellowish brown; colorless, white, gray, black; may be sectored; colorless in thin section), crystal habit (dodecahedra or trapezohedra to 15 cm with striated faces; also granular, compact and massive), garnet-group membership, three compositional series (with andradite; with hibschite and katoite; with uvarovite), occurrence in contact and regionally metamorphosed calcareous rocks and rocks affected by calcium metasomatism, in some schists and serpentinites, association and distribution. The handbook also lists a cell (a = 11.851 Å, Ia3d, Z = 8) that differs from the bundled 25 °C CIF (a = 11.846 Å); the two are kept separate, and its D(meas.) / D(calc.) 3.594 are not substituted for the CIF diffraction density 3.600 or the app-derived 3.5997. Its chemical analysis (SiO2 39.30, TiO2 0.00, Al2O3 21.93, Fe2O3 0.80, Cr2O3 0.13, FeO 0.28, MgO trace, CaO 37.10, H2O 0.30, total 99.84) is a natural, slightly Fe-bearing sample from Georgetown, Placer Co., California, (Ca3.00Fe2+0.02)Σ3.02(Al1.92Fe3+0.05)Σ1.97(Si2.97Al0.03)Σ3.00O12, not ideal Ca3Al2Si3O12, and is not used as the composition of this record. The X-ray powder pattern (Georgetown, Placer Co., California; ICDD 26-292) has no schema slot and is not curated. Melting point, piezoelectricity, phase-transition conditions, bonding, stability field, varieties, uses, oxidation states and pleochroism are not reported by this entry and are recorded as unknown or empty; no birefringence value is derived from the stated strain birefringence. The name etymology is from Ribes Grossularium (gooseberry), in reference to a typical greenish colour, and has no schema slot. The {110} braces (rendered f110g), the hardness en dash (rendered {) and the "May fluoresce" wording were recovered from the PDF content stream and its embedded legacy font encoding. The entry is ©2001 Mineral Data Publishing, version 1.2, all rights reserved: factual values are transcribed with attribution and the PDF is not bundled.',
    accessed: '2026-11-18',
  },
  {
    id: 'warr2021',
    citation:
      'Warr, L. N. (2021). IMA–CNMNC approved mineral symbols. Mineralogical Magazine 85, 291–320.',
    doi: '10.1180/mgm.2021.43',
    url: 'https://www.cambridge.org/core/product/identifier/S0026461X21000438/type/journal_article',
    usedFor:
      'Nomenclature authority for the mineral names Halite and Calcite and their approved IMA–CNMNC symbols Hl and Cal. The collection covers the IMA–CNMNC approved species of the May 2021 IMA listing (Pasero 2021). Verified from the article body via the publisher’s own doi.org redirect. Also the authority for Beryl and its approved symbol Brl, read from Table 1 of the publisher’s own PDF. That table lists no emerald, aquamarine, heliodor, morganite or goshenite: they are gem variety names, not approved species, while chrysoberyl and bazzite are separate species. Also the authority for Rutile and its approved symbol Rt, and for the two TiO2 trimorphs Anatase (Ant) and Brookite (Brk), read from the same Table 1. All three carry the table’s asterisk, which its legend defines as mineral names whose abbreviations were adopted from previous publications. Also the authority for Pyrite and its approved symbol Py, for its FeS2 dimorph Marcasite (Mrc) and for the series member Cattierite (Cat), read from the same Table 1 with pdftotext -table. All three carry the asterisk. Cattierite is CoS2 and forms a series with pyrite; it is not an FeS2 polymorph and is not listed as one. The -layout extraction mispairs this symbol column and printed "Pyrite* Pbl"; the -table reading was accepted because it is internally consistent with independently known Kretz symbols in the same table (Pyrope Prp, Pyrophyllite Prl, Pyrargyrite Pyg, Pyrrhotite Pyh, Chalcopyrite Ccp, Cobaltite Cbt, Hematite Hem, Fluorite Flr, Gersdorffite-Pa3 Gdf-Pa3). Also the authority for Forsterite and its approved symbol Fo, for the two Mg2SiO4 trimorphs Ringwoodite (Rwd) and Wadsleyite (Wds), for the two olivine-series members Fayalite (Fa) and Tephroite (Tep), and for the Olivine group symbol Ol, read from the same Table 1 with pdftotext -table. All carry the asterisk. Fayalite is Fe2SiO4 and tephroite is Mn2SiO4: they form solid-solution series with forsterite (the iron and manganese olivine end-members) and are not Mg2SiO4 polymorphs, so they are not listed as ones. Also the authority for Grossular and its approved symbol Grs, read from the same Table 1 with pdftotext -table. The same table lists Andradite (Adr), Uvarovite (Uv), Hibschite (Hbs) and Katoite (Kto), the series members named in the Handbook of Mineralogy grossular entry, and the Garnet group symbol Grt; Grossular and all four series members carry the asterisk. Hydrogrossular (Hgrs) also appears without the asterisk; it is not one of the three series the handbook entry names and is not asserted here as a species. The -layout extraction mispairs this column for the garnets ("Uvarovite* Uyt", "Katoite* Kaw"), so the -table reading was accepted as for the other entries.',
    accessed: '2026-11-18',
  },
  {
    id: 'rruff',
    citation:
      'Lafuente, B., Downs, R. T., Yang, H. & Stone, N. (2015). The power of databases: the RRUFF project. In Highlights in Mineralogical Crystallography (eds. Armbruster, T. & Danisi, R. M.), 1–30. De Gruyter.',
    doi: '10.1515/9783110417104-003',
    url: 'https://rruff.info',
    usedFor: 'Recommended complementary resource for experimental mineral spectra (not used for numeric values in this prototype).',
  },
]

export const referenceById = (id: string): SourceRef | undefined =>
  REFERENCES.find((r) => r.id === id)