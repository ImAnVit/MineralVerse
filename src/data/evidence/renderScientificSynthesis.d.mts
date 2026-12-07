export interface ScientificSynthesisEvidence {
  path: string
  pointer: string
  role: string
}

export interface ScientificSynthesisInvestigation {
  id: string
  ordinal: number
  title: string
  milestone: string | null
  researchQuestion: string
  principalResult: string
  verificationStatus: string
  scientificOutcome: string
  findingClass: string
  scientificLimitations: string[]
  evidence: ScientificSynthesisEvidence[]
}

export interface ScientificSynthesisFollowUp {
  id: string
  title: string
  verificationStatus: string
  scientificOutcome: string
  decision?: string
  failureClass?: string
  principalResult: string
  replicationCompleted: boolean
  notes?: string[]
  evidence: ScientificSynthesisEvidence[]
}

export interface ScientificSynthesisRelated {
  id: string
  title: string
  status: string
  summary: string
  evidence: ScientificSynthesisEvidence[]
}

export interface ScientificSynthesisOpportunity {
  rank: number
  title: string
  evidenceReadiness: string
  expectedValue: string
  rationale: string
  prerequisites: string[]
}

export interface ScientificSynthesis {
  format: string
  synthesisVersion: number
  milestone: string
  date: string
  scope: string
  investigationCount: number
  executiveSummary: string
  classificationDefinitions: Record<string, string>
  investigations: ScientificSynthesisInvestigation[]
  acceptedFollowUps: ScientificSynthesisFollowUp[]
  relatedReviewUnresolved: ScientificSynthesisRelated[]
  crossInvestigationFindings: Array<{
    findingClass: string
    statement: string
    investigationIds: string[]
  }>
  recurringLimitations: string[]
  nextResearchOpportunities: ScientificSynthesisOpportunity[]
  interpretationBoundary: string
}

export function renderScientificSynthesis(synthesis: ScientificSynthesis): string
