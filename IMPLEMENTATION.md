# Implementation Plan: Markdown-driven Knowledge Graph Viz

Goal: refactor `tech-drawing-v5.jsx` to consume a vault of markdown files matching `jarvis-data-model.md` schema, plus add filtering UI.

**Phase 1 (this doc):** No runtime loader. Generate `.md` vault files from existing hardcoded `NODES`/`CROSS`. Consume them via build-time import (`import.meta.glob`). Skip `sources[]`, `tags`, `confidence`, `implementations` — just hierarchy + cross-links + desc.

**Phase 2 (later):** Runtime loader, provenance, filter-by-source, ingest UI.

---

## Target vault layout (Phase 1)

```
vault/
├── _meta/
│   └── PROJECT.md
├── _index/                # L1 domain nodes
│   ├── Memory_Systems.md
│   ├── Knowledge_Graphs.md
│   ├── Agent_Architectures.md
│   ├── Retrieval_Systems.md
│   ├── Infrastructure.md
│   └── Human_AI_Collab.md
├── concepts/              # L2 concept nodes
│   └── *.md
└── details/               # L3 detail nodes
    └── *.md
```

Frontmatter contract (minimum for Phase 1):

```yaml
---
type: index | concept | detail
level: 1 | 2 | 3
name: "Agentic Memory"
parent: "[[AI_Memory_Systems]]"     # omit for L1
description: "..."
children:                           # optional, derivable
  - "[[Procedural_Memory]]"
cross_links:
  - target: "[[Tool_Use]]"
    label: "memory accessed via tool calls"
domain_color:                       # L1 only
  hex: "#D85A30"
  light: "#FAECE7"
  dark: "#712B13"
  short_name: "Memory"
---

# Agentic Memory

<description as prose body>
```

---

## Checklist

### 0. Prep
- [ ] Pick build tool. Assume **Vite** (supports `import.meta.glob` with `{ as: 'raw' }`).
- [ ] Add deps: `gray-matter` (frontmatter parser), `fuse.js` (search, later).
- [ ] Create `vault/` dir at repo root.

### 1. Generate vault files from hardcoded data
- [ ] Write one-shot script `scripts/seed-vault.mjs` that:
  - reads the `NODES`, `CROSS`, `L1S` arrays (copy inline or import from jsx).
  - for each node, emits `vault/{_index|concepts|details}/{slug}.md` with frontmatter + body.
  - slug rule: `label.replace(/[^A-Za-z0-9]+/g, '_')`.
  - L1 nodes include `domain_color` block from `L1S`.
  - cross_links attached to the `from` node only (single source of truth).
  - body = `# {label}\n\n{desc}\n`.
  - emit `vault/_meta/PROJECT.md` with scope text (copy from current hardcoded root desc).
- [ ] Run script, commit generated `.md` files.
- [ ] Delete `scripts/seed-vault.mjs` after, or keep behind npm script `seed:vault`.

### 2. Data transform layer (build-time, no fs)
- [ ] `src/vault/loader.js`:
  - [ ] `import.meta.glob('/vault/**/*.md', { as: 'raw', eager: true })`.
  - [ ] For each file, parse with `gray-matter` → `{data, content}`.
  - [ ] Resolve `[[wiki-link]]` → slug.
- [ ] `src/vault/transform.js`:
  - [ ] Build `NODES[]`: `{id, label, level, parent, desc}`.
  - [ ] Build `CROSS[]`: flatten `cross_links` from every node.
  - [ ] Build `L1S` map from L1 nodes' `domain_color` frontmatter.
  - [ ] Build `L1_IDS` from L1 nodes in insertion order.
  - [ ] Synthesize root node (`id: "root", level: 0`) from `_meta/PROJECT.md`.
  - [ ] Validate: every `parent` resolves, every cross_link target exists. Throw on break.
- [ ] Export `loadVault(): {NODES, CROSS, L1S, L1_IDS, ROOT}`. Memoize.

### 3. Refactor `tech-drawing-v5.jsx`
- [ ] Split into files under `src/components/`:
  - [ ] `ThreePanel.jsx`
  - [ ] `FrontElevation.jsx`
  - [ ] `LevelSlice.jsx`
  - [ ] `DetailPanel.jsx`
  - [ ] `TechDraw.jsx` (default export, was `TechDrawFinal`)
- [ ] Move helpers (`anc`, `sty`, `isRel`, `compute3D`) → `src/vault/graph.js`. Accept `NODES/CROSS/L1S` as args instead of closing over module-level consts.
- [ ] In `TechDraw.jsx`:
  - [ ] Call `loadVault()` once; pass down via props or React context.
  - [ ] Compute `POS3D` inside component with `useMemo`.
- [ ] Verify visual parity with current `tech-drawing-v5.jsx`. Screenshot diff.

### 4. Filter state + UI
- [ ] `src/hooks/useFilters.js`:
  - [ ] State: `{domains: Set<L1id>, levels: Set<1|2|3>, search: string}`.
  - [ ] Phase 1 scope: domains, levels, search. Skip tags/confidence/source.
  - [ ] Return `{filters, setFilter, reset, visibleNodes, visibleCross}`.
  - [ ] `visibleNodes` = nodes passing all filter predicates.
  - [ ] `visibleCross` = cross-links where both endpoints visible.
  - [ ] Cascade: if L2 hidden by domain filter, its L3 children auto-hidden.
  - [ ] Search: case-insensitive substring on `label + desc`.
- [ ] `src/components/FilterBar.jsx`:
  - [ ] Row above 4-panel grid.
  - [ ] Domain chips (6 buttons, color from `L1S`, toggle filled/outline).
  - [ ] Level toggles (L1/L2/L3 pills).
  - [ ] Search input (debounced 150ms).
  - [ ] Reset button, visible only when filters active.
  - [ ] Active filter count badge.
- [ ] Wire `visibleNodes/visibleCross` into all 4 panels as props.

### 5. Panel updates for filtering
- [ ] **ThreePanel**: pre-build full scene once; toggle `mesh.visible` + `line.visible` on filter change. Do NOT rebuild scene (too expensive). Keep existing selection-opacity logic layered on top.
- [ ] **FrontElevation**: add `visibleNodes` to `pts` `useMemo` deps. Skip rendering hidden nodes/edges.
- [ ] **LevelSlice**: filter `levelNodes` by `visibleNodes`.
- [ ] **DetailPanel**: if `selected` becomes filtered out, clear selection (effect in parent).

### 6. Smoke test
- [ ] All 52 nodes render in 3D, elevation, slice.
- [ ] Clicking any node populates DetailPanel (desc, hierarchy, children, cross-links).
- [ ] Toggle one domain chip → nodes + hierarchy lines + cross-links hide.
- [ ] Toggle L3 off → only L1+L2 visible across panels.
- [ ] Search "memory" → highlights/keeps only matching nodes.
- [ ] Reset restores full graph.
- [ ] Dark mode still works.

---

## Out of scope (Phase 2)

- Runtime filesystem loader (File System Access API / Electron fs).
- `sources[]`, provenance edges, source-driven filter.
- `tags`, `confidence`, `updated_at` metadata + filters.
- Gap analysis view (`graph_find_gaps`).
- Timeline / graph-growth animation.
- Ingest UI.
- Write-back from UI to vault files.

---

## File layout after Phase 1

```
.
├── vault/                        # generated, committed
│   ├── _meta/PROJECT.md
│   ├── _index/*.md
│   ├── concepts/*.md
│   └── details/*.md
├── src/
│   ├── vault/
│   │   ├── loader.js
│   │   ├── transform.js
│   │   └── graph.js              # anc/sty/isRel/compute3D
│   ├── hooks/
│   │   └── useFilters.js
│   ├── components/
│   │   ├── FilterBar.jsx
│   │   ├── ThreePanel.jsx
│   │   ├── FrontElevation.jsx
│   │   ├── LevelSlice.jsx
│   │   └── DetailPanel.jsx
│   └── TechDraw.jsx
├── scripts/seed-vault.mjs        # optional, kept behind npm script
├── tech-drawing-v5.jsx           # old, delete after parity check
├── jarvis-data-model.md
└── IMPLEMENTATION.md
```

---

## Risks / open questions

- **Build tool confirmed?** Plan assumes Vite. If CRA/Next/other, adjust glob import.
- **Deploy target?** Static bundle (vault embedded at build) vs. dynamic (Phase 2).
- **Wiki-link collisions.** Two nodes can't share a label after slugging. Loader must error on collision.
- **Three.js scene rebuild** on filter change is expensive — stick to visibility toggle.
- **Cross-link deduplication.** If both endpoints declare the link, dedupe in `transform.js`.
