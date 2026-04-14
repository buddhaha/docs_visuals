# Jarvis Vault Visualizer

Phase A static app for visualizing a markdown-driven knowledge graph.

The app loads markdown notes from `vault/` at build time, transforms them into graph data, and renders the graph in React with Three.js.

## Requirements

- Node.js 20+ recommended
- npm 10+

Optional:

- Docker
- Docker Compose

## Project Layout

- `vault/` committed markdown graph content
- `scripts/seed-vault.mjs` one-shot generator from the legacy `tech-drawing-v5.jsx` data
- `src/vault/loadVault.ts` build-time markdown loader
- `src/components/TechDraw.tsx` graph UI

## Run Manually

Install dependencies:

```bash
npm install
```

If you want to regenerate the markdown vault from the legacy hardcoded graph:

```bash
npm run seed:vault
```

Start the local dev server:

```bash
npm run dev
```

Vite will print a local URL, typically:

```txt
http://localhost:5173/
```

## Production Build

Create a production build:

```bash
npm run build
```

Preview the built app locally:

```bash
npm run preview
```

## Run With Docker

Build and start the app with Docker Compose:

```bash
docker compose up --build
```

Then open:

```txt
http://localhost:4173/
```

Stop it with:

```bash
docker compose down
```

## Notes

- The current Docker setup runs `vite preview` against the production build.
- The app is static in Phase A. There is no backend, database, or runtime filesystem access.
- If you change markdown files under `vault/`, rerun the dev server or rebuild so Vite picks up the updated content.
- The generated `dist/` directory is only needed for build output and can be regenerated with `npm run build`.
