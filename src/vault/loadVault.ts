import type { CrossLink, DomainColor, GraphData, NodeRecord } from "../types";

interface FrontmatterCrossLink {
  target: string;
  label: string;
}

interface FrontmatterDomainColor {
  hex: string;
  light: string;
  dark: string;
  short_name: string;
}

interface FrontmatterData {
  type?: "project" | "index" | "concept" | "detail";
  level?: 1 | 2 | 3;
  name?: string;
  parent?: string;
  description?: string;
  children?: string[];
  cross_links?: FrontmatterCrossLink[];
  domain_color?: FrontmatterDomainColor;
  order?: number;
}

interface ParsedDoc {
  id: string;
  path: string;
  data: FrontmatterData;
  content: string;
}

let cache: GraphData | null = null;

function parseWikiLink(value: string | undefined) {
  if (!value) return null;
  const match = value.match(/\[\[([^\]]+)\]\]/);
  return match ? match[1] : null;
}

function parseHexColor(hex: string) {
  return Number.parseInt(hex.replace("#", ""), 16);
}

function cleanBody(body: string) {
  return body
    .replace(/^# .*\n+/, "")
    .trim();
}

function parseScalar(value: string) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  if (/^-?\d+$/.test(trimmed)) {
    return Number.parseInt(trimmed, 10);
  }

  return trimmed;
}

function parseFrontmatter(raw: string): { data: FrontmatterData; content: string } {
  if (!raw.startsWith("---\n")) {
    return { data: {}, content: raw };
  }

  const end = raw.indexOf("\n---\n", 4);
  if (end === -1) {
    return { data: {}, content: raw };
  }

  const frontmatter = raw.slice(4, end);
  const content = raw.slice(end + 5);
  const lines = frontmatter.split("\n");
  const data: Record<string, unknown> = {};

  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const topLevel = line.match(/^([A-Za-z_][A-Za-z0-9_]*):(?:\s(.*))?$/);
    if (!topLevel) {
      index += 1;
      continue;
    }

    const [, key, inlineValue] = topLevel;

    if (inlineValue && inlineValue.length > 0) {
      data[key] = parseScalar(inlineValue);
      index += 1;
      continue;
    }

    const nextLine = lines[index + 1] ?? "";

    if (nextLine.startsWith("  - ")) {
      const items: Array<string | Record<string, string>> = [];
      index += 1;

      while (index < lines.length && lines[index].startsWith("  - ")) {
        const first = lines[index].slice(4);
        const objectMatch = first.match(/^([A-Za-z_][A-Za-z0-9_]*):\s(.*)$/);

        if (!objectMatch) {
          items.push(parseScalar(first) as string);
          index += 1;
          continue;
        }

        const objectItem: Record<string, string> = {
          [objectMatch[1]]: String(parseScalar(objectMatch[2])),
        };
        index += 1;

        while (index < lines.length && lines[index].startsWith("    ")) {
          const nested = lines[index].trim().match(/^([A-Za-z_][A-Za-z0-9_]*):\s(.*)$/);
          if (nested) {
            objectItem[nested[1]] = String(parseScalar(nested[2]));
          }
          index += 1;
        }

        items.push(objectItem);
      }

      data[key] = items;
      continue;
    }

    if (nextLine.startsWith("  ")) {
      const objectValue: Record<string, string | number> = {};
      index += 1;

      while (index < lines.length && lines[index].startsWith("  ")) {
        const nested = lines[index].trim().match(/^([A-Za-z_][A-Za-z0-9_]*):\s(.*)$/);
        if (nested) {
          objectValue[nested[1]] = parseScalar(nested[2]) as string | number;
        }
        index += 1;
      }

      data[key] = objectValue;
      continue;
    }

    data[key] = "";
    index += 1;
  }

  return {
    data: data as FrontmatterData,
    content,
  };
}

function toNode(doc: ParsedDoc): NodeRecord {
  return {
    id: doc.id,
    label: doc.data.name ?? doc.id,
    level: doc.data.level ?? 3,
    parent: parseWikiLink(doc.data.parent),
    desc: doc.data.description ?? cleanBody(doc.content),
  };
}

function loadDocs() {
  const docs = import.meta.glob("../../vault/**/*.md", {
    eager: true,
    query: "?raw",
    import: "default",
  }) as Record<string, string>;

  return Object.entries(docs)
    .map(([path, raw]) => {
      const parsed = parseFrontmatter(raw);
      const id = path.split("/").pop()?.replace(/\.md$/, "");
      if (!id) throw new Error(`Unable to derive id from ${path}`);
      return {
        id,
        path,
        data: parsed.data as FrontmatterData,
        content: parsed.content,
      };
    })
    .sort((a, b) => {
      const orderA = a.data.order ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.data.order ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.path.localeCompare(b.path);
    });
}

export function loadVault(): GraphData {
  if (cache) return cache;

  const docs = loadDocs();
  const projectDoc = docs.find((doc) => doc.path.endsWith("/_meta/PROJECT.md"));
  if (!projectDoc) {
    throw new Error("vault/_meta/PROJECT.md is required");
  }

  const nodeDocs = docs.filter((doc) => doc.data.type && doc.data.type !== "project");
  const nodes = nodeDocs.map(toNode);
  const nodeIds = new Set(nodes.map((node) => node.id));

  const root: NodeRecord = {
    id: "root",
    label: projectDoc.data.name ?? "Project",
    level: 0,
    parent: null,
    desc: projectDoc.data.description ?? cleanBody(projectDoc.content),
  };

  const fullNodes = [root, ...nodes];

  const cross: CrossLink[] = [];
  const l1s: Record<string, DomainColor> = {};
  const l1Ids: string[] = [];

  nodeDocs.forEach((doc) => {
    if (doc.data.level === 1) {
      l1Ids.push(doc.id);

      if (doc.data.domain_color) {
        l1s[doc.id] = {
          hex: parseHexColor(doc.data.domain_color.hex),
          css: doc.data.domain_color.hex,
          light: doc.data.domain_color.light,
          dark: doc.data.domain_color.dark,
          name: doc.data.domain_color.short_name,
        };
      }
    }

    (doc.data.cross_links ?? []).forEach((link) => {
      const target = parseWikiLink(link.target);
      if (!target) {
        throw new Error(`Invalid cross-link target in ${doc.path}`);
      }

      cross.push({
        from: doc.id,
        to: target,
        label: link.label,
      });
    });
  });

  fullNodes.forEach((node) => {
    if (node.level === 0) return;
    if (!node.parent) {
      throw new Error(`Node ${node.id} is missing a parent`);
    }
    if (!new Set([...nodeIds, "root"]).has(node.parent)) {
      throw new Error(`Node ${node.id} points to missing parent ${node.parent}`);
    }
  });

  cross.forEach((edge) => {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
      throw new Error(`Cross-link ${edge.from} -> ${edge.to} points to a missing node`);
    }
  });

  cache = {
    nodes: fullNodes,
    cross,
    l1Ids,
    l1s,
    root,
    projectName: root.label,
  };

  return cache;
}
