import { investigationManifests, investigationReports, subsequentVerificationReports, subsequentVerifications } from '../../data/evidence'
import { Reveal } from '../layout/Reveal'

export function InvestigationPortfolio() {
  return (
    <Reveal className="inv-portfolio">
      <header className="inv-investigation-head">
        <span className="chip mono">P1.35</span>
        <h2>Evidence ledger &amp; reproducibility</h2>
        <p className="dim">
          Eight frozen investigation manifests, their accepted outcomes and portable evidence.
          Verification status is separate from scientific outcome.
        </p>
      </header>

      <section className="card inv-portfolio-card" aria-labelledby="portfolio-register-title">
        <header className="card-head">
          <h3 id="portfolio-register-title">Investigation register</h3>
          <a
            className="btn small"
            href={`${import.meta.env.BASE_URL}evidence/mineralverse-p1.35.zip`}
            download="mineralverse-p1.35.zip"
          >
            Export reproducibility bundle (.zip)
          </a>
        </header>
        <div className="inv-portfolio-list">
          {investigationManifests.map((manifest) => {
            const subsequentVerification = subsequentVerifications.find(
              (record) => record.investigationId === manifest.investigation.id,
            )
            return (
              <article className="inv-portfolio-entry" key={manifest.investigation.id}>
              <header>
                <div>
                  <span className="chip mono">Investigation {manifest.investigation.ordinal}</span>
                  <h4>{manifest.investigation.title}</h4>
                  <p className="dim small">{manifest.investigation.milestoneReference}</p>
                </div>
                <dl className="inv-portfolio-status">
                  <div>
                    <dt>Verification</dt>
                    <dd><span className={`chip mono status-${manifest.verification.status}`}>{manifest.verification.status}</span></dd>
                  </div>
                  <div>
                    <dt>Scientific outcome</dt>
                    <dd className="mono">{manifest.results.scientificOutcome}</dd>
                  </div>
                </dl>
              </header>
              <p>{manifest.results.summary}</p>
              {manifest.investigation.legacy && (
                <p className="inv-warning">
                  Legacy-unverified: the frozen transcription is not an independent verifier.
                </p>
              )}
              {subsequentVerification && (
                <div className="inv-portfolio-subsequent">
                  <p className="dim small">
                    <strong>Historical status:</strong>{' '}
                    <span className={`chip mono status-${subsequentVerification.historicalStatus}`}>
                      {subsequentVerification.historicalStatus}
                    </span>
                  </p>
                  <p className="dim small">
                    <strong>Subsequent verification:</strong>{' '}
                    {subsequentVerification.verificationEvent}{' '}
                    <span className={`chip mono status-${subsequentVerification.status}`}>
                      {subsequentVerification.status}
                    </span>
                  </p>
                  <p>{`${subsequentVerification.verificationEvent} independently reproduced the registered beryl Si–O finding from the frozen CIF bytes.`}</p>
                  <p className="dim small">
                    This subsequent computational verification does not rewrite the frozen manifest and is not experimental replication, statistical significance or causal validation.
                  </p>
                  <details id={`portfolio-subsequent-report-${manifest.investigation.id}`}>
                    <summary>Open {subsequentVerification.verificationEvent} verification report</summary>
                    <pre className="inv-portfolio-report">{subsequentVerificationReports.get(manifest.investigation.id)}</pre>
                  </details>
                </div>
              )}
              <p className="dim small">{manifest.evidenceGaps.length} explicit evidence gaps</p>
              <details id={`portfolio-report-${manifest.investigation.id}`}>
                <summary>Open {manifest.investigation.id} report</summary>
                <pre className="inv-portfolio-report">{investigationReports.get(manifest.investigation.id)}</pre>
              </details>
            </article>
            )
          })}
        </div>
      </section>

      <section className="card inv-portfolio-card" aria-labelledby="portfolio-meaning-title">
        <header className="card-head">
          <h3 id="portfolio-meaning-title">How to read this ledger</h3>
        </header>
        <div className="inv-portfolio-meaning">
          <div>
            <h4>Reproducibility</h4>
            <p>Fixed inputs, hashes, methods and deterministic reports allow the accepted analysis to be rerun and compared.</p>
          </div>
          <div>
            <h4>Scientific evidence</h4>
            <p>Accepted results remain limited to their registered structures, specimens and observation units. PASS verifies implementation agreement, not a causal or universal claim.</p>
          </div>
          <div>
            <h4>Statistical uncertainty</h4>
            <p>Covariance and coordinate-e.s.d. propagation are unavailable. Numerical tolerances are reproducibility or operational thresholds, not scientific uncertainties or significance levels.</p>
          </div>
        </div>
        <p className="dim small">Symmetry copies are not independent observations. Related PFO/RFO specimens are not independent study replications.</p>
      </section>
    </Reveal>
  )
}
