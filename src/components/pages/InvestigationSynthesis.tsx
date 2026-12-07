import synthesisData from '../../data/evidence/scientific-synthesis.json'
import type { ScientificSynthesis } from '../../data/evidence/renderScientificSynthesis.mjs'
import { Reveal } from '../layout/Reveal'

const synthesis = synthesisData as ScientificSynthesis

export function InvestigationSynthesis() {
  return (
    <Reveal className="inv-portfolio">
      <header className="inv-investigation-head">
        <span className="chip mono">P1.40</span>
        <h2>Scientific investigation synthesis</h2>
        <p className="dim">
          Eight registered investigations, accepted P1.37–P1.38 verification and the P1.39 source-qualification NO-GO.
          Verification status is not scientific validation.
        </p>
      </header>

      <section className="card inv-portfolio-card" aria-labelledby="synthesis-register-title">
        <header className="card-head"><h3 id="synthesis-register-title">Synthesis register</h3></header>
        <div className="inv-portfolio-list">
          {synthesis.investigations.map((investigation) => (
            <article className="inv-portfolio-entry" key={investigation.id}>
              <header>
                <div>
                  <span className="chip mono">{investigation.id}</span>
                  <h4>{investigation.title}</h4>
                  <p className="dim small">{investigation.milestone ?? 'Legacy; no P1.x milestone'}</p>
                </div>
                <dl className="inv-portfolio-status">
                  <div><dt>Verification</dt><dd><span className={`chip mono status-${investigation.verificationStatus}`}>{investigation.verificationStatus}</span></dd></div>
                  <div><dt>Scientific outcome</dt><dd className="mono">{investigation.scientificOutcome}</dd></div>
                  <div><dt>Finding class</dt><dd className="mono">{investigation.findingClass}</dd></div>
                </dl>
              </header>
              <p><strong>Question.</strong> {investigation.researchQuestion}</p>
              <p><strong>Result.</strong> {investigation.principalResult}</p>
              <details>
                <summary>Scientific limitations and accepted evidence</summary>
                <ul className="inv-method">
                  {investigation.scientificLimitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
                </ul>
                <ul className="inv-method">
                  {investigation.evidence.map((evidence) => (
                    <li key={`${evidence.path}#${evidence.pointer}`} className="mono">{evidence.path}{evidence.pointer ? `#${evidence.pointer}` : ''} — {evidence.role}</li>
                  ))}
                </ul>
              </details>
            </article>
          ))}
        </div>
      </section>

      <section className="card inv-portfolio-card" aria-labelledby="synthesis-followups-title">
        <header className="card-head"><h3 id="synthesis-followups-title">Accepted follow-up results</h3></header>
        <div className="inv-portfolio-list">
          {synthesis.acceptedFollowUps.map((followUp) => (
            <article className="inv-portfolio-entry" key={followUp.id}>
              <header>
                <div>
                  <span className="chip mono">{followUp.id}</span>
                  <h4>{followUp.title}</h4>
                </div>
                <dl className="inv-portfolio-status">
                  <div><dt>Verification</dt><dd className="mono">{followUp.verificationStatus}</dd></div>
                  <div><dt>Scientific outcome</dt><dd className="mono">{followUp.scientificOutcome}</dd></div>
                  {followUp.decision && <div><dt>Decision</dt><dd className="mono">{followUp.decision}</dd></div>}
                </dl>
              </header>
              <p>{followUp.principalResult}</p>
              {followUp.failureClass && <p className="inv-warning">Failure class: <span className="mono">{followUp.failureClass}</span></p>}
              {followUp.notes?.map((note) => <p className="dim small" key={note}>{note}</p>)}
            </article>
          ))}
        </div>
      </section>

      <section className="card inv-portfolio-card" aria-labelledby="synthesis-limitations-title">
        <header className="card-head"><h3 id="synthesis-limitations-title">Recurring limitations and research opportunities</h3></header>
        <div className="inv-portfolio-meaning">
          <div>
            <h4>Recurring limitations</h4>
            <ul className="inv-method">
              {synthesis.recurringLimitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
            </ul>
          </div>
          <div>
            <h4>Ranked next opportunities</h4>
            <ol className="inv-method">
              {synthesis.nextResearchOpportunities.map((opportunity) => (
                <li key={opportunity.rank}>
                  <strong>{opportunity.title}</strong>
                  <br />Evidence readiness: {opportunity.evidenceReadiness}; expected value: {opportunity.expectedValue}.
                  <br />{opportunity.rationale}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </Reveal>
  )
}
