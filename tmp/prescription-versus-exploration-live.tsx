function PrescriptionVersusExploration() {
  const [mode, setMode] = React.useState("prescription");
  const [stage, setStage] = React.useState("request");
  const [acknowledged, setAcknowledged] = React.useState(false);
  const [openDetail, setOpenDetail] = React.useState("");
  const id = React.useId();
  const exploration = mode === "exploration";
  const paused = stage === "evaluated" && !exploration;
  const needsAcknowledgement = stage === "evaluated" && exploration;
  const hasPrototype = stage === "prototype" || stage === "proposal";
  const proposed = stage === "proposal";

  function reset() {
    setStage("request");
    setAcknowledged(false);
    setOpenDetail("");
  }

  function changeMode(next) {
    if (next === mode) return;
    setMode(next);
    reset();
  }

  const outcome = (
    stage === "request" ? ["Ready to evaluate", "Check for an approved date-range filter."]
    : paused ? ["Authorisation required", "The library has a date picker and a filter, but neither covers the full request. Pause for a human decision."]
    : needsAcknowledgement ? ["Explore a draft", "Start with the existing date picker and filter guidance. Acknowledge the draft status before building."]
    : proposed ? ["Proposal awaiting human review", "The gatekeeper can approve, defer or reject the proposed addition."]
    : ["Draft ready to propose", "Capture the design, its reasoning and open requirements in a proposal."]
  );

  const details = [
    { key: "library", title: "Approved library", body: <p>The date picker covers date selection. The filter supports narrowing results. Their existing component contracts and accessibility requirements guide the request.</p> },
    { key: "review", title: "What the reviewer checks", body: <p>The reviewer checks the purpose, structure, behaviour, visual intent and unresolved accessibility requirements against the existing guidance and proposals.</p> },
  ];

  return (
    <section className="pve" aria-label="Prescription versus exploration">
      <div className="pve-card">
        <h3>Compare two governance models</h3>
        <p>Create a date-range filter with presets and custom dates.</p>
        <div className="pve-actions" role="group" aria-label="Governance model">
          <button type="button" aria-pressed={!exploration} onClick={() => changeMode("prescription")}>Prescription</button>
          <button type="button" aria-pressed={exploration} onClick={() => changeMode("exploration")}>Exploration</button>
        </div>

        {hasPrototype && <div className="pve-preview">
          <small>Draft · Non-canonical</small>
          <strong>Date-range filter</strong>
          <div className="pve-sample"><span>Last 7 days</span><span>Last 30 days</span><span>Custom dates</span></div>
        </div>}

        {needsAcknowledgement && <label className="pve-ack">
          <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
          This draft is outside the approved component library.
        </label>}

        <div className="pve-actions">
          {stage === "request" && <button className="pve-primary" type="button" onClick={() => setStage("evaluated")}>Evaluate request</button>}
          {paused && <button type="button" onClick={() => changeMode("exploration")}>Compare exploration</button>}
          {needsAcknowledgement && <button className="pve-primary" type="button" disabled={!acknowledged}
            onClick={() => setStage("prototype")}>Create exploration</button>}
          {stage === "prototype" && <button className="pve-primary" type="button" onClick={() => setStage("proposal")}>Create proposal</button>}
          {stage !== "request" && <button type="button" onClick={reset}>Reset</button>}
        </div>
      </div>

      <div className="pve-side">
        <div className="pve-outcome" data-review={paused || proposed} role="status">
          <h4>{outcome[0]}</h4>
          <p>{outcome[1]}</p>
        </div>
        {details.map((detail) => {
          const expanded = openDetail === detail.key;
          const panelId = id + "-" + detail.key;
          return <div className="pve-detail" key={detail.key}>
            <h5><button type="button" aria-controls={panelId} aria-expanded={expanded}
              onClick={() => setOpenDetail(expanded ? "" : detail.key)}>
              {detail.title}
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
            </button></h5>
            <div id={panelId} className="pve-detail-body" hidden={!expanded}>{expanded && detail.body}</div>
          </div>;
        })}
      </div>

      <style>{`
        .pve {
          --surface: var(--bg-surface, Canvas);
          --ink: var(--text-primary, CanvasText);
          --muted: var(--text-secondary, CanvasText);
          --primary: var(--action-primary-bg, #3358a4);
          --on-primary: var(--action-primary-text, #fff);
          --line: color-mix(in srgb, var(--ink) 20%, var(--surface));
          --tint: color-mix(in srgb, var(--primary) 10%, var(--surface));
          display: grid; align-items: start; gap: 1.25rem;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 18.5rem), 1fr));
          width: 100%; max-width: 52rem; margin-inline: auto;
          padding: clamp(.75rem, 3vw, 1.5rem);
          color: var(--ink); font: 1rem/1.5 var(--font-family-body, system-ui, sans-serif);
        }
        .pve, .pve * { box-sizing: border-box; }
        .pve :is(h3, h4, h5, p) { margin: 0; }
        .pve :is(p, small, label) { font-size: .875rem; color: var(--muted); }
        .pve button { font: inherit; color: inherit; cursor: pointer; }
        .pve :is(button, input):focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
        .pve-card { display: grid; gap: .75rem; padding: clamp(1rem, 4vw, 1.5rem); border: 1px solid var(--line); border-radius: 1.25rem; background: var(--surface); box-shadow: 0 2px 8px rgb(0 0 0 / .09); }
        .pve-card h3 { font-size: 1.25rem; line-height: 1.25; }
        .pve-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
        .pve-actions button { min-height: 44px; padding: .35rem .9rem; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); font-size: .875rem; }
        .pve-actions :is(.pve-primary, [aria-pressed="true"]) { background: var(--primary); color: var(--on-primary); }
        .pve-actions button:disabled { background: var(--tint); color: var(--muted); cursor: default; }
        .pve-ack { display: flex; align-items: center; gap: .5rem; min-height: 44px; cursor: pointer; }
        .pve-ack input { accent-color: var(--primary); }
        .pve-preview, .pve-outcome { display: grid; gap: .3rem; padding: .85rem 1rem; border-radius: .85rem; border: 1px solid var(--line); background: var(--tint); }
        .pve-preview small { font-weight: 650; }
        .pve-sample { display: flex; flex-wrap: wrap; gap: .4rem; margin-top: .2rem; }
        .pve-sample span { background: var(--surface); padding: .2rem .45rem; border: 1px solid var(--line); border-radius: .45rem; font-size: .8125rem; }
        .pve-side { min-width: 0; }
        .pve-outcome[data-review="true"] { border-inline-start: 4px solid var(--text-warning, #a96618); }
        .pve-detail { margin-top: .5rem; background: var(--surface); border: 1px solid var(--line); border-radius: .85rem; }
        .pve-detail button { display: flex; align-items: center; justify-content: space-between; gap: .5rem; width: 100%; min-height: 52px; padding: .65rem 1rem; text-align: start; background: transparent; border: 0; border-radius: .85rem; }
        .pve-detail button[aria-expanded="true"] { background: var(--tint); }
        .pve-detail button[aria-expanded="true"] svg { transform: rotate(180deg); }
        .pve-detail svg { flex-shrink: 0; }
        .pve-detail-body { padding: .75rem 1rem; }
      `}</style>
    </section>
  );
}

render(<PrescriptionVersusExploration />);
