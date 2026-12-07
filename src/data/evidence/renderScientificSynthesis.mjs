function cell(value) {
  return String(value).replaceAll('|', '\\|').replaceAll('\n', '<br>')
}

function bullets(items) {
  return items.length ? items.map((item) => `- ${item}`).join('\n') : '- None stated.'
}

function evidenceLocation(evidence) {
  return evidence.pointer ? `${evidence.path}#${evidence.pointer}` : evidence.path
}

export function renderScientificSynthesis(synthesis) {
  const investigations = synthesis.investigations.map((item) => [
    `### ${item.id} — ${item.title}`,
    '',
    `- **Milestone:** ${item.milestone ?? 'Legacy; no P1.x milestone'}`,
    `- **Research question:** ${item.researchQuestion}`,
    `- **Principal result:** ${item.principalResult}`,
    `- **Verification status:** \`${item.verificationStatus}\``,
    `- **Scientific outcome:** \`${item.scientificOutcome}\``,
    `- **Finding class:** \`${item.findingClass}\``,
    '- **Scientific limitations:**',
    ...item.scientificLimitations.map((limitation) => `  - ${limitation}`),
    '- **Accepted evidence:**',
    ...item.evidence.map((evidence) => `  - \`${evidenceLocation(evidence)}\` — ${evidence.role}`),
    '',
  ].join('\n')).join('\n')

  const followUps = synthesis.acceptedFollowUps.map((item) => [
    `### ${item.id} — ${item.title}`,
    '',
    `- **Verification status:** \`${item.verificationStatus}\``,
    `- **Scientific outcome:** \`${item.scientificOutcome}\``,
    ...(item.failureClass ? [`- **Failure class:** \`${item.failureClass}\``] : []),
    `- **Result:** ${item.principalResult}`,
    `- **Replication completed:** ${item.replicationCompleted ? 'yes' : 'no'}`,
    ...(item.notes ? ['- **Notes:**', ...item.notes.map((note) => `  - ${note}`)] : []),
    '- **Accepted evidence:**',
    ...item.evidence.map((evidence) => `  - \`${evidenceLocation(evidence)}\` — ${evidence.role}`),
    '',
  ].join('\n')).join('\n')

  const findings = synthesis.crossInvestigationFindings.map((item) => [
    `### ${item.findingClass}`,
    '',
    item.statement,
    '',
    `**Evidence IDs:** ${item.investigationIds.join(', ')}`,
    '',
  ].join('\n')).join('\n')

  const related = synthesis.relatedReviewUnresolved.map((item) => [
    `### ${item.id} — ${item.title}`,
    '',
    `- **Status:** \`${item.status}\``,
    `- **Registered investigation:** no`,
    `- **Result:** ${item.summary}`,
    '- **Evidence:**',
    ...item.evidence.map((evidence) => `  - \`${evidenceLocation(evidence)}\` — ${evidence.role}`),
    '',
  ].join('\n')).join('\n')

  const opportunities = synthesis.nextResearchOpportunities.map((item) => [
    `### ${item.rank}. ${item.title}`,
    '',
    `- **Evidence readiness:** ${item.evidenceReadiness}`,
    `- **Expected value:** ${item.expectedValue}`,
    `- **Rationale:** ${item.rationale}`,
    `- **Prerequisites:** ${item.prerequisites.join(' ')}`,
    '',
  ].join('\n')).join('\n')

  const register = [
    '| ID | Investigation | Verification | Scientific outcome | Finding class |',
    '| --- | --- | --- | --- | --- |',
    ...synthesis.investigations.map((item) =>
      `| ${cell(item.id)} | ${cell(item.title)} | \`${cell(item.verificationStatus)}\` | \`${cell(item.scientificOutcome)}\` | \`${cell(item.findingClass)}\` |`,
    ),
  ].join('\n')

  return [
    '# MineralVerse P1.40 — Scientific Investigation Synthesis',
    '',
    `**Date:** ${synthesis.date}`,
    '',
    `**Scope:** ${synthesis.scope}`,
    '',
    '## Executive synthesis',
    '',
    synthesis.executiveSummary,
    '',
    '## Evidence boundary',
    '',
    'Verification status is not scientific validation. A PASS establishes that the registered computational procedure reproduced its accepted checks; it does not establish causality, statistical significance, experimental robustness or a universal mineralogical relationship.',
    '',
    'This synthesis introduces no new calculations, metrics, minerals or investigations. It does not reopen closed investigations or repeat failed source searches. Existing CIFs, results, manifests and registered investigations remain unchanged.',
    '',
    '## Classification key',
    '',
    ...Object.entries(synthesis.classificationDefinitions).flatMap(([key, definition]) => [`- **${key}:** ${definition}`]),
    '',
    '## Investigation register',
    '',
    register,
    '',
    '## Investigation-by-investigation synthesis',
    '',
    investigations.trimEnd(),
    '',
    '## Accepted follow-up results',
    '',
    followUps.trimEnd(),
    '',
    '## Cross-investigation findings',
    '',
    findings.trimEnd(),
    '',
    '## Related review and unresolved evidence',
    '',
    'These records are preserved for context. They are not additional registered investigations and are not counted among the eight-investigation portfolio.',
    '',
    related.trimEnd(),
    '',
    '## Recurring scientific limitations',
    '',
    bullets(synthesis.recurringLimitations),
    '',
    '## Ranked next research opportunities',
    '',
    opportunities.trimEnd(),
    '',
    '## Interpretation boundary',
    '',
    synthesis.interpretationBoundary,
    '',
  ].join('\n')
}
