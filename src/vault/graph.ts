import type { CrossLink, DomainColor, NodeRecord } from "../types";

const FALLBACK_STYLE: DomainColor = {
  hex: 0x888888,
  css: "#888888",
  light: "#eeeeee",
  dark: "#333333",
  name: "?",
};

export function findNode(nodes: NodeRecord[], id: string | null) {
  return id ? nodes.find((node) => node.id === id) ?? null : null;
}

export function anc(nodes: NodeRecord[], id: string) {
  let current = findNode(nodes, id);
  while (current && current.level > 1) {
    current = findNode(nodes, current.parent);
  }
  return current?.id === "root" ? null : current?.id ?? null;
}

export function sty(
  nodes: NodeRecord[],
  l1s: Record<string, DomainColor>,
  id: string,
) {
  const domainId = anc(nodes, id);
  return (domainId && l1s[domainId]) || FALLBACK_STYLE;
}

export function isRel(
  nodes: NodeRecord[],
  cross: CrossLink[],
  nodeId: string,
  selected: string | null,
) {
  if (!selected) return true;
  if (nodeId === selected) return true;

  const selectedNode = findNode(nodes, selected);
  const node = findNode(nodes, nodeId);

  if (selectedNode?.parent === nodeId || node?.parent === selected) {
    return true;
  }

  return cross.some(
    (edge) =>
      (edge.from === selected && edge.to === nodeId) ||
      (edge.to === selected && edge.from === nodeId),
  );
}

export function getConnectedNodeIds(
  nodes: NodeRecord[],
  cross: CrossLink[],
  selected: string | null,
) {
  const connected = new Set<string>();
  if (!selected) return connected;

  const visitDescendants = (nodeId: string) => {
    nodes
      .filter((node) => node.parent === nodeId)
      .forEach((child) => {
        if (connected.has(child.id)) return;
        connected.add(child.id);
        visitDescendants(child.id);
      });
  };

  connected.add(selected);

  let cursor = findNode(nodes, selected);
  while (cursor?.parent) {
    connected.add(cursor.parent);
    cursor = findNode(nodes, cursor.parent);
  }

  visitDescendants(selected);

  cross.forEach((edge) => {
    if (edge.from === selected) connected.add(edge.to);
    if (edge.to === selected) connected.add(edge.from);
  });

  Array.from(connected).forEach((nodeId) => {
    let current = findNode(nodes, nodeId);
    while (current?.parent) {
      connected.add(current.parent);
      current = findNode(nodes, current.parent);
    }
  });

  return connected;
}

export function compute3D(nodes: NodeRecord[], l1Ids: string[]) {
  const positions: Record<string, [number, number, number]> = {
    root: [0, 3, 0],
  };
  const radius = 6;

  l1Ids.forEach((id, index) => {
    const angle = (index / l1Ids.length) * Math.PI * 2 - Math.PI / 2;
    positions[id] = [Math.cos(angle) * radius, 0, Math.sin(angle) * radius];
  });

  l1Ids.forEach((l1Id, l1Index) => {
    const angle = (l1Index / l1Ids.length) * Math.PI * 2 - Math.PI / 2;
    const outward: [number, number, number] = [Math.cos(angle), 0, Math.sin(angle)];
    const perpendicular: [number, number, number] = [-outward[2], 0, outward[0]];
    const children = nodes.filter((node) => node.level === 2 && node.parent === l1Id);

    children.forEach((child, childIndex) => {
      const spread = children.length > 1 ? (childIndex / (children.length - 1) - 0.5) * 3 : 0;
      positions[child.id] = [
        positions[l1Id][0] + outward[0] * 4 + perpendicular[0] * spread,
        -1.8,
        positions[l1Id][2] + outward[2] * 4 + perpendicular[2] * spread,
      ];

      const details = nodes.filter((node) => node.level === 3 && node.parent === child.id);
      details.forEach((detail, detailIndex) => {
        const detailSpread =
          details.length > 1 ? (detailIndex / (details.length - 1) - 0.5) * 2 : 0;
        positions[detail.id] = [
          positions[child.id][0] + outward[0] * 2.8 + perpendicular[0] * detailSpread,
          -3.5,
          positions[child.id][2] + outward[2] * 2.8 + perpendicular[2] * detailSpread,
        ];
      });
    });
  });

  return positions;
}

export function vaultPathFor(node: NodeRecord) {
  if (node.level === 0) return "vault/_meta/PROJECT.md";
  if (node.level === 1) return `vault/_index/${node.id}.md`;
  if (node.level === 2) return `vault/concepts/${node.id}.md`;
  return `vault/details/${node.id}.md`;
}
