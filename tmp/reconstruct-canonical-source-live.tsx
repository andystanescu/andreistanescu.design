function ReconstructCanonicalSource() {
  const [missing, setMissing] = React.useState("");
  const [stage, setStage] = React.useState("initial");
  const [openSource, setOpenSource] = React.useState("");
  const id = React.useId();
  const sources = [
    {
      key: "markdown", name: "Markdown", role: "Component contract", file: "button.md",
      knowledge: ["Purpose and usage", "Component structure", "Accessibility requirements"],
      evidence: { figma: "Visual anatomy and intended structure", storybook: "Behaviour, states and usage examples", git: "Implemented structure and accessibility semantics" },
      result: ["Component structure", "Supported states and interactions", "Implemented accessibility semantics"],
      review: "Confirm the original purpose, rationale and intended usage.",
    },
    {
      key: "figma", name: "Figma", role: "Visual intent", file: "Primary button",
      knowledge: ["Visual expression", "Token relationships", "Component anatomy"],
      evidence: { markdown: "Purpose, structure and requirements", storybook: "Rendered appearance and visual states", git: "Implemented styling and token relationships" },
      result: ["Visual component structure", "Implemented token relationships", "Supported visual states"],
      review: "Confirm the visual intent and any design decisions that weren’t implemented.",
    },
    {
      key: "storybook", name: "Storybook", role: "Behaviour and interactions", file: "Button.stories.tsx",
      knowledge: ["Supported states", "Interaction behaviour", "Rendered appearance"],
      evidence: { markdown: "Required behaviour and accessibility", figma: "Visual states and component anatomy", git: "Executable behaviour and implementation" },
      result: ["Component previews", "Supported interaction scenarios", "Documented behavioural requirements"],
      review: "Confirm which scenarios are covered and what each test should verify.",
    },
    {
      key: "git", name: "Git", role: "Technical implementation", file: "Button.tsx",
      knowledge: ["Component implementation", "Semantic markup", "Applied styles and tokens"],
      evidence: { markdown: "Component requirements and semantic contract", figma: "Visual intent and token relationships", storybook: "Observable behaviour and supported states" },
      result: ["Candidate component implementation", "Required visual expression", "Expected interaction behaviour"],
      review: "Verify the technical architecture, edge cases and fidelity to the intended design.",
    },
  ];
  const target = sources.find((source) => source.key === missing);
  const status = !target ? "All four sources available"
    : stage === "initial" ? target.name + " unavailable"
    : stage === "candidate" ? "Candidate ready for human review"
    : target.name + " reconstructed in this simulation";

  function chooseSource(key) {
    setMissing(key);
    setStage("initial");
    setOpenSource("");
  }

  return (
    <section className="rcs" aria-label="Reconstruct an unavailable source">
      <div className="rcs-demo">
        <h3>Reconstruct an unavailable source</h3>
        <p>See what can be recovered from the other three sources.</p>
        <label htmlFor={id + "-missing"}>Simulate an unavailable source</label>
        <select id={id + "-missing"} value={missing} onChange={(event) => chooseSource(event.target.value)}>
          <option value="">Choose a source</option>
          {sources.map((source) => <option key={source.key} value={source.key}>{source.name}</option>)}
        </select>
        <div className="rcs-preview">
          <span className="rcs-button-sample">Continue</span>
          <small>Primary button</small>
          <p role="status">{status}</p>
        </div>
        {target && stage !== "initial" && (
          <div className="rcs-result">
            <strong>{stage === "candidate" ? "Reconstruction candidate" : "Reviewed reconstruction"}</strong>
            <ul>{target.result.map((item) => <li key={item}>{item}</li>)}</ul>
            {stage === "candidate" && <p><strong>Review required.</strong> {target.review}</p>}
          </div>
        )}
        {target && <div className="rcs-actions">
          {stage !== "reviewed" && <button type="button" className="rcs-primary"
            onClick={() => setStage(stage === "initial" ? "candidate" : "reviewed")}>
            {stage === "initial" ? "Reconstruct source" : "Simulate completed review"}
          </button>}
          <button type="button" onClick={() => chooseSource("")}>Reset</button>
        </div>}
      </div>

      <div className="rcs-sources">
        <h4>Component sources</h4>
        {sources.map((source) => {
          const expanded = openSource === source.key;
          const panelId = id + "-" + source.key;
          const sourceStatus = source.key === missing
            ? { initial: "Unavailable", candidate: "Candidate", reviewed: "Reviewed" }[stage]
            : target && stage !== "reviewed" ? "Contributing" : "";
          return (
            <div className="rcs-source" key={source.key}>
              <h5>
                <button type="button" aria-controls={panelId} aria-expanded={expanded}
                  onClick={() => setOpenSource(expanded ? "" : source.key)}>
                  <span>
                    <strong>{source.name}</strong>
                    <small>{source.role}{sourceStatus && " · " + sourceStatus}</small>
                  </span>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                </button>
              </h5>
              <div className="rcs-details" id={panelId} hidden={!expanded}>
                {expanded && (source.key === missing
                  ? <p>{{ initial: "The original source is unavailable. Open another source to inspect what it can contribute.", candidate: target.review, reviewed: "The reconstructed source has passed the simulated review." }[stage]}</p>
                  : <>
                    <code>{source.file}</code>
                    <ul>{source.knowledge.map((item) => <li key={item}>{item}</li>)}</ul>
                    {target && <p><strong>Evidence for {target.name}:</strong> {target.evidence[source.key]}</p>}
                  </>)}
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        .rcs {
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
        .rcs, .rcs * { box-sizing: border-box; }
        .rcs :is(h3, h4, h5, p) { margin: 0; }
        .rcs button, .rcs select { font: inherit; color: inherit; }
        .rcs button { cursor: pointer; }
        .rcs :is(button, select):focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
        .rcs-demo {
          display: grid; justify-items: center; gap: .65rem; text-align: center;
          padding: clamp(1rem, 4vw, 1.5rem); border: 1px solid var(--line);
          border-radius: 1.25rem; background: var(--surface); box-shadow: 0 2px 8px rgb(0 0 0 / .09);
        }
        .rcs-demo h3 { font-size: 1.25rem; }
        .rcs :is(p, small, label, .rcs-details, .rcs-result) { font-size: .875rem; color: var(--muted); }
        .rcs-demo label { margin-top: .25rem; font-weight: 650; }
        .rcs-demo select { min-height: 44px; width: min(100%, 18rem); background: var(--surface); border: 1px solid var(--line); border-radius: .5rem; padding: .45rem .75rem; }
        .rcs-preview { display: grid; width: 100%; justify-items: center; gap: .35rem; padding: 1rem; background: var(--tint); border-radius: .85rem; }
        .rcs-button-sample { background: var(--primary); color: var(--on-primary); border-radius: .5rem; padding: .5rem 1rem; font-size: .875rem; font-weight: 600; }
        .rcs-preview p { font-weight: 650; }
        .rcs-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: .5rem; }
        .rcs-actions button { min-height: 44px; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); padding: .35rem .9rem; font-size: .875rem; }
        .rcs-actions .rcs-primary { background: var(--primary); color: var(--on-primary); }
        .rcs-result { width: 100%; text-align: start; border: 1px solid var(--line); padding: .75rem; border-radius: .75rem; }
        .rcs :is(.rcs-result, .rcs-details) ul { margin: .35rem 0; padding-inline-start: 1.2rem; }
        .rcs-sources { min-width: 0; }
        .rcs-sources h4 { margin-bottom: .5rem; font-size: 1rem; }
        .rcs-source { background: var(--surface); border: 1px solid var(--line); border-radius: .85rem; margin-top: .5rem; }
        .rcs-source h5 button { display: flex; width: 100%; min-height: 52px; justify-content: space-between; align-items: center; gap: .75rem; padding: .65rem 1rem; text-align: start; background: transparent; border: 0; border-radius: .85rem; }
        .rcs-source button[aria-expanded="true"] { background: var(--tint); }
        .rcs-source button[aria-expanded="true"] svg { transform: rotate(180deg); }
        .rcs-source svg { flex-shrink: 0; }
        .rcs small { display: block; }
        .rcs-details { padding: .75rem 1rem; }
        .rcs-details p { margin-top: .35rem; }
      `}</style>
    </section>
  );
}

render(<ReconstructCanonicalSource />);
