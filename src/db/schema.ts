export interface Migration {
  version: number
  name: string
  sql: string
}

// P1.5 scientific schema. The migration ledger plus the four entities the
// approved architecture assigns to that milestone (mineral_species, source_file,
// crystal_structure, structure_site). Assertions, references and species
// relations arrive in migration 3. Measurements belong to a later milestone and
// are absent.
//
// Standard-uncertainty columns are deliberately absent: StructureData carries no
// Quantity fields yet, so every su column would be permanently NULL. The original
// CIF text — including all parenthetical uncertainties — is preserved verbatim in
// the content-addressed artifact store, so nothing is lost.
const INITIAL = `
CREATE TABLE mineral_species (
  species_id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  notes TEXT
) STRICT;

CREATE TABLE source_file (
  sha256 TEXT PRIMARY KEY
    CHECK (length(sha256) = 64 AND sha256 NOT GLOB '*[^0-9a-f]*'),
  storage_key TEXT NOT NULL UNIQUE,
  original_filename TEXT,
  media_type TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('cif','csv','xy','json','png','spc','other')),
  byte_size INTEGER NOT NULL CHECK (byte_size > 0),
  source_url TEXT,
  source_database TEXT,
  source_record_id TEXT,
  source_revision_date TEXT,
  retrieved_at TEXT,
  license_text TEXT
) STRICT;

CREATE TABLE crystal_structure (
  structure_id TEXT PRIMARY KEY,
  species_id TEXT REFERENCES mineral_species(species_id),
  source_file_sha256 TEXT NOT NULL REFERENCES source_file(sha256),
  space_group_it_number INTEGER CHECK (space_group_it_number BETWEEN 1 AND 230),
  space_group_hm TEXT NOT NULL,
  crystal_system TEXT NOT NULL CHECK (crystal_system IN
    ('triclinic','monoclinic','orthorhombic','tetragonal','trigonal','hexagonal','cubic')),
  a REAL NOT NULL CHECK (a > 0),
  b REAL NOT NULL CHECK (b > 0),
  c REAL NOT NULL CHECK (c > 0),
  alpha REAL NOT NULL CHECK (alpha > 0 AND alpha < 180),
  beta REAL NOT NULL CHECK (beta > 0 AND beta < 180),
  gamma REAL NOT NULL CHECK (gamma > 0 AND gamma < 180),
  z INTEGER CHECK (z > 0),
  conditions_raw TEXT,
  density_diffraction REAL CHECK (density_diffraction > 0),
  density_measured REAL CHECK (density_measured > 0),
  symmetry_operations TEXT NOT NULL CHECK (json_valid(symmetry_operations)),
  provenance_kind TEXT NOT NULL CHECK (provenance_kind IN
    ('experimental','literature','calculated','illustrative','encyclopedic','unknown')),
  provenance_source TEXT NOT NULL,
  provenance_detail TEXT,
  provenance_reference_id TEXT,
  provenance_sha256 TEXT,
  imported_at TEXT,
  derivation_version TEXT NOT NULL
) STRICT;

CREATE TABLE structure_site (
  structure_id TEXT NOT NULL REFERENCES crystal_structure(structure_id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
  label TEXT NOT NULL,
  element TEXT NOT NULL,
  fract_x REAL NOT NULL,
  fract_y REAL NOT NULL,
  fract_z REAL NOT NULL,
  occupancy REAL NOT NULL CHECK (occupancy > 0 AND occupancy <= 1),
  wyckoff_symbol TEXT,
  u11 REAL,
  u22 REAL,
  u33 REAL,
  u12 REAL,
  u13 REAL,
  u23 REAL,
  PRIMARY KEY (structure_id, ordinal)
) STRICT;

CREATE INDEX crystal_structure_species ON crystal_structure(species_id);
CREATE INDEX crystal_structure_source ON crystal_structure(source_file_sha256);
CREATE INDEX structure_site_element ON structure_site(element);
`

// P1.6 validation records. Runs are append-only: a new validation inserts a new
// row and never updates an earlier one, so the history of a structure is intact.
//
// Deviations from architecture B.3 #12/#13, all in the direction of "minimum":
// - structure_id is NOT NULL. Every run P1.6 can produce validates one stored
//   crystal structure; a nullable subject would allow unlinkable records.
// - source_file_id is omitted: it is reachable through
//   crystal_structure.source_file_sha256, and a second copy could disagree.
// - measurement_id is omitted: the measurement table arrives in P1.7+.
// - superseded_by is omitted: it implies mutating an old run, which contradicts
//   append-only history. "Latest" is a query over ran_at, not a stored pointer.
// - subject_ref / observed / expected / threshold are omitted: ValidationReport
//   carries prose only, so filling them would mean parsing numbers back out of
//   messages — inventing structured data the validator never produced.
const VALIDATION = `
CREATE TABLE validation_run (
  run_id TEXT PRIMARY KEY,
  structure_id TEXT NOT NULL
    REFERENCES crystal_structure(structure_id) ON DELETE CASCADE,
  validator_id TEXT NOT NULL,
  validator_version TEXT NOT NULL,
  app_version TEXT NOT NULL,
  space_group_lib_version TEXT NOT NULL,
  element_table_version TEXT NOT NULL,
  ran_at TEXT NOT NULL,
  input_sha256 TEXT NOT NULL
    CHECK (length(input_sha256) = 64 AND input_sha256 NOT GLOB '*[^0-9a-f]*'),
  tolerances_json TEXT NOT NULL CHECK (json_valid(tolerances_json)),
  status TEXT NOT NULL CHECK (status IN ('pass','fail','error','skipped')),
  error_count INTEGER NOT NULL CHECK (error_count >= 0),
  warning_count INTEGER NOT NULL CHECK (warning_count >= 0),
  info_count INTEGER NOT NULL CHECK (info_count >= 0)
) STRICT;

CREATE TABLE validation_message (
  message_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES validation_run(run_id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL CHECK (ordinal >= 0),
  severity TEXT NOT NULL CHECK (severity IN ('error','warning','info')),
  code TEXT NOT NULL,
  message TEXT NOT NULL,
  UNIQUE (run_id, severity, ordinal)
) STRICT;

CREATE INDEX validation_run_structure ON validation_run(structure_id, ran_at);
CREATE INDEX validation_message_run ON validation_message(run_id);
CREATE INDEX validation_message_code ON validation_message(code);
`

// P1.7 species/structure separation. mineral_species and the nullable
// crystal_structure.species_id already exist from migration 1; this adds the
// relationship, assertion and reference graph around them.
//
// Deviations from architecture B.3, all in the direction of "do not invent data":
// - reference omits authors/journal/year/volume/issue/pages/publisher. SourceRef
//   carries only a rendered citation string; decomposing it into structured
//   bibliographic fields would mean parsing prose and inventing values.
// - reference.reference_type is nullable and left NULL when seeded. SourceRef
//   does not record a type, and assigning journal_article/book/database would be
//   a classification the project data does not support.
// - specimen is schema-only. B.3 #5 states no specimen rows are created in P1;
//   the table exists so the assertion FK graph is complete and tested.
// - species_relation is created but no rows are seeded. D6 is unresolved and
//   QUARTZ_GEOLOGY.polymorphs carries no relationship-kind discriminator, so any
//   seeded relation would invent taxonomy.
// - is_preferred implements D15's explicit display preference. It is never a
//   scientific or taxonomic ranking.
const SPECIES = `
ALTER TABLE crystal_structure ADD COLUMN is_preferred INTEGER NOT NULL DEFAULT 0
  CHECK (is_preferred IN (0, 1));

CREATE TABLE species_relation (
  relation_id TEXT PRIMARY KEY,
  from_species_id TEXT NOT NULL REFERENCES mineral_species(species_id) ON DELETE CASCADE,
  to_species_id TEXT NOT NULL REFERENCES mineral_species(species_id) ON DELETE CASCADE,
  relation_kind TEXT NOT NULL CHECK (relation_kind IN
    ('polymorph_of','endmember_of','solid_solution_with','series_with','variety_of')),
  is_symmetric INTEGER NOT NULL CHECK (is_symmetric IN (0, 1)),
  note TEXT,
  CHECK (from_species_id <> to_species_id),
  CHECK (
    (relation_kind IN ('solid_solution_with','series_with') AND is_symmetric = 1) OR
    (relation_kind NOT IN ('solid_solution_with','series_with') AND is_symmetric = 0)
  ),
  UNIQUE (from_species_id, to_species_id, relation_kind)
) STRICT;

CREATE TABLE specimen (
  specimen_id TEXT PRIMARY KEY,
  species_id TEXT REFERENCES mineral_species(species_id),
  repository TEXT,
  repository_catalog_id TEXT,
  collector TEXT,
  collected_at TEXT,
  sample_label TEXT,
  locality_name TEXT,
  country TEXT,
  region TEXT,
  latitude REAL CHECK (latitude BETWEEN -90 AND 90),
  longitude REAL CHECK (longitude BETWEEN -180 AND 180),
  coordinate_precision_m REAL CHECK (coordinate_precision_m >= 0),
  coordinate_source TEXT CHECK (coordinate_source IN ('gps','map','gazetteer','published','unknown')),
  geological_context TEXT,
  description TEXT,
  provenance_kind TEXT NOT NULL CHECK (provenance_kind IN
    ('experimental','literature','calculated','illustrative','encyclopedic','unknown')),
  CHECK (latitude IS NULL OR longitude IS NULL OR coordinate_precision_m IS NOT NULL)
) STRICT;

CREATE TABLE reference (
  reference_id TEXT PRIMARY KEY,
  reference_type TEXT CHECK (reference_type IN
    ('journal_article','book','book_chapter','database','dataset','website','software')),
  doi TEXT UNIQUE,
  citation_text TEXT NOT NULL,
  url TEXT,
  used_for TEXT NOT NULL,
  license TEXT,
  license_spdx TEXT,
  accessed_at TEXT
) STRICT;

CREATE TABLE assertion (
  assertion_id TEXT PRIMARY KEY,
  species_id TEXT REFERENCES mineral_species(species_id) ON DELETE CASCADE,
  structure_id TEXT REFERENCES crystal_structure(structure_id) ON DELETE CASCADE,
  specimen_id TEXT REFERENCES specimen(specimen_id) ON DELETE CASCADE,
  predicate TEXT NOT NULL,
  value_num REAL,
  value_num_su REAL,
  value_text TEXT,
  value_json TEXT CHECK (value_json IS NULL OR json_valid(value_json)),
  unit TEXT,
  value_kind TEXT NOT NULL CHECK (value_kind IN
    ('ratio','interval','ordinal','categorical','text','composition')),
  value_status TEXT NOT NULL CHECK (value_status IN ('present','missing','unknown','not_applicable')),
  provenance_kind TEXT NOT NULL CHECK (provenance_kind IN
    ('experimental','literature','calculated','illustrative','encyclopedic','unknown')),
  method TEXT,
  conditions_json TEXT CHECK (conditions_json IS NULL OR json_valid(conditions_json)),
  is_preferred INTEGER NOT NULL DEFAULT 0 CHECK (is_preferred IN (0, 1)),
  superseded_by TEXT REFERENCES assertion(assertion_id),
  note TEXT,
  created_at TEXT NOT NULL,
  CHECK (species_id IS NOT NULL OR structure_id IS NOT NULL OR specimen_id IS NOT NULL),
  CHECK (
    value_status <> 'present' OR
    value_num IS NOT NULL OR value_text IS NOT NULL OR value_json IS NOT NULL
  )
) STRICT;

CREATE TABLE assertion_evidence (
  assertion_id TEXT NOT NULL REFERENCES assertion(assertion_id) ON DELETE CASCADE,
  reference_id TEXT NOT NULL REFERENCES reference(reference_id) ON DELETE CASCADE,
  evidence_role TEXT NOT NULL CHECK (evidence_role IN
    ('primary','supporting','contradicting','compiled_from')),
  locator TEXT,
  quote TEXT,
  PRIMARY KEY (assertion_id, reference_id, evidence_role)
) STRICT;

CREATE INDEX species_relation_from ON species_relation(from_species_id);
CREATE INDEX species_relation_to ON species_relation(to_species_id);
CREATE INDEX assertion_species ON assertion(species_id, predicate);
CREATE INDEX assertion_structure ON assertion(structure_id, predicate);
CREATE INDEX assertion_specimen ON assertion(specimen_id, predicate);
CREATE INDEX assertion_evidence_reference ON assertion_evidence(reference_id);
`

export const MIGRATIONS: Migration[] = [
  { version: 1, name: '0001_initial', sql: INITIAL },
  { version: 2, name: '0002_validation', sql: VALIDATION },
  { version: 3, name: '0003_species_assertions', sql: SPECIES },
]