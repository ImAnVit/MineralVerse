import investigation1 from './investigation-1.json'
import investigation2 from './investigation-2.json'
import investigation3 from './investigation-3.json'
import investigation4 from './investigation-4.json'
import investigation5 from './investigation-5.json'
import investigation6 from './investigation-6.json'
import investigation7 from './investigation-7.json'
import investigation8 from './investigation-8.json'
import investigation1P141Verification from './investigation-1-p1.41-verification.json'
import investigation1P141Report from '../../../verification/p1.41/report.md?raw'
import { renderInvestigationReport } from './renderInvestigationReport.mjs'
import type { InvestigationManifest } from './renderInvestigationReport.mjs'

export const investigationManifests = [
  investigation1,
  investigation2,
  investigation3,
  investigation4,
  investigation5,
  investigation6,
  investigation7,
  investigation8,
] as InvestigationManifest[]

export const investigationReports = new Map(
  investigationManifests.map((manifest) => [
    manifest.investigation.id,
    renderInvestigationReport(manifest),
  ]),
)

export const subsequentVerifications = [investigation1P141Verification]

export const subsequentVerificationReports = new Map([
  ['investigation-1', investigation1P141Report],
])
