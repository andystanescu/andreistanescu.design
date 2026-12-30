function ModernisePreserveContract() {
  const [modern, setModern] = React.useState(false);
  const [disabled, setDisabled] = React.useState(false);
  const [count, setCount] = React.useState(0);
  const [openSource, setOpenSource] = React.useState("");
  const id = React.useId();
  const height = modern ? 44 : 32;
  const radius = modern ? 4 : 0;
  const appearance = { height, borderRadius: radius };

  const sources = [
    {
      key: "markdown",
      name: "Markdown",
      description: "Component contract",
      content: <ul>
        <li>Continues the current process.</li>
        <li>Supports pointer and keyboard activation.</li>
        <li>Prevents activation when disabled.</li>
        <li>Shows a visible keyboard focus indicator.</li>
      </ul>,
    },
    {
      key: "figma",
      name: "Figma",
      description: "Visual intent",
      content: <dl className="mpc-spec">
        <div><dt>Height</dt><dd>{height}px</dd></div>
        <div><dt>Corner radius</dt><dd>{radius}px</dd></div>
      </dl>,
    },
    {
      key: "storybook",
      name: "Storybook",
      description: "Behaviour and interactions",
      content: <div className="mpc-states">
        {[
          ["default", "Default"],
          ["hover", "Hover"],
          ["pressed", "Pressed"],
          ["disabled", "Disabled"],
          ["focus", "Keyboard focus"],
        ].map(([state, label]) => (
          <div key={state}>
            <span className="mpc-continue" data-state={state} style={appearance}>Continue</span>
            <small>{label}</small>
          </div>
        ))}
      </div>,
    },
    {
      key: "git",
      name: "Git",
      description: "Technical implementation",
      content: <>
        <pre><code>{'\u003cButton onClick={onContinue} disabled={isDisabled}\u003e\n  Continue\n\u003c/Button\u003e'}</code></pre>
        <p>Height and radius are styling changes. The click handler and disabled logic stay the same.</p>
      </>,
    },
  ];

  return (
    <section className="mpc" aria-label="Modernise the expression, preserve the component contract">
      <div className="mpc-demo">
        <h3>Modernise the expression</h3>
        <p>Try Continue, then switch its appearance. The count carries over.</p>
        <div className="mpc-switch" role="group" aria-label="Component appearance">
          <button type="button" aria-pressed={!modern} onClick={() => setModern(false)}>Legacy</button>
          <button type="button" aria-pressed={modern} onClick={() => setModern(true)}>Modernised</button>
        </div>
        <div className="mpc-preview">
          <button type="button" className="mpc-continue" style={appearance} disabled={disabled}
            onClick={() => setCount((value) => value + 1)}>Continue</button>
        </div>
        <p className="mpc-count" role="status">Activations: {count}</p>
        <div className="mpc-controls">
          <label><input type="checkbox" checked={disabled} onChange={(event) => setDisabled(event.target.checked)} /> Disabled state</label>
          <button type="button" onClick={() => { setModern(false); setDisabled(false); setCount(0); }}>Reset</button>
        </div>
      </div>

      <div className="mpc-sources">
        <h4>Component sources</h4>
        {sources.map((source) => {
          const expanded = openSource === source.key;
          const panelId = id + "-" + source.key;
          return (
            <div className="mpc-source" key={source.key}>
              <h5>
                <button type="button" aria-controls={panelId} aria-expanded={expanded}
                  onClick={() => setOpenSource(expanded ? "" : source.key)}>
                  <span><strong>{source.name}</strong><small>{source.description}</small></span>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
                </button>
              </h5>
              <div className="mpc-details" id={panelId} hidden={!expanded}>
                {expanded && source.content}
              </div>
            </div>
          );
        })}
      </div>
      <style>{`
        .mpc {
          --mpc-surface: var(--bg-surface, Canvas);
          --mpc-ink: var(--text-primary, CanvasText);
          --mpc-muted: var(--text-secondary, CanvasText);
          --mpc-primary: var(--action-primary-bg, #3358a4);
          --mpc-on-primary: var(--action-primary-text, #fff);
          --mpc-line: color-mix(in srgb, var(--mpc-ink) 20%, var(--mpc-surface));
          --mpc-tint: color-mix(in srgb, var(--mpc-primary) 10%, var(--mpc-surface));
          display: grid; align-items: start; gap: 1.25rem;
          grid-template-columns: repeat(auto-fit, minmax(min(100%, 18.5rem), 1fr));
          width: 100%; max-width: 52rem; margin-inline: auto;
          padding: clamp(.75rem, 3vw, 1.5rem);
          color: var(--mpc-ink); font: 1rem/1.5 var(--font-family-body, system-ui, sans-serif);
        }
        .mpc, .mpc * { box-sizing: border-box; }
        .mpc h3, .mpc h4, .mpc h5, .mpc p { margin: 0; }
        .mpc button { font: inherit; cursor: pointer; }
        .mpc :is(button, input):focus-visible {
          outline: 2px solid var(--mpc-ink); outline-offset: 3px;
        }
        .mpc-demo {
          display: grid; justify-items: center; gap: .65rem; text-align: center;
          padding: clamp(1rem, 4vw, 1.5rem); border: 1px solid var(--mpc-line);
          border-radius: 1.25rem; background: var(--mpc-surface);
          box-shadow: 0 2px 8px rgb(0 0 0 / .09);
        }
        .mpc-demo h3 { font-size: 1.25rem; }
        .mpc-demo p, .mpc small, .mpc-details { font-size: .875rem; color: var(--mpc-muted); }
        .mpc-switch, .mpc-controls { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: .5rem; }
        .mpc-switch button, .mpc-controls button {
          min-height: 44px; color: inherit; border: 1px solid var(--mpc-line);
          border-radius: 999px; background: transparent; padding: .35rem .9rem;
        }
        .mpc-switch [aria-pressed="true"] { background: var(--mpc-primary); color: var(--mpc-on-primary); }
        .mpc-preview { display: grid; place-items: center; width: 100%; min-height: 80px; background: var(--mpc-tint); border-radius: .85rem; }
        .mpc .mpc-continue {
          display: inline-flex; align-items: center; justify-content: center; padding: 0 16px;
          border: 1px solid transparent; background: var(--mpc-primary); color: var(--mpc-on-primary);
          font-size: 12px; font-weight: 500; white-space: nowrap;
          box-shadow: 0 2px 4px rgb(0 0 0 / .12);
        }
        button.mpc-continue:not(:disabled):hover, .mpc-continue[data-state="hover"] { background: color-mix(in srgb, var(--mpc-primary) 90%, var(--mpc-ink)); }
        button.mpc-continue:not(:disabled):active, .mpc-continue[data-state="pressed"] { background: color-mix(in srgb, var(--mpc-primary) 78%, var(--mpc-ink)); box-shadow: none; }
        .mpc-continue:disabled, .mpc-continue[data-state="disabled"] {
          background: var(--mpc-tint); border-color: var(--mpc-line); color: var(--mpc-muted);
          cursor: default; box-shadow: none;
        }
        .mpc-continue[data-state="focus"] { outline: 2px solid var(--mpc-ink); outline-offset: 3px; }
        .mpc-controls label { display: inline-flex; align-items: center; gap: .35rem; min-height: 44px; font-size: .875rem; }
        .mpc-controls input { accent-color: var(--mpc-primary); }
        .mpc-sources { min-width: 0; }
        .mpc-sources h4 { margin-bottom: .5rem; font-size: 1rem; }
        .mpc-source { background: var(--mpc-surface); border: 1px solid var(--mpc-line); border-radius: .85rem; margin-top: .5rem; }
        .mpc-source h5 button {
          display: flex; width: 100%; min-height: 52px; justify-content: space-between; align-items: center;
          gap: .75rem; padding: .65rem 1rem; text-align: start; color: inherit;
          background: transparent; border: 0; border-radius: .85rem;
        }
        .mpc-source button[aria-expanded="true"] { background: var(--mpc-tint); }
        .mpc-source button[aria-expanded="true"] svg { transform: rotate(180deg); }
        .mpc-source svg { flex-shrink: 0; }
        .mpc small { display: block; }
        .mpc-details { padding: .75rem 1rem; }
        .mpc-details ul, .mpc-details dl, .mpc-details pre { margin: 0; }
        .mpc-details ul { padding-inline-start: 1.15rem; }
        .mpc-details pre { padding: .65rem; border-radius: .5rem; background: var(--mpc-tint); white-space: pre-wrap; overflow-wrap: anywhere; }
        .mpc-details pre + p { margin-top: .65rem; }
        .mpc-spec, .mpc-states { display: flex; flex-wrap: wrap; gap: .75rem 1rem; }
        .mpc-spec dd { margin: 0; font-weight: 700; }
        .mpc-states > div { display: grid; justify-items: center; align-content: end; min-height: 74px; gap: .35rem; }
        .mpc-count { font-variant-numeric: tabular-nums; }
      `}</style>
    </section>
  );
}

render(<ModernisePreserveContract />);
