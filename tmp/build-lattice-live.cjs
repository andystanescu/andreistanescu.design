const fs = require('fs');
const ts = require('typescript');
const source = fs.readFileSync('src/components/home/Hero/LatticeFormations.tsx', 'utf8')
  .replace(/^"use client";\s*/m, '')
  .replace(/^import .*;\s*$/gm, '')
  .replace(/export function LatticeFormations/, 'function LatticeFormations')
  .replace(/styles\.grabbing/g, '"lattice-grabbing"')
  .replace(/styles\.lattice/g, '"live-lattice"');
const compiled = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None } }).outputText;
const svg = fs.readFileSync('public/assets/lattice-diagram.svg', 'utf8');
const wrapper = `
const latticeSvg = ${JSON.stringify(svg)};
function AnimatedLatticeShowcase() {
  return <figure className="lattice-showcase">
    <img src="/assets/conscept-lattice-showcase.png" alt="Three layered website panels with an animated lattice in the central panel." />
    <div className="lattice-showcase-screen" aria-label="Interactive lattice forming a sequence of shapes">
      <div className="lattice-showcase-inner">
        <LatticeFormations><div role="img" aria-label="Animated interactive lattice" dangerouslySetInnerHTML={{__html:latticeSvg}} /></LatticeFormations>
      </div>
    </div>
    <style>{\`
      .lattice-showcase { position:relative; width:100%; max-width:1672px; margin:0; overflow:hidden; background:#0b171c }
      .lattice-showcase > img { display:block; width:100%; height:auto }
      .lattice-showcase-screen { position:absolute; left:34.51%; top:30.5%; width:30.98%; height:32.1%; overflow:hidden; display:grid; place-items:center; background:#0d191e; border-radius:1%; color:#e9e5dd; --text-primary:#e9e5dd; --accent-foundation:#f04b1f }
      .lattice-showcase-inner { width:58%; max-width:280px; aspect-ratio:1 }
      .live-lattice { width:100%; touch-action:pan-y }
      .live-lattice svg { display:block; width:100%; height:auto; overflow:visible }
      .live-lattice svg path[fill] { cursor:grab }
      .live-lattice svg path[fill="#11161F"] { fill:var(--text-primary) }
      .live-lattice svg path[fill="#F04B1F"] { fill:var(--accent-foundation) }
      .live-lattice svg path[stroke="#F04B1F"] { stroke:var(--accent-foundation) }
      .live-lattice.lattice-grabbing, .live-lattice.lattice-grabbing svg path[fill] { cursor:grabbing }
    \`}</style>
  </figure>;
}
render(<AnimatedLatticeShowcase />);
`;
fs.writeFileSync('tmp/lattice-showcase-live.tsx', compiled + wrapper);
