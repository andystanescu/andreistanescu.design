function ModernisationPriorityMatrix() {
  const examples = [
    { name: "Improve focus visibility", impact: 82, effort: 25 },
    { name: "Clarify navigation labels", impact: 68, effort: 30 },
    { name: "Rebuild the data architecture", impact: 85, effort: 88 },
    { name: "Refresh a minor icon", impact: 20, effort: 18 },
    { name: "Replace a low-use workflow", impact: 25, effort: 82 },
  ];
  const [impact, setImpact] = useState(75);
  const [effort, setEffort] = useState(25);
  const [selected, setSelected] = useState("Custom position");
  const highImpact = impact >= 50;
  const highEffort = effort >= 50;
  const result = highImpact && !highEffort
    ? { title: "Consider from the start", tone: "green", note: "A meaningful experience improvement with relatively low implementation effort makes this a strong candidate for the modernisation." }
    : highImpact && highEffort
    ? { title: "Usually defer", tone: "orange", note: "The impact may be valuable, but substantial investment in a product planned for replacement needs careful justification. Consider it for the rebuild." }
    : !highImpact && !highEffort
    ? { title: "Case by case", tone: "blue", note: "Consider it when it supports consistency or fits naturally with other work. Low effort alone is not a reason to do it." }
    : { title: "Exclude from this scope", tone: "rose", note: "Lower expected impact and substantial effort make this a poor candidate for the modernisation; revisit only if the context changes." };

  function movePoint(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    setEffort(Math.round(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * 100));
    setImpact(Math.round((1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))) * 100));
    setSelected("Custom position");
  }

  return (
    <section className="mod-matrix">
      <div className="mod-heading"><span className="mod-eyebrow">SCOPE DECISIONS / INTERACTIVE</span><h3>What belongs in the modernisation?</h3><p>Balance the value of an improvement against the effort to deliver it while a replacement is planned.</p></div>
      <div className="mod-examples"><span>Try an illustrative example</span><div>{examples.map((item) => <button key={item.name} type="button" aria-pressed={selected === item.name} onClick={() => { setImpact(item.impact); setEffort(item.effort); setSelected(item.name); }}>{item.name}</button>)}</div></div>
      <div className="mod-layout"><div className="mod-chart"><div className="mod-high">HIGH IMPACT ↑</div><div className="mod-grid" onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); movePoint(event); }} onPointerMove={(event) => { if (event.buttons === 1) movePoint(event); }}>
        <div className="mod-cell mod-consider"><strong>Consider from the start</strong><small>High impact · Lower effort</small></div><div className="mod-cell mod-defer"><strong>Usually defer</strong><small>High impact · Higher effort</small></div><div className="mod-cell mod-case"><strong>Case by case</strong><small>Lower impact · Lower effort</small></div><div className="mod-cell mod-exclude"><strong>Exclude from scope</strong><small>Lower impact · Higher effort</small></div>
        <div className="mod-marker" aria-hidden="true" style={{ left: `${effort}%`, top: `${100-impact}%` }}><span /></div>
      </div><div className="mod-axis"><span>LOWER EFFORT</span><span>HIGHER EFFORT →</span></div><p className="mod-hint">Drag or tap the matrix, or use the controls below.</p></div>
      <aside className={`mod-result mod-${result.tone}`} aria-live="polite"><span className="mod-eyebrow">SUGGESTED DIRECTION</span><h4>{result.title}</h4><p>{result.note}</p><div className="mod-divider"/><span className="mod-caption">CURRENT SCENARIO</span><strong>{selected}</strong><div className="mod-scores"><span>Impact <b>{impact}</b></span><span>Effort <b>{effort}</b></span></div><p className="mod-disclaimer">An illustrative guide to the trade-off—not an automatic project decision.</p></aside></div>
      <div className="mod-controls"><label htmlFor="mod-impact">Experience impact <strong>{impact} / 100</strong></label><input id="mod-impact" type="range" min="0" max="100" value={impact} onChange={(event) => {setImpact(Number(event.target.value));setSelected("Custom position");}} /><label htmlFor="mod-effort">Implementation effort <strong>{effort} / 100</strong></label><input id="mod-effort" type="range" min="0" max="100" value={effort} onChange={(event) => {setEffort(Number(event.target.value));setSelected("Custom position");}} /></div>
      <style>{`
        .mod-matrix{box-sizing:border-box;padding:clamp(20px,4vw,36px);border:2px solid #263b51;border-radius:18px 15px 18px 13px;background:#fbf7ee;color:#102b43;font-family:system-ui,sans-serif;box-shadow:5px 6px 0 #dcded7;line-height:1.5}.mod-matrix *{box-sizing:border-box}.mod-heading h3{font-size:clamp(23px,3vw,31px);line-height:1.15;margin:8px 0}.mod-heading p{color:#53677b;margin:0;max-width:680px}.mod-eyebrow,.mod-caption{font-size:11px;letter-spacing:.11em;font-weight:800;color:#46627b}.mod-examples{margin:24px 0 20px}.mod-examples>span{display:block;font-size:13px;font-weight:700;margin-bottom:9px}.mod-examples>div{display:flex;flex-wrap:wrap;gap:8px}.mod-examples button{background:#fffdf8;color:#18374e;border:1.5px solid #8299a7;border-radius:9px 7px 9px 7px;padding:8px 10px;font:600 12px system-ui;cursor:pointer}.mod-examples button[aria-pressed=true]{background:#dcece4;border-color:#23765a;box-shadow:2px 2px 0 #b8cec0}.mod-examples button:focus-visible,.mod-matrix input:focus-visible{outline:3px solid #dc7040;outline-offset:3px}.mod-layout{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(220px,.75fr);gap:20px;align-items:stretch}.mod-high,.mod-axis{font-size:10px;letter-spacing:.09em;font-weight:800;color:#536d83}.mod-high{margin-bottom:7px}.mod-grid{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;position:relative;min-height:310px;border:2px solid #243f56;border-radius:12px 10px 13px 9px;overflow:hidden;cursor:crosshair;touch-action:none;box-shadow:4px 5px 0 #dce3df}.mod-cell{padding:clamp(12px,2vw,22px);display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:5px}.mod-cell strong{font-size:clamp(13px,1.5vw,16px);line-height:1.25}.mod-cell small{font-size:11px;color:#536b7e}.mod-consider{background:#e0efe5;border-right:1px dashed #91a9a4;border-bottom:1px dashed #91a9a4}.mod-defer{background:#fff0dc;border-bottom:1px dashed #b7a99a}.mod-case{background:#e8f0f3;border-right:1px dashed #91a9a4}.mod-exclude{background:#f6e8e1}.mod-marker{position:absolute;width:26px;height:26px;border-radius:50%;border:3px solid #fffdf8;background:#eb7041;box-shadow:0 0 0 2px #18374e,2px 3px 0 #b9b3a5;transform:translate(-50%,-50%);pointer-events:none}.mod-marker span{position:absolute;inset:5px;border-radius:50%;background:#fff5e7}.mod-axis{display:flex;justify-content:space-between;gap:8px;margin-top:9px}.mod-hint{font-size:12px;color:#617488;margin:8px 0 0}.mod-result{padding:22px;border:1.5px solid #8399a1;border-radius:13px 11px 14px 10px;background:#fffdf8;box-shadow:3px 4px 0 #e4e4da}.mod-result h4{font-size:23px;line-height:1.15;margin:9px 0}.mod-result p{font-size:14px;color:#465e70}.mod-result.mod-green{border-top:5px solid #4b9675}.mod-result.mod-orange{border-top:5px solid #e69b55}.mod-result.mod-blue{border-top:5px solid #7ea6bd}.mod-result.mod-rose{border-top:5px solid #cd8270}.mod-divider{border-top:1px dashed #aab7b6;margin:20px 0}.mod-caption{display:block;margin-bottom:5px}.mod-result>strong{font-size:14px}.mod-scores{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}.mod-scores span{border:1px solid #cbd8d2;border-radius:7px;background:#f6f8f3;padding:6px 9px;font-size:12px}.mod-scores b{margin-left:6px}.mod-result .mod-disclaimer{font-size:12px;color:#657888;margin-bottom:0}.mod-controls{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px;margin-top:22px}.mod-controls label{display:flex;justify-content:space-between;gap:10px;font-size:13px;font-weight:700}.mod-controls input{width:100%;accent-color:#d66d3f;cursor:pointer}.mod-controls label:nth-of-type(2){grid-column:2;grid-row:1}.mod-controls input:nth-of-type(2){grid-column:2;grid-row:2}@media(max-width:650px){.mod-layout{grid-template-columns:1fr}.mod-grid{min-height:270px}.mod-controls{grid-template-columns:1fr}.mod-controls label:nth-of-type(2),.mod-controls input:nth-of-type(2){grid-column:auto;grid-row:auto}.mod-controls label:nth-of-type(2){margin-top:12px}}@media(prefers-reduced-motion:reduce){.mod-matrix *{scroll-behavior:auto}}
      `}</style>
    </section>
  );
}

render(<ModernisationPriorityMatrix />);
