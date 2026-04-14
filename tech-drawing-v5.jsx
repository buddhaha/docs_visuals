import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import * as THREE from "three";

const NODES = [
  { id: "root", label: "AI Knowledge Systems", level: 0, parent: null, desc: "The full domain map of AI knowledge infrastructure — memory, graphs, agents, retrieval, tooling, and human collaboration patterns." },
  { id: "memory", label: "Memory Systems", level: 1, parent: "root", desc: "How AI agents persist, retrieve, and reason over information across sessions. Covers episodic, semantic, and agentic memory patterns." },
  { id: "kg", label: "Knowledge Graphs", level: 1, parent: "root", desc: "Structured entity-relationship representations that ground LLM reasoning in factual, queryable knowledge." },
  { id: "agents", label: "Agent Architectures", level: 1, parent: "root", desc: "Design patterns for autonomous AI systems — planning, tool use, multi-agent coordination, and self-improvement loops." },
  { id: "retrieval", label: "Retrieval Systems", level: 1, parent: "root", desc: "Methods for finding and assembling relevant context for LLM reasoning — vector, graph, and hybrid approaches." },
  { id: "infra", label: "Infrastructure", level: 1, parent: "root", desc: "The storage and compute layer — vector databases, graph databases, embedding models, and deployment patterns." },
  { id: "collab", label: "Human-AI Collab", level: 1, parent: "root", desc: "Tools and patterns where humans and AI co-create knowledge — PKM systems, mind maps, second brain workflows." },
  { id: "agentic_mem", label: "Agentic Memory", level: 2, parent: "memory", desc: "Memory that agents actively manage — storing, updating, and curating their own knowledge through explicit tool calls." },
  { id: "episodic", label: "Episodic Memory", level: 2, parent: "memory", desc: "Recording specific past interactions and experiences. Each episode is a timestamped record that can be recalled." },
  { id: "semantic_mem", label: "Semantic Memory", level: 2, parent: "memory", desc: "Storing extracted facts, preferences, and general knowledge. The 'what I know' layer, decoupled from specific episodes." },
  { id: "temporal", label: "Temporal Reasoning", level: 2, parent: "memory", desc: "Tracking when facts were true and how relationships evolve. Critical for agents operating on changing real-world data." },
  { id: "entity_ext", label: "Entity Extraction", level: 2, parent: "kg", desc: "Identifying entities and their types from unstructured text. Ranges from NER (surface) to concept extraction (abstract)." },
  { id: "ontology", label: "Ontology Design", level: 2, parent: "kg", desc: "Defining the schema — what entity types exist, what relationships are valid. The blueprint that constrains extraction." },
  { id: "community", label: "Community Detection", level: 2, parent: "kg", desc: "Algorithmic clustering of graph nodes into thematic groups. Leiden and Louvain find natural topic boundaries." },
  { id: "graph_store", label: "Graph Storage", level: 2, parent: "kg", desc: "Persistence layer for knowledge graphs — property graphs in Neo4j/FalkorDB or RDF triplestores." },
  { id: "graphrag", label: "Graph RAG", level: 2, parent: "retrieval", desc: "Using knowledge graph structure to enhance retrieval. Traverses entity neighborhoods and community summaries." },
  { id: "vector_rag", label: "Vector RAG", level: 2, parent: "retrieval", desc: "Embedding-based similarity search over document chunks. The baseline RAG approach — fast but misses relationships." },
  { id: "hybrid_rag", label: "Hybrid Retrieval", level: 2, parent: "retrieval", desc: "Combining vector similarity with graph traversal and keyword search. Reciprocal Rank Fusion merges results." },
  { id: "tool_use", label: "Tool Use", level: 2, parent: "agents", desc: "Agents calling external tools, APIs, and MCP servers to accomplish tasks beyond text generation." },
  { id: "planning", label: "Planning", level: 2, parent: "agents", desc: "Multi-step reasoning, task decomposition, and strategy selection. Chain-of-thought and ReAct patterns." },
  { id: "multi_agent", label: "Multi-Agent", level: 2, parent: "agents", desc: "Coordination between multiple agents — delegation, shared memory, role specialization, and communication protocols." },
  { id: "vector_db", label: "Vector Databases", level: 2, parent: "infra", desc: "Specialized storage for high-dimensional embeddings — Qdrant, pgvector, Pinecone, Weaviate." },
  { id: "graph_db", label: "Graph Databases", level: 2, parent: "infra", desc: "Native graph storage and query engines — Neo4j (Cypher), FalkorDB, Memgraph. The persistence layer for KGs." },
  { id: "embed_models", label: "Embedding Models", level: 2, parent: "infra", desc: "Models that convert text to vector representations — Voyage AI, BGE-M3, OpenAI embeddings." },
  { id: "pkm", label: "Personal KM", level: 2, parent: "collab", desc: "Personal knowledge management tools — Obsidian, Logseq, Roam. Local-first, markdown-based, human-curated." },
  { id: "mind_map", label: "Mind Mapping", level: 2, parent: "collab", desc: "Visual concept mapping — hierarchical tree views that show topic structure. NotebookLM, Markmap, InfraNodus." },
  { id: "second_brain", label: "Second Brain", level: 2, parent: "collab", desc: "The Karpathy pattern — LLM-compiled wiki from raw sources. Knowledge that compounds over time." },
  { id: "procedural", label: "Procedural Memory", level: 3, parent: "agentic_mem", desc: "Learned patterns and skills agents reuse — SKILL.md files, distilled workflows, cached reasoning strategies." },
  { id: "core_mem", label: "Core Memory", level: 3, parent: "agentic_mem", desc: "Always in-context memory blocks — persona, goals, key facts. The Letta/MemGPT 'RAM' pattern." },
  { id: "archival", label: "Archival Storage", level: 3, parent: "agentic_mem", desc: "External searchable store for overflow knowledge. Agent queries it explicitly via tool calls." },
  { id: "bi_temporal", label: "Bi-temporal Model", level: 3, parent: "temporal", desc: "Tracks both when a fact was true AND when it was recorded. Graphiti's core innovation for evolving knowledge." },
  { id: "validity", label: "Validity Windows", level: 3, parent: "temporal", desc: "Each fact has t_valid and t_invalid timestamps. Old facts are invalidated, not deleted." },
  { id: "leiden", label: "Leiden Algorithm", level: 3, parent: "community", desc: "Graph clustering that guarantees connected communities. Used by MS GraphRAG for hierarchical summarization." },
  { id: "louvain", label: "Louvain", level: 3, parent: "community", desc: "Predecessor to Leiden. Faster but can produce disconnected communities. Still widely used." },
  { id: "gliner", label: "GLiNER", level: 3, parent: "entity_ext", desc: "Zero-shot NER — define entity types at inference time. Runs on CPU, outperforms ChatGPT on NER benchmarks." },
  { id: "concept_ext", label: "Concept Extraction", level: 3, parent: "entity_ext", desc: "LLM-based extraction of abstract concepts (not named entities). Requires reasoning about what a passage is 'about'." },
  { id: "relik", label: "Relik", level: 3, parent: "entity_ext", desc: "Entity + relation extraction without LLM. Fine-tuned small models from Sapienza University. Integrates with LlamaIndex." },
  { id: "mcp", label: "MCP Servers", level: 3, parent: "tool_use", desc: "Model Context Protocol — standardized tool interface. Agents connect to external services via MCP." },
  { id: "func_call", label: "Function Calling", level: 3, parent: "tool_use", desc: "Direct API-style tool invocation. The agent generates structured JSON that maps to function parameters." },
  { id: "cot", label: "Chain-of-Thought", level: 3, parent: "planning", desc: "Step-by-step reasoning traces. Improves accuracy on complex tasks by making the reasoning process explicit." },
  { id: "react_p", label: "ReAct Pattern", level: 3, parent: "planning", desc: "Interleaved reasoning and acting — think, act, observe, repeat. The dominant agent loop pattern." },
  { id: "neo4j", label: "Neo4j", level: 3, parent: "graph_db", desc: "The most established graph database. Cypher query language. Native graph storage with ACID transactions." },
  { id: "falkordb", label: "FalkorDB", level: 3, parent: "graph_db", desc: "Ultra-fast graph database optimized for GraphRAG. Sub-50ms query latency. GraphRAG SDK built on top." },
  { id: "memgraph", label: "Memgraph", level: 3, parent: "graph_db", desc: "In-memory graph database. High throughput for real-time analytics. Cognee integration for KG construction." },
  { id: "qdrant", label: "Qdrant", level: 3, parent: "vector_db", desc: "High-performance vector database. Rust-based. Supports filtering, payload indexing, and hybrid search." },
  { id: "pgvector", label: "pgvector", level: 3, parent: "vector_db", desc: "PostgreSQL extension for vector similarity search. Keeps vectors alongside relational data. Simple deployment." },
  { id: "obsidian", label: "Obsidian", level: 3, parent: "pkm", desc: "Local-first markdown editor. 1.5M+ users. Files = nodes, wiki-links = edges. 2700+ plugins. MCP integration." },
  { id: "logseq", label: "Logseq", level: 3, parent: "pkm", desc: "Open-source outliner with block-level linking. Graph database under the hood. Strong for daily journaling." },
  { id: "markmap", label: "Markmap", level: 3, parent: "mind_map", desc: "Renders markdown outlines as interactive mind maps. Open source. Can visualize any hierarchical markdown." },
  { id: "notebooklm", label: "NotebookLM", level: 3, parent: "mind_map", desc: "Google's AI research tool. Auto-generates mind maps from uploaded sources. Gemini-powered concept extraction." },
  { id: "voyage", label: "Voyage AI", level: 3, parent: "embed_models", desc: "Context-aware embedding models. Voyage Context-3 understands document structure, not just semantics." },
  { id: "bge", label: "BGE-M3", level: 3, parent: "embed_models", desc: "BAAI's multilingual embedding model. Used by Graphiti/Zep for both embedding and reranking." },
];

const CROSS = [
  { from: "procedural", to: "concept_ext", label: "extraction feeds skill learning" },
  { from: "graphrag", to: "community", label: "community summaries for global queries" },
  { from: "graphrag", to: "entity_ext", label: "graph RAG depends on extraction" },
  { from: "agentic_mem", to: "tool_use", label: "memory accessed via tool calls" },
  { from: "mcp", to: "archival", label: "MCP exposes archival memory" },
  { from: "ontology", to: "concept_ext", label: "ontology constrains extraction" },
  { from: "vector_rag", to: "semantic_mem", label: "retrieves from semantic store" },
  { from: "episodic", to: "bi_temporal", label: "episodes are temporally ordered" },
  { from: "leiden", to: "graphrag", label: "enables global RAG queries" },
  { from: "core_mem", to: "planning", label: "always available for reasoning" },
  { from: "cot", to: "concept_ext", label: "CoT improves extraction quality" },
  { from: "gliner", to: "ontology", label: "typed entities map to schema" },
  { from: "hybrid_rag", to: "graphrag", label: "combines graph + vector" },
  { from: "hybrid_rag", to: "vector_rag", label: "combines vector + keyword" },
  { from: "react_p", to: "tool_use", label: "ReAct selects tool actions" },
  { from: "multi_agent", to: "mcp", label: "agents coordinate via MCP" },
  { from: "neo4j", to: "graphrag", label: "stores the knowledge graph" },
  { from: "falkordb", to: "graphrag", label: "fast graph for RAG queries" },
  { from: "obsidian", to: "second_brain", label: "vault as second brain" },
  { from: "obsidian", to: "mind_map", label: "graph view as mind map" },
  { from: "notebooklm", to: "concept_ext", label: "auto-generates concept maps" },
  { from: "markmap", to: "ontology", label: "renders ontology as tree" },
  { from: "vector_db", to: "vector_rag", label: "stores embeddings for retrieval" },
  { from: "graph_db", to: "graph_store", label: "persistence layer for KGs" },
  { from: "embed_models", to: "vector_rag", label: "generates the embeddings" },
  { from: "voyage", to: "qdrant", label: "embeds into vector store" },
  { from: "bge", to: "pgvector", label: "embeds into postgres" },
  { from: "pkm", to: "agentic_mem", label: "human memory inspires agent memory" },
  { from: "second_brain", to: "archival", label: "same concept, different user" },
  { from: "memgraph", to: "community", label: "runs community detection" },
];

const L1_IDS = ["memory", "kg", "agents", "retrieval", "infra", "collab"];
const L1S = {
  memory: { hex: 0xD85A30, css: "#D85A30", light: "#FAECE7", dark: "#712B13", name: "Memory" },
  kg: { hex: 0x378ADD, css: "#378ADD", light: "#E6F1FB", dark: "#0C447C", name: "KG" },
  agents: { hex: 0x7F77DD, css: "#7F77DD", light: "#EEEDFE", dark: "#3C3489", name: "Agents" },
  retrieval: { hex: 0xBA7517, css: "#BA7517", light: "#FAEEDA", dark: "#633806", name: "Retrieval" },
  infra: { hex: 0x1D9E75, css: "#1D9E75", light: "#E1F5EE", dark: "#04342C", name: "Infra" },
  collab: { hex: 0xD4537E, css: "#D4537E", light: "#FBEAF0", dark: "#4B1528", name: "Human-AI" },
};

function anc(id) { let n = NODES.find(x => x.id === id); while (n && n.level > 1) n = NODES.find(x => x.id === n.parent); return n?.id === "root" ? null : n?.id; }
function sty(id) { return L1S[anc(id)] || { hex: 0x888, css: "#888", light: "#eee", dark: "#333", name: "?" }; }
function isRel(nodeId, sel) {
  if (!sel) return true; if (nodeId === sel) return true;
  const sn = NODES.find(n => n.id === sel);
  if (sn?.parent === nodeId || NODES.find(n => n.id === nodeId)?.parent === sel) return true;
  return CROSS.some(e => (e.from === sel && e.to === nodeId) || (e.to === sel && e.from === nodeId));
}

function compute3D() {
  const p = {}; p.root = [0, 3, 0]; const r1 = 6;
  L1_IDS.forEach((id, i) => { const a = (i / L1_IDS.length) * Math.PI * 2 - Math.PI / 2; p[id] = [Math.cos(a) * r1, 0, Math.sin(a) * r1]; });
  L1_IDS.forEach((l1, l1i) => {
    const a1 = (l1i / L1_IDS.length) * Math.PI * 2 - Math.PI / 2, out = [Math.cos(a1), 0, Math.sin(a1)], perp = [-out[2], 0, out[0]];
    const ch = NODES.filter(n => n.level === 2 && n.parent === l1);
    ch.forEach((c, ci) => {
      const sp = ch.length > 1 ? (ci / (ch.length - 1) - 0.5) * 3 : 0;
      p[c.id] = [p[l1][0] + out[0] * 4 + perp[0] * sp, -1.8, p[l1][2] + out[2] * 4 + perp[2] * sp];
      const l3 = NODES.filter(n => n.level === 3 && n.parent === c.id);
      l3.forEach((l3n, l3i) => { const l3sp = l3.length > 1 ? (l3i / (l3.length - 1) - 0.5) * 2 : 0; p[l3n.id] = [p[c.id][0] + out[0] * 2.8 + perp[0] * l3sp, -3.5, p[c.id][2] + out[2] * 2.8 + perp[2] * l3sp]; });
    });
  }); return p;
}
const POS3D = compute3D();

function ThreePanel({ selected, onSelect, showCross, isDark }) {
  const ref = useRef(null), nodesM = useRef({}), labelsM = useRef({}), crossL = useRef([]);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const w = el.clientWidth, h = el.clientHeight, scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? 0x1c1c1a : 0xfdfcf9);
    const camera = new THREE.PerspectiveCamera(46, w / h, 0.1, 200);
    camera.position.set(16, 12, 16); camera.lookAt(0, -1, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); el.appendChild(renderer.domElement);
    scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dl = new THREE.DirectionalLight(0xffffff, 0.4); dl.position.set(8, 12, 8); scene.add(dl);
    const gm = new THREE.LineBasicMaterial({ color: isDark ? 0x2a2a28 : 0xe8e6e0, transparent: true, opacity: 0.5 });
    for (let i = -18; i <= 18; i += 3) { scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(i, -3.5, -18), new THREE.Vector3(i, -3.5, 18)]), gm)); scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-18, -3.5, i), new THREE.Vector3(18, -3.5, i)]), gm)); }
    const hm = new THREE.LineBasicMaterial({ color: isDark ? 0x444 : 0xccc, transparent: true, opacity: 0.35 });
    NODES.filter(n => n.parent && POS3D[n.parent] && POS3D[n.id]).forEach(n => { scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...POS3D[n.parent]), new THREE.Vector3(...POS3D[n.id])]), hm)); });
    CROSS.forEach(e => {
      const f = POS3D[e.from], t = POS3D[e.to]; if (!f || !t) return;
      const fv = new THREE.Vector3(...f), tv = new THREE.Vector3(...t), mid = new THREE.Vector3().lerpVectors(fv, tv, 0.5); mid.y += 2.2 + Math.random() * 1.2;
      const mat = new THREE.LineBasicMaterial({ color: 0x7F77DD, transparent: true, opacity: 0.12 });
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(fv, mid, tv).getPoints(20)), mat);
      line.userData = { edge: e }; crossL.current.push(line); scene.add(line);
    });
    NODES.forEach(n => {
      const pos = POS3D[n.id]; if (!pos) return;
      const r = n.level === 0 ? 0.4 : n.level === 1 ? 0.32 : n.level === 2 ? 0.2 : 0.14, s = sty(n.id);
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 12), new THREE.MeshPhongMaterial({ color: n.level === 0 ? (isDark ? 0xaaa : 0x444) : s.hex, emissive: n.level === 0 ? 0 : s.hex, emissiveIntensity: 0.1, shininess: 25 }));
      mesh.position.set(...pos); mesh.userData = { nodeId: n.id }; nodesM.current[n.id] = mesh; scene.add(mesh);
      if (n.level <= 2) {
        const c = document.createElement("canvas"); c.width = 256; c.height = 28; const ctx = c.getContext("2d");
        ctx.font = `${n.level <= 1 ? 500 : 400} ${n.level <= 1 ? 20 : 16}px -apple-system,sans-serif`;
        ctx.fillStyle = isDark ? "#aaa" : "#555"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(n.label, 128, 14);
        const tex = new THREE.CanvasTexture(c); tex.minFilter = THREE.LinearFilter;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
        sp.scale.set(n.level <= 1 ? 2.8 : 2, (n.level <= 1 ? 2.8 : 2) * (28 / 256), 1); sp.position.set(pos[0], pos[1] - r - 0.28, pos[2]);
        labelsM.current[n.id] = sp; scene.add(sp);
      }
    });
    let orb = false, prev = { x: 0, y: 0 }, sph = new THREE.Spherical().setFromVector3(camera.position);
    const onD = e => { orb = true; const p = e.touches ? e.touches[0] : e; prev = { x: p.clientX, y: p.clientY } };
    const onM = e => { if (!orb) return; const p = e.touches ? e.touches[0] : e; sph.theta -= (p.clientX - prev.x) * 0.005; sph.phi = Math.max(0.3, Math.min(2.5, sph.phi - (p.clientY - prev.y) * 0.005)); camera.position.setFromSpherical(sph); camera.lookAt(0, -1, 0); prev = { x: p.clientX, y: p.clientY } };
    const onU = () => { orb = false };
    const onW = e => { e.preventDefault(); sph.radius = Math.max(8, Math.min(40, sph.radius + e.deltaY * 0.015)); camera.position.setFromSpherical(sph); camera.lookAt(0, -1, 0) };
    const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
    const onC = e => { const rect = renderer.domElement.getBoundingClientRect(); mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1; mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1; ray.setFromCamera(mouse, camera); const h = ray.intersectObjects(Object.values(nodesM.current)); if (h.length) onSelect(h[0].object.userData.nodeId) };
    const dom = renderer.domElement;
    dom.addEventListener("mousedown", onD); dom.addEventListener("mousemove", onM); dom.addEventListener("mouseup", onU); dom.addEventListener("mouseleave", onU);
    dom.addEventListener("wheel", onW, { passive: false }); dom.addEventListener("click", onC);
    dom.addEventListener("touchstart", onD, { passive: true }); dom.addEventListener("touchmove", onM, { passive: true }); dom.addEventListener("touchend", onU);
    let raf; const anim = () => { raf = requestAnimationFrame(anim); Object.values(labelsM.current).forEach(s => s.quaternion.copy(camera.quaternion)); renderer.render(scene, camera) }; anim();
    const onR = () => { camera.aspect = el.clientWidth / el.clientHeight; camera.updateProjectionMatrix(); renderer.setSize(el.clientWidth, el.clientHeight) };
    window.addEventListener("resize", onR);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onR); renderer.dispose(); if (el.contains(dom)) el.removeChild(dom) };
  }, []);
  useEffect(() => {
    crossL.current.forEach(l => { l.visible = showCross; const e = l.userData.edge, act = selected && (e.from === selected || e.to === selected); l.material.opacity = showCross ? (selected ? (act ? 0.55 : 0.02) : 0.12) : 0 });
    Object.entries(nodesM.current).forEach(([id, m]) => { m.material.transparent = true; m.material.opacity = isRel(id, selected) ? 1 : 0.1; m.scale.setScalar(id === selected ? 1.6 : 1) });
    Object.entries(labelsM.current).forEach(([id, s]) => { s.material.opacity = isRel(id, selected) ? 1 : 0.06 });
  }, [selected, showCross]);
  return <div ref={ref} style={{ width: "100%", height: "100%", cursor: "grab" }} />;
}

function FrontElevation({ selected, onSelect, showCross, isDark }) {
  const w = 520, h = 380, pad = 28;
  const levelY = { 0: pad + 10, 1: pad + 55, 2: pad + 155, 3: pad + 290 };
  const dim = isDark ? "#555" : "#bbb", line = isDark ? "#333" : "#e5e5e5", fg = isDark ? "#ccc" : "#333";

  const pts = useMemo(() => {
    const p = {};
    p.root = { x: w / 2, y: levelY[0] };
    const l1 = NODES.filter(n => n.level === 1), step = (w - pad * 2) / (l1.length + 1);
    l1.forEach((n, i) => { p[n.id] = { x: pad + step * (i + 1), y: levelY[1] } });
    L1_IDS.forEach(l1id => {
      const l2 = NODES.filter(n => n.level === 2 && n.parent === l1id), cx = p[l1id]?.x || w / 2;
      const sp = Math.min(step * 0.9, l2.length * 18);
      l2.forEach((n, i) => { p[n.id] = { x: cx + (l2.length > 1 ? (i / (l2.length - 1) - 0.5) * sp : 0), y: levelY[2] } });
      l2.forEach(l2n => {
        const l3 = NODES.filter(n => n.level === 3 && n.parent === l2n.id), l2x = p[l2n.id]?.x || w / 2;
        const l3sp = Math.min(30, l3.length * 14);
        l3.forEach((n, i) => { p[n.id] = { x: l2x + (l3.length > 1 ? (i / (l3.length - 1) - 0.5) * l3sp : 0), y: levelY[3] } });
      });
    });
    return p;
  }, []);

  const activeCross = useMemo(() => {
    if (!selected) return [];
    return CROSS.filter(e => e.from === selected || e.to === selected);
  }, [selected]);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "100%", display: "block" }}>
      {Object.entries(levelY).map(([lv, y]) => (
        <g key={lv}>
          <line x1={pad - 8} y1={y} x2={w - pad + 8} y2={y} stroke={line} strokeWidth="0.25" strokeDasharray="1 3" />
          <text x={6} y={y + 3} fontSize="7" fill={dim} fontFamily="'IBM Plex Mono',monospace">L{lv}</text>
        </g>
      ))}

      {NODES.filter(n => n.parent && pts[n.parent] && pts[n.id]).map(n => (
        <line key={`h-${n.id}`} x1={pts[n.parent].x} y1={pts[n.parent].y} x2={pts[n.id].x} y2={pts[n.id].y}
          stroke={sty(n.id).css} strokeWidth={0.4}
          opacity={selected ? (isRel(n.id, selected) ? 0.5 : 0.06) : 0.22} />
      ))}

      {showCross && !selected && CROSS.map((e, i) => {
        const f = pts[e.from], t = pts[e.to]; if (!f || !t) return null;
        const my = Math.min(f.y, t.y) - 8 - (i % 7) * 3;
        return <path key={i} d={`M${f.x},${f.y} C${f.x},${my} ${t.x},${my} ${t.x},${t.y}`}
          fill="none" stroke="#7F77DD" strokeWidth={0.25} strokeDasharray="1.5 1.5" opacity={0.06} />;
      })}

      {showCross && activeCross.map((e, i) => {
        const f = pts[e.from], t = pts[e.to]; if (!f || !t) return null;
        const my = Math.min(f.y, t.y) - 12 - i * 4;
        return (
          <g key={`ac-${i}`}>
            <path d={`M${f.x},${f.y} C${f.x},${my} ${t.x},${my} ${t.x},${t.y}`}
              fill="none" stroke="#7F77DD" strokeWidth={1} opacity={0.5} />
            <text x={(f.x + t.x) / 2} y={my - 3} textAnchor="middle" fontSize="6"
              fill="#7F77DD" fontFamily="'IBM Plex Mono',monospace" opacity={0.7}>{e.label}</text>
          </g>
        );
      })}

      {NODES.filter(n => pts[n.id]).map(n => {
        const p = pts[n.id], s = sty(n.id), isSel = selected === n.id;
        const r = n.level === 0 ? 4 : n.level === 1 ? 3.5 : n.level === 2 ? 2.2 : 1.6;
        const rel = isRel(n.id, selected);
        const labelAbove = n.level <= 2;
        const showLabel = true;
        const labelFontSize = n.level === 0 ? "7" : n.level === 1 ? "7" : n.level === 2 ? "6" : "5.5";
        const labelWeight = n.level <= 1 ? 500 : 400;
        const labelOpacity = selected ? (rel ? 1 : 0.15) : (n.level <= 2 ? 1 : 0.6);
        const labelColor = isSel ? s.css : (isDark ? "#bbb" : "#555");

        return (
          <g key={n.id} style={{ cursor: "pointer" }} onClick={() => onSelect(n.id)}>
            {n.level === 0 ? (
              <g opacity={selected ? (rel ? 1 : 0.1) : 1}>
                <line x1={p.x - 4} y1={p.y} x2={p.x + 4} y2={p.y} stroke={fg} strokeWidth="0.6" />
                <line x1={p.x} y1={p.y - 4} x2={p.x} y2={p.y + 4} stroke={fg} strokeWidth="0.6" />
              </g>
            ) : (
              <g opacity={selected ? (rel ? 1 : 0.08) : 1}>
                <circle cx={p.x} cy={p.y} r={r} fill={isSel ? s.css : s.light} stroke={s.css} strokeWidth={isSel ? 1.3 : 0.4} />
                {isSel && <circle cx={p.x} cy={p.y} r={r + 4} fill="none" stroke={s.css} strokeWidth="0.35" strokeDasharray="2 2" />}
              </g>
            )}
            {showLabel && (
              <text
                x={p.x}
                y={labelAbove ? p.y - r - 3 : p.y + r + 7}
                textAnchor="middle"
                fontSize={labelFontSize}
                fontWeight={labelWeight}
                fill={labelColor}
                fontFamily="'IBM Plex Sans',sans-serif"
                opacity={labelOpacity}
                style={{ pointerEvents: "none" }}
              >
                {n.label}
              </text>
            )}
          </g>
        );
      })}

      <text x={8} y={12} fontSize="8" fill={dim} fontFamily="'IBM Plex Mono',monospace" fontWeight={500}>FRONT ELEVATION</text>
      <text x={w - 8} y={12} textAnchor="end" fontSize="6" fill={dim} fontFamily="'IBM Plex Mono',monospace">
        {selected ? `${activeCross.length} active connections` : `${NODES.length} nodes`}
      </text>
    </svg>
  );
}

function LevelSlice({ selected, onSelect, showCross, isDark }) {
  const [viewLevel, setViewLevel] = useState(2);
  const levelNodes = NODES.filter(n => n.level === viewLevel);
  const w = 460, h = 340, pad = 28;
  const cols = Math.ceil(Math.sqrt(levelNodes.length * 1.5)), rows = Math.ceil(levelNodes.length / cols);
  const cellW = (w - pad * 2) / cols, cellH = (h - pad * 2 - 34) / rows;
  const dim = isDark ? "#555" : "#bbb";

  const pts = useMemo(() => {
    const p = {}; levelNodes.forEach((n, i) => { const col = i % cols, row = Math.floor(i / cols); p[n.id] = { x: pad + col * cellW + cellW / 2, y: pad + 34 + row * cellH + cellH / 2 } }); return p;
  }, [viewLevel, cols, rows, cellW, cellH]);
  const crossAtLevel = CROSS.filter(e => pts[e.from] && pts[e.to]);

  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: "100%", display: "block" }}>
      <text x={8} y={14} fontSize="8" fill={dim} fontFamily="'IBM Plex Mono',monospace" fontWeight={500}>LEVEL SLICE</text>
      {[1, 2, 3].map(lv => (
        <g key={lv} style={{ cursor: "pointer" }} onClick={() => setViewLevel(lv)}>
          <rect x={w - pad - (3 - lv + 1) * 38 + 2} y={3} width={34} height={18} rx={3}
            fill={viewLevel === lv ? (isDark ? "#444" : "#333") : "transparent"} stroke={isDark ? "#555" : "#ccc"} strokeWidth="0.4" />
          <text x={w - pad - (3 - lv + 1) * 38 + 19} y={15} textAnchor="middle" fontSize="9"
            fill={viewLevel === lv ? (isDark ? "#eee" : "#fff") : (isDark ? "#777" : "#999")} fontFamily="'IBM Plex Mono',monospace" fontWeight={500}>L{lv}</text>
        </g>
      ))}
      {showCross && crossAtLevel.map((e, i) => {
        const f = pts[e.from], t = pts[e.to]; if (!f || !t) return null;
        const act = selected && (e.from === selected || e.to === selected);
        const mx = (f.x + t.x) / 2, my = (f.y + t.y) / 2, dx = t.x - f.x, dy = t.y - f.y, len = Math.sqrt(dx * dx + dy * dy) || 1;
        return <path key={i} d={`M${f.x},${f.y} Q${mx + (-dy / len) * 22},${my + (dx / len) * 22} ${t.x},${t.y}`}
          fill="none" stroke="#7F77DD" strokeWidth={act ? 1 : 0.4} strokeDasharray={act ? "none" : "3 2"} opacity={selected ? (act ? 0.5 : 0.04) : 0.12} />;
      })}
      {levelNodes.map(n => {
        const p = pts[n.id]; if (!p) return null; const s = sty(n.id), isSel = selected === n.id, r = viewLevel === 1 ? 12 : viewLevel === 2 ? 8 : 6;
        return (
          <g key={n.id} style={{ cursor: "pointer" }} opacity={selected ? (isRel(n.id, selected) ? 1 : 0.12) : 1} onClick={() => onSelect(n.id)}>
            <circle cx={p.x} cy={p.y} r={r} fill={isSel ? s.css : s.light} stroke={s.css} strokeWidth={isSel ? 1.5 : 0.5} />
            {isSel && <circle cx={p.x} cy={p.y} r={r + 5} fill="none" stroke={s.css} strokeWidth="0.4" strokeDasharray="3 2" />}
            <text x={p.x} y={p.y + r + 11} textAnchor="middle" fontSize={viewLevel === 1 ? "8" : "7"} fontWeight={500}
              fill={isDark ? "#bbb" : "#444"} fontFamily="'IBM Plex Sans',sans-serif">{n.label}</text>
          </g>
        );
      })}
      <text x={8} y={h - 6} fontSize="7" fill={isDark ? "#444" : "#ccc"} fontFamily="'IBM Plex Mono',monospace">
        {levelNodes.length} nodes / {crossAtLevel.length} links at L{viewLevel}
      </text>
    </svg>
  );
}

function DetailPanel({ selected, onSelect, isDark }) {
  const node = selected ? NODES.find(n => n.id === selected) : null;
  const crossFor = selected ? CROSS.filter(e => e.from === selected || e.to === selected) : [];
  const children = selected ? NODES.filter(n => n.parent === selected) : [];
  const path = []; if (node) { let c = node; while (c) { path.unshift(c); c = c.parent ? NODES.find(n => n.id === c.parent) : null } }
  const fg = isDark ? "#c2c0b6" : "#2C2C2A", dim = isDark ? "#666" : "#999", ln = isDark ? "#333" : "#e8e8e8";

  if (!node) return (
    <div style={{ height: "100%", overflow: "auto", padding: "14px 16px", fontFamily: "'IBM Plex Sans',sans-serif", color: fg }}>
      <div style={{ fontSize: "10px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.8px", color: dim, marginBottom: "10px", fontFamily: "'IBM Plex Mono',monospace" }}>Node inspector</div>
      <p style={{ fontSize: "13px", lineHeight: 1.6, color: dim, margin: 0 }}>Click any node in the 3D view, elevation, or level slice to inspect it.</p>
      <p style={{ fontSize: "13px", lineHeight: 1.6, color: dim, margin: "10px 0 0" }}>You'll see description, hierarchy, children, and cross-links with previews.</p>
      <div style={{ marginTop: "20px", borderTop: `0.5px solid ${ln}`, paddingTop: "10px" }}>
        <div style={{ fontSize: "10px", color: dim, fontFamily: "'IBM Plex Mono',monospace", marginBottom: "6px" }}>Quick stats</div>
        <div style={{ fontSize: "13px" }}>{NODES.length} nodes across {L1_IDS.length} domains</div>
        <div style={{ fontSize: "13px" }}>{CROSS.length} cross-branch connections</div>
        <div style={{ fontSize: "13px" }}>{NODES.filter(n => n.level === 3).length} implementation details (L3)</div>
      </div>
    </div>
  );

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "14px 16px", fontFamily: "'IBM Plex Sans',sans-serif", color: fg }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
        <div>
          <div style={{ fontSize: "16px", fontWeight: 600, marginBottom: "3px" }}>{node.label}</div>
          <span style={{ display: "inline-block", fontSize: "10px", fontWeight: 500, padding: "2px 8px", borderRadius: "3px", background: sty(node.id).light, color: sty(node.id).css }}>
            Level {node.level} — {L1S[anc(node.id)]?.name || "Root"}
          </span>
        </div>
        <button onClick={() => onSelect(null)} style={{ border: "none", background: isDark ? "#333" : "#f0f0f0", borderRadius: 5, cursor: "pointer", fontSize: 12, color: dim, width: 26, height: 26, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
      </div>
      <p style={{ fontSize: "13px", lineHeight: 1.65, color: fg, margin: "10px 0 14px", borderLeft: `2px solid ${sty(node.id).css}`, paddingLeft: "10px" }}>{node.desc}</p>
      <div style={{ fontSize: "9px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", color: dim, marginBottom: "4px", fontFamily: "'IBM Plex Mono',monospace" }}>Hierarchy path</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "3px", marginBottom: "14px" }}>
        {path.map((n, i) => (
          <span key={n.id} style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
            <span onClick={() => onSelect(n.id)} style={{ cursor: "pointer", fontSize: "11px", padding: "2px 6px", borderRadius: "3px", background: n.id === selected ? sty(n.id).light : "transparent", color: n.id === selected ? sty(n.id).css : dim, fontWeight: n.id === selected ? 500 : 400 }}>{n.label}</span>
            {i < path.length - 1 && <span style={{ color: dim, fontSize: 9 }}>/</span>}
          </span>
        ))}
      </div>
      {children.length > 0 && (
        <>
          <div style={{ fontSize: "9px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", color: dim, marginBottom: "4px", fontFamily: "'IBM Plex Mono',monospace" }}>Children ({children.length})</div>
          <div style={{ marginBottom: "14px" }}>
            {children.map(c => (
              <div key={c.id} onClick={() => onSelect(c.id)} style={{ cursor: "pointer", padding: "5px 8px", borderRadius: "4px", fontSize: "12px", display: "flex", alignItems: "flex-start", gap: "6px", marginBottom: "2px", background: isDark ? "#262624" : "#f8f8f6", border: `0.5px solid ${isDark ? "#333" : "#eee"}` }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: sty(c.id).css, flexShrink: 0, marginTop: "3px" }} />
                <div><div style={{ fontWeight: 500, fontSize: "12px" }}>{c.label}</div><div style={{ fontSize: "11px", color: dim, lineHeight: 1.4, marginTop: "1px" }}>{c.desc?.slice(0, 80)}…</div></div>
              </div>
            ))}
          </div>
        </>
      )}
      {crossFor.length > 0 && (
        <>
          <div style={{ fontSize: "9px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", color: "#7F77DD", marginBottom: "4px", fontFamily: "'IBM Plex Mono',monospace" }}>Cross-links ({crossFor.length})</div>
          <div style={{ marginBottom: "10px" }}>
            {crossFor.map((e, i) => {
              const oid = e.from === selected ? e.to : e.from, other = NODES.find(n => n.id === oid), dir = e.from === selected ? "\u2192" : "\u2190";
              return (
                <div key={i} onClick={() => onSelect(oid)} style={{ cursor: "pointer", padding: "5px 8px", borderRadius: "4px", background: "rgba(127,119,221,0.05)", border: "0.5px solid rgba(127,119,221,0.15)", marginBottom: "2px", fontSize: "12px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span style={{ color: "#7F77DD", fontWeight: 500, fontSize: "13px" }}>{dir}</span>
                    <span style={{ fontWeight: 500 }}>{other?.label}</span>
                    <span style={{ fontSize: "10px", color: dim, marginLeft: "auto" }}>{L1S[anc(oid)]?.name}</span>
                  </div>
                  <div style={{ fontSize: "11px", color: dim, marginTop: "2px" }}>{e.label}</div>
                  {other?.desc && <div style={{ fontSize: "10px", color: dim, marginTop: "2px", fontStyle: "italic" }}>{other.desc.slice(0, 100)}…</div>}
                </div>
              );
            })}
          </div>
        </>
      )}
      <div style={{ borderTop: `0.5px solid ${ln}`, paddingTop: "8px", fontSize: "10px", color: dim, fontFamily: "'IBM Plex Mono',monospace" }}>
        vault/{node.level === 0 ? "" : node.level === 1 ? "_index/" : node.level === 2 ? "concepts/" : "details/"}{node.label.replace(/\s/g, "_")}.md
      </div>
    </div>
  );
}

export default function TechDrawFinal() {
  const [selected, setSelected] = useState(null);
  const [showCross, setShowCross] = useState(true);
  const onSelect = useCallback(id => setSelected(prev => prev === id ? null : id), []);
  const isDark = typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme:dark)').matches;
  const dim = isDark ? "#555" : "#aaa", line = isDark ? "#333" : "#e0e0e0";

  return (
    <div style={{ fontFamily: "'IBM Plex Mono',monospace", color: isDark ? "#c2c0b6" : "#2C2C2A" }}>
      <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px", padding: "0 2px", flexWrap: "wrap", gap: "4px" }}>
        <div style={{ fontSize: "10px", fontWeight: 500, letterSpacing: "1px", textTransform: "uppercase", color: dim }}>Knowledge graph — multi-projection</div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          {Object.entries(L1S).map(([k, v]) => (<span key={k} style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "10px", color: dim }}><span style={{ width: 7, height: 7, borderRadius: "1.5px", background: v.css }} />{v.name}</span>))}
          <label style={{ display: "flex", alignItems: "center", gap: "4px", fontSize: "10px", color: dim, cursor: "pointer" }}>
            <input type="checkbox" checked={showCross} onChange={e => setShowCross(e.target.checked)} style={{ accentColor: "#7F77DD", width: 12, height: 12 }} />cross-links
          </label>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.15fr 1fr", gridTemplateRows: "380px 360px", gap: "1px", background: line, border: `0.5px solid ${line}`, borderRadius: "3px", overflow: "hidden" }}>
        <div style={{ background: isDark ? "#1c1c1a" : "#fdfcf9", position: "relative" }}>
          <ThreePanel selected={selected} onSelect={onSelect} showCross={showCross} isDark={isDark} />
          <div style={{ position: "absolute", top: 6, left: 8, fontSize: "8px", color: dim, fontFamily: "'IBM Plex Mono',monospace", pointerEvents: "none", fontWeight: 500 }}>3D ISOMETRIC</div>
          <div style={{ position: "absolute", bottom: 6, left: 8, fontSize: "7px", color: isDark ? "#444" : "#ccc", fontFamily: "'IBM Plex Mono',monospace", pointerEvents: "none" }}>drag orbit / scroll zoom</div>
        </div>
        <div style={{ background: isDark ? "#1c1c1a" : "#fdfcf9" }}>
          <FrontElevation selected={selected} onSelect={onSelect} showCross={showCross} isDark={isDark} />
        </div>
        <div style={{ background: isDark ? "#1c1c1a" : "#fdfcf9" }}>
          <LevelSlice selected={selected} onSelect={onSelect} showCross={showCross} isDark={isDark} />
        </div>
        <div style={{ background: isDark ? "#1f1f1d" : "#ffffff", overflow: "hidden" }}>
          <DetailPanel selected={selected} onSelect={onSelect} isDark={isDark} />
        </div>
      </div>
    </div>
  );
}
