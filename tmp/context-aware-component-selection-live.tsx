function ContextAwareComponentSelection() {
  const [context, setContext] = React.useState("legacy");
  const [availability, setAvailability] = React.useState("both");
  const [functionality, setFunctionality] = React.useState("single");
  const [evaluated, setEvaluated] = React.useState(false);
  const [openLibrary, setOpenLibrary] = React.useState("");
  const id = React.useId();
  const component = functionality === "single" ? "Date picker" : "Date range picker";
  const libraries = [
    { key: "legacy", name: "Legacy", radius: 3 },
    { key: "modern", name: "Modernised", radius: 10 },
  ];
  const target = libraries.find((library) => library.key === context);
  const selected = evaluated && target && (availability === "both" || availability === context);
  const clarify = evaluated && !target;
  const title = !evaluated ? "Ready to evaluate"
    : clarify ? "Clarify the target experience"
    : selected ? component + " selected"
    : "No authorised component matches";
  const description = !evaluated ? "The request needs a match in the target experience’s library."
    : clarify ? "Choose the experience so the request can be checked against its library."
    : selected ? "Use the matching component from the " + target.name.toLowerCase() + " library."
    : availability === "neither" ? "Neither library has a match. Ask for a human decision before proceeding."
    : "The other library has a match. Ask for a decision on how to proceed in this experience.";
  const fields = [
    { key: "context", label: "Target experience", value: context, set: setContext,
      options: [["legacy", "Legacy"], ["modern", "Modernised"], ["unknown", "Unspecified"]] },
    { key: "functionality", label: "Functionality", value: functionality, set: setFunctionality,
      options: [["single", "Single date"], ["range", "Date range"]] },
    { key: "availability", label: "Matching component exists in", value: availability, set: setAvailability,
      options: [["both", "Both libraries"], ["legacy", "Legacy only"], ["modern", "Modernised only"], ["neither", "Neither library"]] },
  ];

  function reset() {
    setContext("legacy");
    setAvailability("both");
    setFunctionality("single");
    setEvaluated(false);
    setOpenLibrary("");
  }

  return (
    <section className="cacs" aria-label="Context-aware component selection">
      <div className="cacs-card">
        <h3>Choose a component for the context</h3>
        {fields.map((field) => <div className="cacs-field" key={field.key}>
          <label htmlFor={id + "-" + field.key}>{field.label}</label>
          <select id={id + "-" + field.key} value={field.value} onChange={(event) => {
            field.set(event.target.value);
            setEvaluated(false);
          }}>
            {field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>)}
        <div className="cacs-actions">
          <button className="cacs-primary" type="button" onClick={() => setEvaluated(true)}>Evaluate request</button>
          <button type="button" onClick={reset}>Reset</button>
        </div>
      </div>

      <div className="cacs-result">
        <div className="cacs-outcome" data-state={!evaluated ? "idle" : selected ? "selected" : "review"}>
          <div role="status"><h4>{title}</h4><p>{description}</p></div>
          {clarify && <div className="cacs-actions" role="group" aria-label="Clarify target experience">
            {libraries.map((library) => <button key={library.key} type="button" onClick={() => setContext(library.key)}>{library.name}</button>)}
          </div>}
        </div>
        <h4 className="cacs-heading">Component libraries</h4>
        {libraries.map((library) => {
          const available = availability === "both" || availability === library.key;
          const expanded = openLibrary === library.key;
          const panelId = id + "-" + library.key;
          return <div className="cacs-library" key={library.key}>
            <h5><button type="button" aria-expanded={expanded} aria-controls={panelId}
              onClick={() => setOpenLibrary(expanded ? "" : library.key)}>
              <span><strong>{library.name}</strong><small>{selected && context === library.key ? "Selected" : available ? "Match available" : "No match"}</small></span>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
            </button></h5>
            <div className="cacs-detail" id={panelId} hidden={!expanded}>
              {expanded && (available
                ? <div className="cacs-sample" style={{ borderRadius: library.radius }}>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M7 3v4m10-4v4" /></svg>
                  <span>{component}</span>
                </div>
                : <p>This library has no {component.toLowerCase()} in this scenario.</p>)}
            </div>
          </div>;
        })}
      </div>

      <style>{`
        .cacs {
          --surface: var(--bg-surface, Canvas);
          --ink: var(--text-primary, CanvasText);
          --muted: var(--text-secondary, CanvasText);
          --primary: var(--action-primary-bg, #3358a4);
          --on-primary: var(--action-primary-text, #fff);
          --line: color-mix(in srgb, var(--ink) 20%, var(--surface));
          --tint: color-mix(in srgb, var(--primary) 10%, var(--surface));
          display: grid; align-items: start; gap: 1.25rem;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 18.5rem), 1fr));
          width: 100%; max-width: 52rem; margin-inline: auto; padding: clamp(.75rem, 3vw, 1.5rem);
          color: var(--ink); font: 1rem/1.5 var(--font-family-body, system-ui, sans-serif);
        }
        .cacs, .cacs * { box-sizing: border-box; }
        .cacs :is(h3, h4, h5, p) { margin: 0; }
        .cacs :is(button, select) { font: inherit; color: inherit; }
        .cacs button { cursor: pointer; }
        .cacs :is(button, select):focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
        .cacs-card { display: grid; gap: .85rem; padding: clamp(1rem, 4vw, 1.5rem); border-radius: 1.25rem; background: var(--surface); border: 1px solid var(--line); box-shadow: 0 2px 8px rgb(0 0 0 / .09); }
        .cacs-card h3 { font-size: 1.25rem; line-height: 1.25; }
        .cacs-field { display: grid; gap: .25rem; }
        .cacs :is(label, small, p) { color: var(--muted); font-size: .875rem; }
        .cacs select { width: 100%; min-height: 44px; padding: .45rem .6rem; border-radius: .5rem; border: 1px solid var(--line); background: var(--surface); }
        .cacs-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
        .cacs-actions button { min-height: 44px; padding: .35rem .9rem; border: 1px solid var(--line); border-radius: 999px; background: var(--surface); font-size: .875rem; }
        .cacs-actions .cacs-primary { background: var(--primary); color: var(--on-primary); }
        .cacs-outcome { padding: .85rem 1rem; border-radius: .85rem; border: 1px solid var(--line); background: var(--tint); }
        .cacs-outcome[data-state="review"] { border-inline-start: 4px solid var(--text-warning, #a96618); }
        .cacs-outcome[data-state="selected"] { border-inline-start: 4px solid var(--text-success, #377659); }
        .cacs-outcome p { margin-top: .2rem; }
        .cacs-outcome .cacs-actions { margin-top: .75rem; }
        .cacs h4.cacs-heading { margin-top: .9rem; }
        .cacs-library { margin-top: .5rem; border: 1px solid var(--line); border-radius: .85rem; background: var(--surface); }
        .cacs-library button { display: flex; width: 100%; min-height: 52px; justify-content: space-between; align-items: center; gap: .75rem; padding: .65rem 1rem; border: 0; border-radius: .85rem; background: transparent; text-align: start; }
        .cacs-library button[aria-expanded="true"] { background: var(--tint); }
        .cacs-library button[aria-expanded="true"] svg { transform: rotate(180deg); }
        .cacs-library small { display: block; }
        .cacs-detail { padding: .75rem 1rem; }
        .cacs-sample { display: flex; align-items: center; gap: .5rem; padding: .5rem .65rem; border: 1px solid var(--line); }
      `}</style>
    </section>
  );
}

render(<ContextAwareComponentSelection />);
