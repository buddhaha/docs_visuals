# Jarvis: Data Model
## Project-scoped vaults with raw → processed → concept pipeline

---

## Why separate vaults per project

| Concern | One huge KG | Vault per project (recommended) |
|---------|-------------|-------------------------------|
| Agent context | Must reason across everything — slow, expensive, noisy | Focused on one domain — fast, cheap, relevant |
| Permissions | Complex: concept-level RBAC needed from Day 1 | Simple: share a project = share a vault |
| Deduplication | "Procedural memory" in AI research ≠ "procedural memory" in HR training | No cross-project collision |
| Visualization | Unreadable at scale | Each project has a navigable graph |
| Onboarding | New user sees overwhelming graph | New user sees their project's scope |
| MVP complexity | High — cross-project linking, global ontology, multi-scope agent | Low — each vault is self-contained |
| Export | Must filter to relevant subset | Export = copy the vault folder |

### What you lose (and how to solve it later)

Cross-project knowledge reuse: "I learned about temporal reasoning
in Project A, I want to reference it in Project B."

**V2 solution: Reference library pattern**

```
projects/
├── project-alpha/        # Project vault
│   ├── _index/
│   ├── concepts/
│   └── ...
├── project-beta/         # Another project vault
│   ├── _index/
│   ├── concepts/
│   └── ...
└── _library/             # Shared reference library
    ├── _index/
    ├── concepts/
    └── details/
```

A project can "import" a concept from the library:

```yaml
---
type: reference
source_library: _library
source_concept: "Temporal Reasoning"
local_notes: "In this project, temporal reasoning applies to..."
---
```

This is a V2 feature. For MVP, each project is fully independent.

---

## The document lifecycle

Every piece of knowledge flows through four stages:

```
RAW → PROCESSED → CONCEPTS → GRAPH
```

```
┌─────────┐    ┌──────────────┐    ┌─────────────┐    ┌──────────┐
│   RAW   │    │  PROCESSED   │    │  CONCEPTS   │    │  GRAPH   │
│         │    │              │    │             │    │          │
│ Original│───▶│ Extracted to │───▶│ Individual  │───▶│ Linked   │
│ file as │    │ clean MD     │    │ concept     │    │ nodes +  │
│ uploaded│    │ with images  │    │ notes with  │    │ edges    │
│         │    │ and tables   │    │ frontmatter │    │          │
└─────────┘    └──────────────┘    └─────────────┘    └──────────┘
  PDF, URL,      Readable,           One file per      [[wiki-links]]
  audio,         chunked,            concept,          hierarchy +
  image,         structured          placed in L1/     cross-branch
  transcript     markdown            L2/L3 hierarchy   connections
```

Each stage is stored in the vault. Nothing is thrown away.
You can always trace a concept back to its source.

---

## Vault structure (complete)

```
project-alpha/
│
├── raw/                              # Stage 1: Original documents
│   ├── papers/
│   │   ├── cognee-2025.pdf
│   │   └── graphiti-architecture.pdf
│   ├── urls/
│   │   └── notebooklm-mind-maps.url  # Bookmark file with URL + fetch date
│   ├── transcripts/
│   │   └── meeting-2026-04-10.md
│   └── images/
│       └── architecture-whiteboard.png
│
├── processed/                        # Stage 2: Extracted markdown
│   ├── cognee-2025.md                # Full document converted to clean MD
│   ├── graphiti-architecture.md
│   ├── notebooklm-mind-maps.md       # Web page → markdown
│   └── meeting-2026-04-10.md         # Already MD, copied as-is
│
├── _index/                           # Stage 3-4: L1 domain nodes
│   ├── AI_Memory_Systems.md
│   ├── Knowledge_Graphs.md
│   └── Visualization.md
│
├── concepts/                         # Stage 3-4: L2 concept nodes
│   ├── Agentic_Memory.md
│   ├── Temporal_Reasoning.md
│   ├── Entity_Extraction.md
│   ├── Mind_Mapping.md
│   └── Community_Detection.md
│
├── details/                          # Stage 3-4: L3 specific nodes
│   ├── Procedural_Memory.md
│   ├── Bi_temporal_Model.md
│   ├── GLiNER.md
│   ├── Leiden_Algorithm.md
│   ├── Concept_Extraction.md
│   └── NotebookLM.md
│
├── assets/                           # Extracted images, tables, diagrams
│   ├── cognee-2025/
│   │   ├── fig1-architecture.png
│   │   └── table2-benchmarks.png
│   └── graphiti-architecture/
│       └── fig1-temporal-model.png
│
├── _meta/
│   ├── PROJECT.md                    # Project description and scope
│   ├── ONTOLOGY.md                   # Current L1/L2/L3 skeleton
│   ├── INGEST_LOG.md                 # What was processed, when, results
│   └── config.json                   # Adapter config, LLM settings
│
└── .jarvis/
    ├── index.sqlite                  # Search index (auto-generated)
    └── embeddings/                   # Cached embeddings
```

---

## Note schemas (frontmatter + content)

### Raw document note (minimal — just tracks the file)

```markdown
---
type: raw
format: pdf                  # pdf | url | transcript | image | markdown
original_path: raw/papers/cognee-2025.pdf
source_url: "https://arxiv.org/abs/..."   # if applicable
title: "Optimizing Knowledge Graphs for LLM Reasoning"
authors: ["Markovic V.", "Obradovic L."]
date: 2025-05-15
fetched_at: 2026-04-12
status: ingested             # pending | ingested | failed | skipped
---

# Optimizing Knowledge Graphs for LLM Reasoning

Original document: [[raw/papers/cognee-2025.pdf]]
Processed version: [[processed/cognee-2025]]

## Ingestion notes

Ingested on 2026-04-12. Extracted 8 concepts, created 3 new notes,
updated 5 existing.
```

### Processed document note

```markdown
---
type: processed
source: "[[raw/papers/cognee-2025.pdf]]"
title: "Optimizing Knowledge Graphs for LLM Reasoning"
authors: ["Markovic V.", "Obradovic L."]
date: 2025-05-15
word_count: 4200
chunks: 6
concepts_extracted:
  - "[[Agentic_Memory]]"
  - "[[Ontology_Design]]"
  - "[[Concept_Extraction]]"
processed_at: 2026-04-12
processed_by: claude-sonnet-4-6
---

# Optimizing Knowledge Graphs for LLM Reasoning

> Source: [[raw/papers/cognee-2025.pdf]]

## Abstract

[Clean markdown version of the abstract]

## 1. Introduction

[Clean markdown, with images referenced from assets/]

![Architecture overview](../assets/cognee-2025/fig1-architecture.png)

## 2. Related Work

[...]

## Key findings

| Method | Accuracy | Latency |
|--------|----------|---------|
| Cognee | 89% | 120ms |
| Baseline RAG | 64% | 85ms |

[Table extracted and preserved in markdown]
```

### L1 index note (domain)

```markdown
---
type: index
level: 1
name: AI Memory Systems
description: "How AI agents persist, retrieve, and reason over information across sessions."
children:
  - "[[Agentic_Memory]]"
  - "[[Episodic_Memory]]"
  - "[[Semantic_Memory]]"
  - "[[Temporal_Reasoning]]"
cross_links:
  - target: "[[Tool_Use]]"
    label: "memory accessed via tools"
  - target: "[[Personal_KM]]"
    label: "human memory patterns inspire agent memory"
node_count: 12                # Total nodes in this branch
depth: 3                      # Deepest level reached
created_at: 2026-04-12
updated_at: 2026-04-14
---

# AI Memory Systems

How AI agents persist, retrieve, and reason over information
across sessions. Covers episodic, semantic, and agentic memory
patterns.

## Subtopics

- [[Agentic_Memory]] — memory agents actively manage
- [[Episodic_Memory]] — recording past interactions
- [[Semantic_Memory]] — extracted facts and preferences
- [[Temporal_Reasoning]] — tracking how facts evolve

## Cross-branch connections

- [[Tool_Use]] — agents access memory via tool calls
- [[Personal_KM]] — human PKM patterns (Obsidian, Logseq) inspire agent memory design

## Sources

- [[processed/cognee-2025]] — Cognee's memory architecture
- [[processed/graphiti-architecture]] — Graphiti's temporal approach
```

### L2 concept note

```markdown
---
type: concept
level: 2
name: Agentic Memory
parent: "[[AI_Memory_Systems]]"
description: "Memory that agents actively manage — storing, updating, and curating their own knowledge through explicit tool calls."
children:
  - "[[Procedural_Memory]]"
  - "[[Core_Memory]]"
  - "[[Archival_Storage]]"
cross_links:
  - target: "[[Tool_Use]]"
    label: "memory accessed via tool calls"
    direction: outgoing
  - target: "[[MCP_Servers]]"
    label: "MCP exposes memory to external agents"
    direction: outgoing
sources:
  - ref: "[[processed/cognee-2025]]"
    extract: "Cognee's design emulates human cognition by structuring data into interconnected knowledge graphs."
  - ref: "[[processed/graphiti-architecture]]"
    extract: "Graphiti's context graph tracks how facts change over time."
tags: [memory, agents, core]
confidence: high
created_at: 2026-04-12
updated_at: 2026-04-14
---

# Agentic Memory

Memory that agents actively manage — storing, updating, and
curating their own knowledge through explicit tool calls.
Unlike passive retrieval (vector RAG), agentic memory means
the agent decides what to remember, when to forget, and how
to organize its knowledge.

## Key ideas

The MemGPT/Letta pattern treats memory like an operating system:
core memory (always in-context, like RAM), archival memory
(searchable external store, like disk), and recall memory
(conversation history). The agent uses tool calls to move
information between tiers.

Cognee takes a different approach — ontology-driven knowledge
graphs where the structure itself carries meaning.

## Subtopics

- [[Procedural_Memory]] — learned skills and patterns
- [[Core_Memory]] — always-in-context blocks (persona, goals)
- [[Archival_Storage]] — external searchable overflow

## Relationships

- Parent: [[AI_Memory_Systems]]
- [[Tool_Use]] — agents access memory via explicit tool calls
- [[MCP_Servers]] — MCP protocol exposes memory to external agents
- [[Concept_Extraction]] — procedural memory learns from extraction outputs
```

### L3 detail note

```markdown
---
type: detail
level: 3
name: Procedural Memory
parent: "[[Agentic_Memory]]"
description: "Learned patterns and skills agents reuse — SKILL.md files, distilled workflows, cached reasoning strategies."
cross_links:
  - target: "[[Concept_Extraction]]"
    label: "extraction feeds skill learning"
    direction: outgoing
  - target: "[[Chain_of_Thought]]"
    label: "CoT traces become procedural patterns"
    direction: incoming
sources:
  - ref: "[[processed/cognee-2025]]"
    extract: "Self-improving skills for AI agents transform static instructions into evolving components."
implementations:
  - name: Cognee SKILL.md
    url: "https://github.com/topoteretes/cognee"
  - name: Letta procedural memory
    url: "https://docs.letta.com"
tags: [memory, skills, learning]
confidence: high
created_at: 2026-04-12
updated_at: 2026-04-14
---

# Procedural Memory

Learned patterns and skills that agents reuse across sessions.
Unlike episodic memory (what happened) or semantic memory
(what I know), procedural memory captures how to do things.

## How it works

The agent encounters a task, solves it through reasoning, and
then distills the successful approach into a reusable pattern.
Next time a similar task appears, the agent can skip the
reasoning and apply the cached pattern directly.

## Implementations

- **Cognee SKILL.md** — static skill files that the agent reads
  and follows. Can be updated based on feedback.
- **Letta procedural memory** — agents rewrite their own
  system instructions based on learned patterns.

## Relationships

- Parent: [[Agentic_Memory]]
- [[Concept_Extraction]] — extraction outputs become the raw
  material that skills learn from
- [[Chain_of_Thought]] — successful CoT traces get distilled
  into procedural patterns
```

---

## How the pieces link together

```
                    ┌─────────────────┐
                    │    PROJECT.md   │
                    │   (scope, goals)│
                    └────────┬────────┘
                             │ defines scope for
                    ┌────────▼────────┐
                    │  ONTOLOGY.md    │
                    │  L1/L2/L3       │
                    │  skeleton       │
                    └────────┬────────┘
                             │ guides extraction
    ┌────────────┐  ┌────────▼────────┐  ┌────────────┐
    │  raw/      │──│   processed/    │──│  concepts/  │
    │  (original │  │   (clean MD     │  │  details/   │
    │   files)   │  │    + images)    │  │  _index/    │
    └────────────┘  └─────────────────┘  └──────┬─────┘
                                                │
                                    ┌───────────▼──────────┐
                                    │  [[wiki-links]]      │
                                    │  hierarchy edges     │
                                    │  cross-branch edges  │
                                    │  source backlinks    │
                                    └──────────────────────┘
                                                │
                                    ┌───────────▼──────────┐
                                    │  .jarvis/index.sqlite│
                                    │  embeddings + FTS    │
                                    │  (auto-generated)    │
                                    └──────────────────────┘
```

Every concept traces back to a processed document.
Every processed document traces back to a raw file.
Nothing is created without provenance.

---

## Adapter interface: how this maps to the data model

### ConceptStore operations on this structure

```typescript
// get() reads a file from _index/, concepts/, or details/
// based on the concept's level
get(id: string): Promise<Concept> {
  // 1. Find .md file by id (filename-based lookup or index)
  // 2. Parse YAML frontmatter → Concept fields
  // 3. Parse markdown body → content field
  // 4. Return Concept object
}

// create() writes a new .md file
create(input: CreateConceptInput): Promise<Concept> {
  // 1. Determine folder: level 1 → _index/, 2 → concepts/, 3 → details/
  // 2. Generate filename from name (slugify)
  // 3. Render frontmatter from input fields
  // 4. Render markdown body from template
  // 5. Write file
  // 6. Update parent's children list in frontmatter
  // 7. Index in SQLite
}
```

### SourceStore operations

```typescript
// Sources have a two-step lifecycle:
// 1. storeRaw() — save the original file to raw/
// 2. storeProcessed() — save the extracted markdown to processed/

storeRaw(file: Buffer, metadata: SourceMetadata): Promise<RawSource> {
  // 1. Save file to raw/{subdir}/{filename}
  // 2. Create raw note with metadata frontmatter
  // 3. Return reference
}

storeProcessed(rawId: string, markdown: string, assets: Asset[]): Promise<ProcessedSource> {
  // 1. Save markdown to processed/{name}.md
  // 2. Save assets to assets/{name}/
  // 3. Update raw note with status: ingested, link to processed
  // 4. Return reference
}

// Link a concept back to its source
linkConceptToSource(conceptId: string, sourceId: string, extract: string): Promise<void> {
  // 1. Add source reference to concept's frontmatter
  // 2. Add concept backlink to source's frontmatter
}
```

---

## Project management: the PROJECT.md file

Each vault starts with a project definition that scopes the agent's work.

```markdown
---
type: project
name: "AI Knowledge Infrastructure Research"
description: "Exploring graph-based knowledge management frameworks, memory systems, and visualization approaches for AI agents."
scope:
  - AI agent memory architectures
  - Knowledge graph construction and retrieval
  - Visualization of multi-level concept hierarchies
  - Integration with personal knowledge management tools
out_of_scope:
  - General-purpose LLM fine-tuning
  - Hardware infrastructure
  - Non-AI knowledge management (traditional wikis)
created_at: 2026-04-10
owner: "peter"
---

# AI Knowledge Infrastructure Research

## Goal

Build a comprehensive understanding of how AI agents can
maintain persistent, structured knowledge — comparing frameworks,
identifying gaps, and prototyping solutions.

## Key questions

- How do Cognee, Graphiti, and GraphRAG compare for concept extraction?
- Can mind map hierarchy + knowledge graph connections work together?
- What does a practical ingestion pipeline look like?
- How to visualize multi-level knowledge effectively?

## Current status

15 sources ingested, 42 concepts mapped across 6 L1 domains.
Strongest coverage in Memory Systems and Knowledge Graphs.
Infrastructure and Human-AI Collaboration branches are thin.
```

The agent reads PROJECT.md at the start of every session to
understand the scope. When ingesting a new document, it checks
whether the content falls within `scope` or `out_of_scope`.
This prevents the knowledge graph from growing in irrelevant
directions.

---

## Relationship types (edge taxonomy)

```yaml
# Hierarchy (tree structure)
hierarchy:
  parent_child:              # L1 → L2 → L3
    stored_as: "parent: [[X]]" in frontmatter
    visualized_as: solid line in elevation view

# Cross-links (non-hierarchical connections)
cross_links:
  related_to:                # General conceptual relationship
    stored_as: cross_links[].target in frontmatter
    example: "Agentic Memory ↔ Tool Use"
    
  depends_on:                # A requires B to function
    stored_as: cross_links[].label = "depends on"
    example: "Graph RAG depends on Entity Extraction"
    
  implemented_by:            # Abstract concept → concrete implementation
    stored_as: cross_links[].label = "implemented by"
    example: "Community Detection → Leiden Algorithm"
    
  alternative_to:            # Competing approaches
    stored_as: cross_links[].label = "alternative to"
    example: "GLiNER ↔ Relik"
    
  evolved_from:              # Historical progression
    stored_as: cross_links[].label = "evolved from"
    example: "Leiden → Louvain (evolved from)"
    
  inspires:                  # Influence across domains
    stored_as: cross_links[].label = "inspires"
    example: "Personal KM inspires Agentic Memory"

# Source links (provenance)
source:
  extracted_from:            # Concept ← Source document
    stored_as: sources[].ref in concept frontmatter
    stored_as: concepts_extracted[] in processed note frontmatter
    bidirectional: always
```

---

## How the agent uses this data model

### Scenario: "Ingest this new paper"

```
Agent reads: PROJECT.md (scope check)
Agent reads: ONTOLOGY.md (current hierarchy)
Agent receives: raw PDF file

1. Store raw: raw/papers/new-paper.pdf
   Create raw note with metadata

2. Process: LLM converts PDF → clean markdown
   Extract images → assets/new-paper/
   Store: processed/new-paper.md

3. Extract concepts: LLM reads processed markdown + ONTOLOGY.md
   Returns: [
     { name: "Validity Windows", level: 3, parent: "Temporal Reasoning",
       description: "...", cross_links: ["Bi-temporal Model"] }
   ]

4. For each concept:
   a. Search existing vault: graph_search("Validity Windows")
   b. If match found (>0.85 similarity): update existing note
   c. If no match: create new note in details/Validity_Windows.md

5. Build links:
   a. Add parent link: parent: "[[Temporal_Reasoning]]"
   b. Add cross-links: [[Bi_temporal_Model]]
   c. Add source backlink: sources: ["[[processed/new-paper]]"]
   d. Update parent note's children list

6. Update ONTOLOGY.md with new nodes
7. Update INGEST_LOG.md with processing record
8. Reindex in SQLite
```

### Scenario: "What's missing in my Retrieval branch?"

```
Agent reads: ONTOLOGY.md

Agent calls: graph_find_gaps(branch="Retrieval Systems")

Graph server:
  1. Get all concepts under Retrieval Systems
  2. Count depth: only 2 levels (L1 → L2), no L3 details
  3. Count cross-links: Graph RAG has many, Hybrid Retrieval has few
  4. Compare to other branches: Memory has 3 levels, 12 nodes
     Retrieval has 2 levels, 3 nodes

Returns:
  gaps: [
    { type: "shallow_branch", area: "Hybrid Retrieval",
      suggestion: "Add L3 details: RRF, RAPTOR, HippoRAG" },
    { type: "missing_links", area: "Vector RAG",
      suggestion: "Should link to Embedding Models in Infrastructure" },
    { type: "underrepresented", area: "Retrieval overall",
      suggestion: "3 nodes vs 12 in Memory — consider ingesting more retrieval papers" }
  ]

Agent suggests: "Your Retrieval branch is thin compared to Memory.
Want me to find and ingest papers on Hybrid RAG approaches?"
```
