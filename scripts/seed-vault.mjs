import fs from "node:fs";
import path from "node:path";

const projectRoot = process.cwd();
const sourcePath = path.join(projectRoot, "tech-drawing-v5.jsx");
const vaultRoot = path.join(projectRoot, "vault");

const source = fs.readFileSync(sourcePath, "utf8");

function extract(name, nextMarker) {
  const start = source.indexOf(`const ${name} = `);
  if (start === -1) throw new Error(`Missing ${name}`);
  const from = start + `const ${name} = `.length;
  const end = source.indexOf(nextMarker, from);
  if (end === -1) throw new Error(`Missing end marker for ${name}`);
  return source.slice(from, end).trim().replace(/;$/, "");
}

const nodes = eval(`(${extract("NODES", "\n\nconst CROSS =")})`);
const cross = eval(`(${extract("CROSS", "\n\nconst L1_IDS =")})`);
const l1Ids = eval(`(${extract("L1_IDS", "\nconst L1S =")})`);
const l1s = eval(`(${extract("L1S", "\n\nfunction anc")})`);

const slugMap = new Map(
  nodes.map((node) => [node.id, node.label.replace(/[^A-Za-z0-9]+/g, "_")]),
);

function wikiLink(id) {
  return `[[${slugMap.get(id)}]]`;
}

function yamlString(value) {
  return JSON.stringify(value);
}

function yamlList(items, indent = "") {
  return items.map((item) => `${indent}- ${item}`).join("\n");
}

function writeFile(relativePath, content) {
  const target = path.join(vaultRoot, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, `${content.trimEnd()}\n`);
}

fs.rmSync(vaultRoot, { recursive: true, force: true });

const rootNode = nodes.find((node) => node.id === "root");
if (!rootNode) {
  throw new Error("Root node is required");
}

writeFile(
  "_meta/PROJECT.md",
  `---
type: project
name: ${yamlString(rootNode.label)}
description: ${yamlString(rootNode.desc)}
---

# ${rootNode.label}

${rootNode.desc}
`,
);

const nodesWithoutRoot = nodes.filter((node) => node.level > 0);

nodesWithoutRoot.forEach((node, index) => {
  const childIds = nodesWithoutRoot
    .filter((candidate) => candidate.parent === node.id)
    .map((candidate) => candidate.id);
  const crossLinks = cross.filter((edge) => edge.from === node.id);
  const slug = slugMap.get(node.id);
  const dir = node.level === 1 ? "_index" : node.level === 2 ? "concepts" : "details";

  const frontmatter = [
    "---",
    `type: ${node.level === 1 ? "index" : node.level === 2 ? "concept" : "detail"}`,
    `level: ${node.level}`,
    `name: ${yamlString(node.label)}`,
    `order: ${index + 1}`,
    `description: ${yamlString(node.desc)}`,
  ];

  if (node.parent && node.parent !== "root") {
    frontmatter.push(`parent: ${yamlString(wikiLink(node.parent))}`);
  } else if (node.parent === "root") {
    frontmatter.push(`parent: ${yamlString("[[root]]")}`);
  }

  if (childIds.length) {
    frontmatter.push("children:");
    frontmatter.push(yamlList(childIds.map((id) => yamlString(wikiLink(id))), "  "));
  }

  if (crossLinks.length) {
    frontmatter.push("cross_links:");
    crossLinks.forEach((edge) => {
      frontmatter.push("  - target: " + yamlString(wikiLink(edge.to)));
      frontmatter.push("    label: " + yamlString(edge.label));
    });
  }

  if (node.level === 1) {
    const color = l1s[node.id];
    frontmatter.push("domain_color:");
    frontmatter.push(`  hex: ${yamlString(color.css)}`);
    frontmatter.push(`  light: ${yamlString(color.light)}`);
    frontmatter.push(`  dark: ${yamlString(color.dark)}`);
    frontmatter.push(`  short_name: ${yamlString(color.name)}`);
    frontmatter.push(`  order_hint: ${l1Ids.indexOf(node.id) + 1}`);
  }

  frontmatter.push("---", "", `# ${node.label}`, "", node.desc);

  writeFile(`${dir}/${slug}.md`, frontmatter.join("\n"));
});

console.log(`Seeded vault with ${nodesWithoutRoot.length} notes and ${cross.length} cross-links.`);
