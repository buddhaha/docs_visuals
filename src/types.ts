export type Level = 0 | 1 | 2 | 3;

export interface NodeRecord {
  id: string;
  label: string;
  level: Level;
  parent: string | null;
  desc: string;
}

export interface CrossLink {
  from: string;
  to: string;
  label: string;
}

export interface DomainColor {
  hex: number;
  css: string;
  light: string;
  dark: string;
  name: string;
}

export interface GraphData {
  nodes: NodeRecord[];
  cross: CrossLink[];
  l1Ids: string[];
  l1s: Record<string, DomainColor>;
  root: NodeRecord;
  projectName: string;
}
