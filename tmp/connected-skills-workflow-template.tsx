const workflowSkills = __SKILLS__;
const workflowScenarios = __SCENARIOS__;

function ConnectedSkillsWorkflow() {
  const [scenario, setScenario] = React.useState("reuse");
  const [step, setStep] = React.useState(-1);
  const [clarification, setClarification] = React.useState("");
  const [acknowledged, setAcknowledged] = React.useState(false);
  const [showDetails, setShowDetails] = React.useState(false);
  const detailId = React.useId();
  const current = workflowScenarios[scenario];
  const route = current.route;
  const active = route[step];
  const finished = step === route.length;
  const needsClarification = active?.requires === "clarification";
  const needsAcknowledgement = active?.requires === "acknowledgement";
  const blocked = (needsClarification && !clarification) || (needsAcknowledgement && !acknowledged);
  const completed = Math.max(0, step);
  const outcome = current.outcome;
  const output = scenario === "ambiguous"
    ? clarification === "single" ? "Radio group" : "Checkbox group"
    : scenario === "reuse" || scenario === "figma" ? "Primary button" : "Date-range filter candidate";

  function reset() {
    setStep(-1);
    setClarification("");
    setAcknowledged(false);
    setShowDetails(false);
  }

  return (
    <section className="csw" aria-label="Connected skills workflow">
      <header className="csw-header">
        <h3>Connected skills workflow</h3>
        <label>
          Scenario
          <select value={scenario} onChange={(event) => { setScenario(event.target.value); reset(); }}>
            {Object.entries(workflowScenarios).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
          </select>
        </label>
        <p className="csw-request">{current.request}</p>
      </header>

      <div className="csw-grid">
        <div className="csw-card">
          <h4>Workflow path</h4>
          <ol className="csw-path">
            {route.map((item, index) => (
              <li key={item.skill} aria-current={step === index ? "step" : undefined}
                data-state={step > index ? "complete" : step === index ? "current" : "next"}>
                <span className="csw-marker" aria-hidden="true">{step > index ? "✓" : index + 1}</span>
                <span><strong>{workflowSkills[item.skill].name}</strong><small>{item.title}</small></span>
                {step > index && <span className="csw-sr">Complete</span>}
              </li>
            ))}
          </ol>
          <div className="csw-progress">
            <progress aria-label="Workflow progress" value={completed} max={route.length} />
            <small>{completed} of {route.length} complete</small>
          </div>
        </div>

        <div className="csw-card csw-execution">
          <div role="status">
            <h4>{finished ? outcome.title : active ? active.title : "Ready to start"}</h4>
            <p>{finished ? outcome.detail : active ? active.detail : current.description}</p>
            {finished && <div className="csw-output">
              <strong>{output}</strong>
              <small>{outcome.type === "pending" ? "Human review pending · Non-canonical" : "Authorised component"}</small>
            </div>}
          </div>

          {needsClarification && <fieldset className="csw-options">
            <legend>Required selection behaviour</legend>
            {[["single", "Select one option"], ["multiple", "Select multiple options"]].map(([value, label]) =>
              <label key={value}>
                <input type="radio" name={detailId + "-selection"} checked={clarification === value}
                  onChange={() => setClarification(value)} /> {label}
              </label>
            )}
          </fieldset>}
          {needsAcknowledgement && <label className="csw-ack">
            <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
            This exploration stays outside the approved library. Capture its findings in a canonical update proposal.
          </label>}

          <div className="csw-actions">
            {!finished && <button className="csw-primary" type="button" disabled={!!blocked}
              onClick={() => setStep(step + 1)}>{step < 0 ? "Start workflow" : step === route.length - 1 ? "Show outcome" : "Next step"}</button>}
            {step >= 0 && <button type="button" onClick={reset}>Reset</button>}
          </div>
        </div>
      </div>

      <div className="csw-card csw-details">
        <h4><button type="button" aria-expanded={showDetails} aria-controls={detailId} onClick={() => setShowDetails(!showDetails)}>
          How the seven skills connect
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
        </button></h4>
        <div id={detailId} hidden={!showDetails}>
          <p>Each request uses the skills it needs. The route shown above is one example.</p>
          <dl>{Object.entries(workflowSkills).map(([key, skill]) => <div key={key}>
            <dt>{skill.name}</dt><dd>{skill.description}</dd>
          </div>)}</dl>
        </div>
      </div>

      <style>{`
        .csw {
          --surface: var(--bg-surface, Canvas); --ink: var(--text-primary, CanvasText);
          --muted: var(--text-secondary, CanvasText); --primary: var(--action-primary-bg, #3358a4);
          --on-primary: var(--action-primary-text, #fff);
          --line: color-mix(in srgb, var(--ink) 20%, var(--surface));
          --tint: color-mix(in srgb, var(--primary) 10%, var(--surface));
          width: 100%; max-width: 55rem; margin-inline: auto; padding: clamp(.75rem, 3vw, 1.5rem);
          color: var(--ink); font: 1rem/1.5 var(--font-family-body, system-ui, sans-serif);
        }
        .csw, .csw * { box-sizing: border-box; }
        .csw :is(h3, h4, p, ol, dl, dd) { margin: 0; }
        .csw :is(p, small, dd) { color: var(--muted); font-size: .875rem; }
        .csw small { display: block; }
        .csw :is(button, select) { font: inherit; color: inherit; background: var(--surface); }
        .csw button { cursor: pointer; }
        .csw :is(button, select, input):focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
        .csw-header { display: grid; gap: .7rem; margin-bottom: 1rem; }
        .csw-header h3 { font-size: 1.25rem; }
        .csw-header label { display: grid; gap: .25rem; max-width: 24rem; font-size: .875rem; font-weight: 600; }
        .csw-header select { min-height: 44px; border: 1px solid var(--line); border-radius: .55rem; padding: .4rem .65rem; }
        .csw-header .csw-request { background: var(--tint); color: var(--ink); border-radius: .75rem; padding: .65rem .85rem; }
        .csw-grid { display: grid; align-items: start; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }
        .csw-card { min-width: 0; border: 1px solid var(--line); border-radius: 1rem; background: var(--surface); padding: 1rem; box-shadow: 0 2px 8px rgb(0 0 0 / .07); }
        .csw-path { list-style: none; padding: 0; position: relative; margin-top: .65rem !important; }
        .csw-path::before { content: ""; position: absolute; inset-block: 1.25rem; inset-inline-start: 1.1rem; border-inline-start: 2px solid var(--line); }
        .csw-path li { position: relative; display: flex; align-items: center; gap: .65rem; padding: .45rem .35rem; border-radius: .65rem; font-size: .875rem; }
        .csw-path li[data-state="current"] { background: var(--tint); }
        .csw-marker { display: grid; place-items: center; flex: 0 0 1.55rem; height: 1.55rem; border-radius: 50%; border: 1px solid var(--line); background: var(--surface); font-weight: 650; }
        .csw-path li[data-state="current"] .csw-marker { background: var(--primary); color: var(--on-primary); }
        .csw-progress { display: grid; gap: .25rem; margin-top: .65rem; }
        .csw-progress progress { width: 100%; accent-color: var(--primary); }
        .csw-execution { display: grid; gap: .85rem; }
        .csw-execution h4 + p { margin-top: .3rem; }
        .csw-output { margin-top: .75rem; padding: .65rem .75rem; background: var(--tint); border-radius: .65rem; }
        .csw-options { display: grid; gap: .35rem; margin: 0; border: 1px solid var(--line); border-radius: .65rem; }
        .csw-options :is(legend, label), .csw-ack { font-size: .875rem; }
        .csw input { accent-color: var(--primary); }
        .csw-ack { display: flex; align-items: flex-start; gap: .5rem; padding: .65rem; background: var(--tint); border-radius: .65rem; }
        .csw-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
        .csw-actions button { min-height: 44px; padding: .35rem .9rem; border: 1px solid var(--line); border-radius: 999px; font-size: .875rem; }
        .csw-actions .csw-primary { background: var(--primary); color: var(--on-primary); }
        .csw-actions button:disabled { background: var(--tint); color: var(--muted); cursor: default; }
        .csw-details { margin-top: 1rem; padding: 0; }
        .csw-details button { display: flex; align-items: center; justify-content: space-between; gap: .5rem; width: 100%; min-height: 52px; border: 0; border-radius: 1rem; padding: .65rem 1rem; font-weight: 650; text-align: start; }
        .csw-details button[aria-expanded="true"] { background: var(--tint); }
        .csw-details button[aria-expanded="true"] svg { transform: rotate(180deg); }
        .csw-details > div { padding: .8rem 1rem; }
        .csw-details dl { display: grid; gap: .65rem; margin-top: .65rem; }
        .csw-details dt { font-weight: 650; font-size: .875rem; }
        .csw-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
      `}</style>
    </section>
  );
}

render(<ConnectedSkillsWorkflow />);
