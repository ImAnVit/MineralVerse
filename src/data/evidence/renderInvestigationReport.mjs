function cell(value) {
  return String(value).replaceAll('|', '\\|').replaceAll('\n', '<br>')
}

function location(pointer) {
  return `${pointer.path}#${pointer.pointer}`
}

function bullets(items) {
  return items.length ? items.map((item) => `- ${item}`).join('\n') : '- None stated.'
}

export function renderInvestigationReport(manifest) {
  const { investigation, question, sample, results, verification } = manifest
  const sources = manifest.sources.map((source) =>
    `| ${cell(source.id)} | ${cell(source.mineral)} | ${cell(source.formula)} | ${cell(source.identifiers.join('; '))} | ${cell(source.bundlePath)} | \`${source.sha256}\` | ${source.byteLength} | ${cell(source.role)} |`,
  ).join('\n')
  const sites = sample.sites.map((site) =>
    `| ${cell(site.sourceId)} | ${cell(site.label)} | ${site.siteIndex} | ${site.multiplicity} | ${site.coordination} |`,
  ).join('\n')
  const specimens = manifest.specimens.map((item) =>
    `| ${cell(item.sourceId)} | ${cell(item.relationship)} | ${cell(item.independence)} | ${cell(item.detail)} |`,
  ).join('\n')
  const conditions = manifest.conditions.map((item) =>
    `| ${cell(item.sourceId)} | ${cell(item.field)} | ${cell(item.value ?? 'null')} | ${cell(item.status)} | ${cell(item.detail)} |`,
  ).join('\n')
  const methods = manifest.methods.map((method) => {
    const refs = method.implementationRefs.map((ref) => `- \`${ref.path}\` — ${ref.role}`).join('\n')
    const tolerances = method.tolerances.length
      ? method.tolerances.map((item) => `- ${item.quantity}: ${item.value} ${item.unit} (${item.purpose}; not scientific uncertainty)`).join('\n')
      : '- None registered.'
    return [
      `### ${method.name} (\`${method.id}\`)`,
      '',
      `**Version:** ${method.version}`,
      '',
      method.definition,
      '',
      '**Implementation references**',
      refs,
      '',
      '**Structural gates**',
      bullets(method.gates),
      '',
      '**Reproducibility/operational thresholds**',
      tolerances,
    ].join('\n')
  }).join('\n\n')
  const observations = results.observations.map((item) =>
    `| ${cell(item.id)} | ${cell(item.group)} | ${cell(item.subject)} | ${cell(item.quantity)} | ${cell(item.value)} | ${cell(item.unit)} | \`${cell(location(item.evidence))}\` |`,
  ).join('\n')
  const artifacts = verification.artifacts.length
    ? verification.artifacts.map((item) => `- \`${item.path}\` — ${item.kind}; ${item.role}; SHA-256 \`${item.sha256}\``).join('\n')
    : '- No verifier artifact registered.'
  const gaps = manifest.evidenceGaps.length
    ? manifest.evidenceGaps.map((item) => `- **${item.id} (${item.status}):** ${item.detail} **Impact:** ${item.impact}`).join('\n')
    : '- None registered.'

  return [
    `# ${investigation.title}`,
    '',
    `- **Investigation:** \`${investigation.id}\` (ordinal ${investigation.ordinal})`,
    `- **Milestone:** ${investigation.milestone ?? 'Legacy; no P1.x milestone'}`,
    `- **Milestone reference:** ${investigation.milestoneReference}`,
    `- **Manifest:** version ${manifest.manifestVersion}; schema ${manifest.schemaVersion}`,
    '',
    '## Registered question and scope',
    '',
    question.text,
    '',
    `**Scope:** ${question.scope}`,
    '',
    `**Hypothesis:** ${question.hypothesis ?? 'None registered.'} (${question.hypothesisStatus})`,
    '',
    `**Decision rule:** ${question.decisionRule ?? 'No inferential decision rule registered.'}`,
    '',
    '**Question evidence**',
    ...question.evidence.map((item) => `- \`${location(item)}\``),
    '',
    '## Frozen sources',
    '',
    '| ID | Mineral | Formula | Identifiers | Bundle path | SHA-256 | Bytes | Role |',
    '| --- | --- | --- | --- | --- | --- | ---: | --- |',
    sources,
    '',
    '## Sample and observation unit',
    '',
    `**Minerals:** ${sample.mineralIds.join(', ')}`,
    '',
    `**Structures:** ${sample.structureIds.join(', ')}`,
    '',
    `**Observation unit:** ${sample.observationUnit.definition}`,
    '',
    `**Registered observation-unit count:** ${sample.observationUnit.count}`,
    '',
    `**Independence:** ${sample.observationUnit.specimenIndependence} Symmetry copies are not independent observations.`,
    '',
    '| Source | Site label | Site index | Multiplicity | Coordination |',
    '| --- | --- | ---: | ---: | ---: |',
    sites,
    '',
    '## Specimen relationships',
    '',
    '| Source | Relationship | Independence | Detail |',
    '| --- | --- | --- | --- |',
    specimens,
    '',
    '## Experimental conditions and metadata gaps',
    '',
    '| Source | Field | Value | Status | Detail |',
    '| --- | --- | --- | --- | --- |',
    conditions.length ? conditions : '| — | — | — | — | No conditions registered. |',
    '',
    '## Methods, versions, gates and tolerances',
    '',
    methods,
    '',
    '## Accepted results',
    '',
    `**Scientific outcome:** \`${results.scientificOutcome}\``,
    '',
    results.summary,
    '',
    `**Outcome evidence:** \`${location(results.outcomeEvidence)}\``,
    '',
    '| Observation | Group | Subject | Quantity | Value | Unit | Evidence |',
    '| --- | --- | --- | --- | ---: | --- | --- |',
    observations,
    '',
    '## Verification status',
    '',
    `**Status:** \`${verification.status}\``,
    '',
    `**Independent implementation:** ${verification.independentImplementation ? 'yes' : 'no'}`,
    '',
    '**Registered artifacts**',
    artifacts,
    '',
    '**Verifier notes**',
    bullets(verification.notes),
    '',
    '**Verification gaps**',
    bullets(verification.gaps),
    '',
    '## Conclusion and interpretation boundaries',
    '',
    results.scientificOutcome === 'not-established' ? 'No scientific conclusion is established.' : manifest.conclusion.text,
    '',
    '**Interpretation boundaries**',
    bullets(manifest.conclusion.boundaries),
    '',
    '## Limitations, uncertainty and independence',
    '',
    bullets(manifest.limitations.items),
    '',
    `- Coordinate e.s.d.: ${manifest.limitations.uncertainty.coordinateEsds ?? 'unavailable'}`
      + `\n- Covariance: ${manifest.limitations.uncertainty.covariance ?? 'unavailable'}`
      + `\n- Uncertainty propagation: ${manifest.limitations.uncertainty.propagation}`
      + '\n- Reproducibility/operational thresholds are not scientific uncertainties.'
      + `\n- Independence: ${manifest.limitations.independence}`,
    '',
    '## Visible evidence gaps',
    '',
    gaps,
    '',
    '## Determinism and archive policy',
    '',
    '- No current-time timestamp is generated.',
    '- Archive entries use the fixed ZIP epoch date 1980-01-01.',
    '- Results are frozen transcriptions of accepted evidence; this ledger does not recalculate them.',
    '',
  ].join('\n')
}
