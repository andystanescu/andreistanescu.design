const gatekeeperProposals = __PROPOSALS__;

function CanonicalGatekeeperWorkflow() {
  const [scenario, setScenario] = React.useState("mixed");
  const [selectedId, setSelectedId] = React.useState("create-filter");
  const [decisions, setDecisions] = React.useState({});
  const [reviews, setReviews] = React.useState({});
  const [notes, setNotes] = React.useState("");
  const [submitted, setSubmitted] = React.useState("");
  const [open, setOpen] = React.useState("");
  const id = React.useId();
  const proposal = gatekeeperProposals[scenario];
  const items = proposal.items;
  const item = items.find((entry) => entry.id === selectedId) || items[0];
  const evidenceReady = (entry) => [...entry.evidence, ...entry.requirements].every((check) => check.complete);
  const reviewed = (entry) => entry.authorities.every((role) => reviews[entry.id + "-" + role]);
  const eligible = (entry) => evidenceReady(entry) && !entry.duplicate && reviewed(entry);
  const accepted = items.filter((entry) => decisions[entry.id] === "accept");
  const deferred = items.filter((entry) => decisions[entry.id] === "defer");
  const pending = items.length - accepted.length - deferred.length;
  const canSubmit = !submitted && pending === 0 && accepted.every(eligible) && (!deferred.length || notes.trim());
  const kind = { created: "Add", updated: "Update", deleted: "Remove" };
  const outcome = accepted.length === items.length ? "Full canonicalisation"
    : accepted.length ? "Partial canonicalisation" : "Full deferral";
  const reason = item.duplicate ? "An equivalent component already exists."
    : !evidenceReady(item) ? "Evidence or requirements are incomplete."
    : !reviewed(item) ? "Record both required reviews to enable acceptance." : "Ready for a decision.";

  function reset(next = scenario) {
    setScenario(next);
    setSelectedId(gatekeeperProposals[next].items[0].id);
    setDecisions({});
    setReviews({});
    setNotes("");
    setSubmitted("");
    setOpen("");
  }

  function setReview(role, checked) {
    setReviews((previous) => ({ ...previous, [item.id + "-" + role]: checked }));
    if (!checked && decisions[item.id] === "accept") {
      setDecisions((previous) => ({ ...previous, [item.id]: "" }));
    }
  }

  function decideAll(value) {
    setDecisions(Object.fromEntries(items.map((entry) => [entry.id, value])));
  }

  const disclosures = [
    { key: "evidence", title: "Evidence and requirements", body: <>
      <ul>{item.evidence.map((entry) => <li key={entry.source}><strong>{entry.source}</strong> · {entry.detail} <small>{entry.complete ? "Complete" : "Needs evidence"}</small></li>)}</ul>
      <ul>{item.requirements.map((entry) => <li key={entry.label}>{entry.label} · {entry.complete ? "Complete" : "Open"}</li>)}</ul>
    </> },
    { key: "overlap", title: "Overlap with the existing system", body: <p>{item.overlap}</p> },
    ...(item.preview ? [{ key: "preview", title: "Date-range filter preview", body: <GatekeeperFilterPreview /> }] : []),
  ];

  return (
    <section className="cg" aria-label="Canonical Gatekeeper workflow">
      <header className="cg-header">
        <h3>Review a canonical update proposal</h3>
        <label htmlFor={id + "-scenario"}>Illustrative scenario</label>
        <select id={id + "-scenario"} value={scenario} onChange={(event) => reset(event.target.value)}>
          {Object.entries(gatekeeperProposals).map(([key, entry]) => <option key={key} value={key}>{entry.label}</option>)}
        </select>
      </header>

      <div className="cg-grid">
        <div className="cg-card">
          <small>{proposal.id}</small>
          <h4>{proposal.title}</h4>
          <p>{proposal.description}</p>
          <div className="cg-items" role="group" aria-label="Proposed changes">
            {items.map((entry) => <button type="button" key={entry.id} aria-pressed={item.id === entry.id}
              onClick={() => { setSelectedId(entry.id); setOpen(""); }}>
              <strong>{entry.name}</strong>
              <small>{kind[entry.type]} · {decisions[entry.id] === "accept" ? "Accept" : decisions[entry.id] === "defer" ? "Defer" : "Pending"}</small>
            </button>)}
          </div>
        </div>

        <div className="cg-card">
          <h4>{item.name}</h4>
          <p>{item.description}</p>
          {disclosures.map((detail) => {
            const expanded = open === detail.key;
            const panel = id + "-" + detail.key;
            return <div className="cg-disclosure" key={item.id + "-" + detail.key}>
              <h5><button type="button" aria-expanded={expanded} aria-controls={panel} onClick={() => setOpen(expanded ? "" : detail.key)}>
                {detail.title}<span aria-hidden="true">{expanded ? "−" : "+"}</span>
              </button></h5>
              <div className="cg-detail" id={panel} hidden={!expanded}>{expanded && detail.body}</div>
            </div>;
          })}
          <fieldset disabled={!!submitted || !evidenceReady(item) || item.duplicate}>
            <legend>Required reviews</legend>
            {item.authorities.map((role) => <label key={role}>
              <input type="checkbox" checked={!!reviews[item.id + "-" + role]}
                onChange={(event) => setReview(role, event.target.checked)} />
              {role === "design" ? "Design review" : "Engineering review"}
            </label>)}
          </fieldset>
          <p>{reason}</p>
          <div className="cg-actions" role="group" aria-label={"Decision for " + item.name}>
            {["accept", "defer"].map((value) => <button type="button" key={value} aria-pressed={decisions[item.id] === value}
              disabled={!!submitted || (value === "accept" && !eligible(item))}
              onClick={() => setDecisions((previous) => ({ ...previous, [item.id]: value }))}>
              {value === "accept" ? "Accept" : "Defer"}
            </button>)}
          </div>
        </div>
      </div>

      <div className="cg-card cg-summary">
        <div role="status">
          <h4>{submitted === "rejected" ? "Proposal rejected" : submitted || "Record the review"}</h4>
          {!submitted && <p>{accepted.length} to accept · {deferred.length} to defer · {pending} pending</p>}
          {submitted && submitted !== "rejected" && <>
            {accepted.length > 0 && <p><strong>Published in this simulation:</strong> {accepted.map((entry) => entry.name).join(", ")}.</p>}
            {deferred.length > 0 && <p><strong>{accepted.length ? "Linked follow-up " + proposal.id + "-D01" : "Deferred in " + proposal.id}:</strong> {deferred.map((entry) => entry.name).join(", ")}.</p>}
          </>}
          {submitted && notes.trim() && <p><strong>Review rationale:</strong> {notes.trim()}</p>}
        </div>
        {!submitted && <>
          {items.length > 1 && <div className="cg-actions">
            <button type="button" disabled={!items.every(eligible)} onClick={() => decideAll("accept")}>Accept all</button>
            <button type="button" onClick={() => decideAll("defer")}>Defer all</button>
          </div>}
          <label htmlFor={id + "-notes"}>Rationale (required for deferral or rejection)</label>
          <textarea id={id + "-notes"} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
          <div className="cg-actions">
            <button className="cg-primary" type="button" disabled={!canSubmit} onClick={() => setSubmitted(outcome)}>Submit review</button>
            <button type="button" disabled={!notes.trim()} onClick={() => setSubmitted("rejected")}>Reject proposal</button>
          </div>
        </>}
        <div className="cg-actions"><button type="button" onClick={() => reset()}>Reset</button></div>
      </div>

      <style>{`
        .cg {
          --surface: var(--bg-surface, Canvas); --ink: var(--text-primary, CanvasText);
          --muted: var(--text-secondary, CanvasText); --primary: var(--action-primary-bg, #3358a4);
          --on-primary: var(--action-primary-text, #fff);
          --line: color-mix(in srgb, var(--ink) 20%, var(--surface));
          --tint: color-mix(in srgb, var(--primary) 10%, var(--surface));
          display: grid; gap: 1rem; width: 100%; max-width: 55rem; margin-inline: auto;
          padding: clamp(.75rem, 3vw, 1.5rem);
          color: var(--ink); font: 1rem/1.5 var(--font-family-body, system-ui, sans-serif);
        }
        .cg, .cg * { box-sizing: border-box; }
        .cg :is(h3,h4,h5,p,ul,fieldset) { margin: 0; }
        .cg :is(p,small,label,li) { color: var(--muted); font-size: .875rem; }
        .cg small { display: block; }
        .cg :is(select,textarea,input,button) { color: inherit; font: inherit; }
        .cg button { cursor: pointer; }
        .cg button:disabled { opacity: .65; cursor: default; }
        .cg :is(button,input,select,textarea):focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
        .cg-header,.cg-card { display: grid; gap: .55rem; }
        .cg-header h3 { font-size: 1.25rem; }
        .cg-header select { width: min(100%, 22rem); }
        .cg :is(select,textarea,input[type="date"]) { min-width: 0; max-width: 100%; padding: .45rem .6rem; border: 1px solid var(--line); border-radius: .5rem; background: var(--surface); }
        .cg select { min-height: 44px; }
        .cg-grid { display: grid; align-items: start; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }
        .cg-card { min-width: 0; padding: 1rem; background: var(--surface); border: 1px solid var(--line); border-radius: 1rem; box-shadow: 0 2px 8px rgb(0 0 0 / .07); }
        .cg-items,.cg-preview { display: grid; gap: .5rem; }
        .cg-items button,.cg-disclosure button { width: 100%; min-height: 48px; padding: .5rem .75rem; text-align: start; background: var(--surface); border: 1px solid var(--line); border-radius: .65rem; }
        .cg-disclosure h5 button { display: flex; justify-content: space-between; align-items: center; gap: .5rem; font-size: .875rem; font-weight: 650; }
        .cg button[aria-expanded="true"],.cg button[aria-pressed="true"] { background: var(--tint); border-color: var(--primary); }
        .cg-detail { padding: .65rem; }
        .cg-detail ul { padding-inline-start: 1.15rem; }
        .cg-detail ul + ul { margin-top: .5rem; }
        .cg fieldset { min-width: 0; display: grid; gap: .3rem; border: 1px solid var(--line); border-radius: .65rem; }
        .cg fieldset legend { font-size: .875rem; font-weight: 650; }
        .cg fieldset label { display: flex; align-items: center; gap: .4rem; }
        .cg input[type="checkbox"] { accent-color: var(--primary); }
        .cg-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
        .cg-actions button { min-height: 44px; padding: .35rem .85rem; background: var(--surface); border: 1px solid var(--line); border-radius: 999px; font-size: .875rem; }
        .cg-actions .cg-primary { background: var(--primary); color: var(--on-primary); }
        .cg-summary p + p { margin-top: .35rem; }
        .cg-preview label { display: grid; gap: .2rem; }
      `}</style>
    </section>
  );
}

function GatekeeperFilterPreview() {
  const [from, setFrom] = React.useState("2026-03-12");
  const [to, setTo] = React.useState("2026-03-16");
  const [applied, setApplied] = React.useState(false);
  function setPreset(start) {
    setFrom(start);
    setTo("2026-03-16");
    setApplied(false);
  }
  return <div className="cg-preview">
    <small>Illustrative prototype</small>
    <div className="cg-actions">
      <button type="button" onClick={() => setPreset("2026-03-16")}>Today</button>
      <button type="button" onClick={() => setPreset("2026-03-10")}>Last 7 days</button>
    </div>
    <label>From<input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setApplied(false); }} /></label>
    <label>To<input type="date" value={to} onChange={(event) => { setTo(event.target.value); setApplied(false); }} /></label>
    <div className="cg-actions"><button type="button" disabled={!from || !to || from > to} onClick={() => setApplied(true)}>Apply filter</button></div>
    <p role="status">{applied ? "Preview range applied: " + from + " to " + to : ""}</p>
  </div>;
}

render(<CanonicalGatekeeperWorkflow />);
