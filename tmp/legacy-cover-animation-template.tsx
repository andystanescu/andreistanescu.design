function LegacyModernisationCover() {
  const image = "__IMAGE_DATA__";
  const panels = [
    { name: "alerts", left: "28.5%", top: "7%", width: "28%", height: "43%" },
    { name: "profile", left: "58.8%", top: "4%", width: "28%", height: "46%" },
    { name: "packages", left: "9%", top: "35%", width: "25%", height: "34%" },
    { name: "dhs", left: "19.7%", top: "49%", width: "33%", height: "39%" },
    { name: "orders", left: "41.5%", top: "35%", width: "53%", height: "65%" },
  ];
  return (
    <figure className="legacy-cover" aria-label="Blank interface panels assemble, then reveal the Screening Manager dashboard.">
      <div className="legacy-cover-background" />
      {panels.map((panel) => <div key={panel.name} aria-hidden="true" className={`legacy-blank legacy-${panel.name}`} style={{left:panel.left,top:panel.top,width:panel.width,height:panel.height}} />)}
      <img className="legacy-cover-final" src={image} alt="A collage of Screening Manager interfaces, including alerts, user profile, requests and orders." />
      <style>{`
        .legacy-cover{position:relative;width:100%;height:100%;min-height:0;margin:0;overflow:hidden;background:#031025;isolation:isolate}
        .legacy-cover-background{position:absolute;inset:0;background:radial-gradient(ellipse at 60% 43%,#0b1b35 0%,#020a19 72%)}
        .legacy-blank{position:absolute;opacity:0;background:linear-gradient(140deg,#fff,#e8eaed);border:1px solid rgba(255,255,255,.75);border-radius:5px;box-shadow:0 10px 24px rgba(0,0,0,.25);will-change:transform,opacity;animation:legacy-arrive 420ms cubic-bezier(.18,.75,.2,1) forwards}
        .legacy-alerts{animation-delay:0ms;--x:-8%;--y:-8%}
        .legacy-profile{animation-delay:70ms;--x:8%;--y:-8%}
        .legacy-packages{animation-delay:140ms;--x:-10%;--y:4%}
        .legacy-dhs{animation-delay:210ms;--x:-7%;--y:10%}
        .legacy-orders{animation-delay:280ms;--x:9%;--y:9%}
        .legacy-cover-final{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;opacity:0;animation:legacy-finish 330ms ease 850ms forwards}
        @keyframes legacy-arrive{from{opacity:0;transform:translate(var(--x),var(--y)) scale(.96)}to{opacity:1;transform:translate(0,0) scale(1)}}
        @keyframes legacy-finish{to{opacity:1}}
        @media(prefers-reduced-motion:reduce){.legacy-blank{display:none}.legacy-cover-final{animation:none;opacity:1}}
      `}</style>
    </figure>
  );
}
render(<LegacyModernisationCover />);
