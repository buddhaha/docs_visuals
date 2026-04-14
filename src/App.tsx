import { TechDraw } from "./components/TechDraw";
import { loadVault } from "./vault/loadVault";

const graph = loadVault();

export default function App() {
  return (
    <main className="app-shell">
      <section className="hero">
        <div>
          <p className="eyebrow">Phase A</p>
          <h1>{graph.projectName}</h1>
          <p className="lede">
            Static React application with build-time markdown ingestion. The graph is rendered
            from committed vault files rather than hardcoded arrays.
          </p>
          <p className="helper-copy">
            Use the 3D panel for orientation, then read structure in Front Elevation and Level
            Slice. Click any node to lock the detail pane and reveal its active cross-links.
          </p>
        </div>
        <dl className="stats">
          <div>
            <dt>Domains</dt>
            <dd>{graph.l1Ids.length}</dd>
          </div>
          <div>
            <dt>Nodes</dt>
            <dd>{graph.nodes.length}</dd>
          </div>
          <div>
            <dt>Cross-links</dt>
            <dd>{graph.cross.length}</dd>
          </div>
        </dl>
      </section>

      <section className="canvas-panel">
        <TechDraw graph={graph} />
      </section>
    </main>
  );
}
