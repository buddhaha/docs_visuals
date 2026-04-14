import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import type { GraphData, NodeRecord } from "../types";
import {
  anc,
  compute3D,
  findNode,
  getConnectedNodeIds,
  isRel,
  sty,
  vaultPathFor,
} from "../vault/graph";

interface SharedProps {
  graph: GraphData;
  selected: string | null;
  onSelect: (id: string | null) => void;
  showCross: boolean;
  isDark: boolean;
}

function computeFrontLabelOffsets(
  nodes: NodeRecord[],
  pts: Record<string, { x: number; y: number }>,
) {
  const offsets: Record<string, number> = {};

  [1, 2, 3].forEach((level) => {
    const levelNodes = nodes
      .filter((node) => node.level === level && pts[node.id])
      .sort((a, b) => pts[a.id].x - pts[b.id].x);

    let cluster: NodeRecord[] = [];

    const flushCluster = () => {
      if (cluster.length === 0) return;

      cluster.forEach((node, index) => {
        const pattern = level === 1 ? [0, -12, 12] : level === 2 ? [0, -12, 12, -22, 22] : [0, -10, 10];
        offsets[node.id] = pattern[index % pattern.length];
      });

      cluster = [];
    };

    levelNodes.forEach((node, index) => {
      if (cluster.length === 0) {
        cluster.push(node);
        return;
      }

      const previous = cluster[cluster.length - 1];
      const minGap = level === 1 ? 62 : level === 2 ? 46 : 28;
      if (pts[node.id].x - pts[previous.id].x < minGap) {
        cluster.push(node);
      } else {
        flushCluster();
        cluster.push(node);
      }

      if (index === levelNodes.length - 1) {
        flushCluster();
      }
    });

    flushCluster();
  });

  return offsets;
}

function ThreePanel({ graph, selected, onSelect, showCross, isDark }: SharedProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const nodesM = useRef<Record<string, THREE.Mesh>>({});
  const labelsM = useRef<Record<string, THREE.Sprite>>({});
  const crossL = useRef<THREE.Line[]>([]);
  const hierarchyL = useRef<Record<string, THREE.Line>>({});
  const pos3D = useMemo(() => compute3D(graph.nodes, graph.l1Ids), [graph.l1Ids, graph.nodes]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    nodesM.current = {};
    labelsM.current = {};
    crossL.current = [];
    hierarchyL.current = {};

    const width = el.clientWidth;
    const height = el.clientHeight;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? 0x171714 : 0xfcfbf8);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 200);
    camera.position.set(16, 12, 16);
    camera.lookAt(0, -1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const directional = new THREE.DirectionalLight(0xffffff, 0.42);
    directional.position.set(8, 12, 8);
    scene.add(directional);

    const gridMaterial = new THREE.LineBasicMaterial({
      color: isDark ? 0x292926 : 0xe9e5dc,
      transparent: true,
      opacity: 0.55,
    });

    for (let i = -18; i <= 18; i += 3) {
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(i, -3.5, -18),
            new THREE.Vector3(i, -3.5, 18),
          ]),
          gridMaterial,
        ),
      );
      scene.add(
        new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-18, -3.5, i),
            new THREE.Vector3(18, -3.5, i),
          ]),
          gridMaterial,
        ),
      );
    }

    const hierarchyMaterial = new THREE.LineBasicMaterial({
      color: isDark ? 0x454542 : 0xbdb6aa,
      transparent: true,
      opacity: 0.35,
    });

    graph.nodes
      .filter((node) => node.parent && pos3D[node.parent] && pos3D[node.id])
      .forEach((node) => {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(...pos3D[node.parent as string]),
            new THREE.Vector3(...pos3D[node.id]),
          ]),
          hierarchyMaterial.clone(),
        );
        hierarchyL.current[node.id] = line;
        scene.add(line);
      });

    graph.cross.forEach((edge) => {
      const from = pos3D[edge.from];
      const to = pos3D[edge.to];
      if (!from || !to) return;

      const fromVector = new THREE.Vector3(...from);
      const toVector = new THREE.Vector3(...to);
      const midpoint = new THREE.Vector3().lerpVectors(fromVector, toVector, 0.5);
      midpoint.y += 2.2 + Math.random() * 1.2;

      const material = new THREE.LineBasicMaterial({
        color: 0x7f77dd,
        transparent: true,
        opacity: 0.12,
      });

      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(
          new THREE.QuadraticBezierCurve3(fromVector, midpoint, toVector).getPoints(20),
        ),
        material,
      );

      line.userData = { edge };
      crossL.current.push(line);
      scene.add(line);
    });

    graph.nodes.forEach((node) => {
      const position = pos3D[node.id];
      if (!position) return;

      const radius = node.level === 0 ? 0.4 : node.level === 1 ? 0.32 : node.level === 2 ? 0.2 : 0.14;
      const style = sty(graph.nodes, graph.l1s, node.id);
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 12, 12),
        new THREE.MeshPhongMaterial({
          color: node.level === 0 ? (isDark ? 0xaaaaaa : 0x444444) : style.hex,
          emissive: node.level === 0 ? 0x000000 : style.hex,
          emissiveIntensity: 0.1,
          shininess: 25,
        }),
      );

      mesh.position.set(...position);
      mesh.userData = { nodeId: node.id };
      nodesM.current[node.id] = mesh;
      scene.add(mesh);

      if (node.level <= 2) {
        const canvas = document.createElement("canvas");
        canvas.width = node.level <= 1 ? 384 : 320;
        canvas.height = node.level <= 1 ? 46 : 38;
        const context = canvas.getContext("2d");
        if (!context) return;

        context.font = `${node.level <= 1 ? 600 : 500} ${node.level <= 1 ? 28 : 22}px "IBM Plex Sans"`;
        context.fillStyle = isDark ? "#e2d8ca" : "#40362d";
        context.textAlign = "center";
        context.textBaseline = "middle";
        context.fillText(node.label, canvas.width / 2, canvas.height / 2);

        const texture = new THREE.CanvasTexture(canvas);
        texture.minFilter = THREE.LinearFilter;

        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }),
        );
        const scale = node.level <= 1 ? 4.3 : 3;
        sprite.scale.set(scale, scale * (canvas.height / canvas.width), 1);
        sprite.position.set(position[0], position[1] - radius - (node.level <= 1 ? 0.42 : 0.34), position[2]);
        labelsM.current[node.id] = sprite;
        scene.add(sprite);
      }
    });

    let orbiting = false;
    let previous = { x: 0, y: 0 };
    const spherical = new THREE.Spherical().setFromVector3(camera.position);
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const onDown = (event: MouseEvent | TouchEvent) => {
      orbiting = true;
      const point = "touches" in event ? event.touches[0] : event;
      previous = { x: point.clientX, y: point.clientY };
    };

    const onMove = (event: MouseEvent | TouchEvent) => {
      if (!orbiting) return;
      const point = "touches" in event ? event.touches[0] : event;
      spherical.theta -= (point.clientX - previous.x) * 0.005;
      spherical.phi = Math.max(0.3, Math.min(2.5, spherical.phi - (point.clientY - previous.y) * 0.005));
      camera.position.setFromSpherical(spherical);
      camera.lookAt(0, -1, 0);
      previous = { x: point.clientX, y: point.clientY };
    };

    const onUp = () => {
      orbiting = false;
    };

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      spherical.radius = Math.max(8, Math.min(40, spherical.radius + event.deltaY * 0.015));
      camera.position.setFromSpherical(spherical);
      camera.lookAt(0, -1, 0);
    };

    const onClick = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(Object.values(nodesM.current));
      if (hits.length) {
        onSelect(hits[0].object.userData.nodeId);
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener("mousedown", onDown);
    dom.addEventListener("mousemove", onMove);
    dom.addEventListener("mouseup", onUp);
    dom.addEventListener("mouseleave", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });
    dom.addEventListener("click", onClick);
    dom.addEventListener("touchstart", onDown, { passive: true });
    dom.addEventListener("touchmove", onMove, { passive: true });
    dom.addEventListener("touchend", onUp);

    let frame = 0;
    const render = () => {
      frame = requestAnimationFrame(render);
      Object.values(labelsM.current).forEach((sprite) => sprite.quaternion.copy(camera.quaternion));
      renderer.render(scene, camera);
    };
    render();

    const onResize = () => {
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    };

    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      if (el.contains(dom)) {
        el.removeChild(dom);
      }
    };
  }, [graph, isDark, onSelect, pos3D]);

  useEffect(() => {
    const connectedNodeIds = getConnectedNodeIds(graph.nodes, graph.cross, selected);

    graph.cross.forEach((edge, index) => {
      const line = crossL.current[index];
      if (!line) return;
      const active = selected
        ? connectedNodeIds.has(edge.from) || connectedNodeIds.has(edge.to)
        : false;
      line.visible = showCross;
      (line.material as THREE.LineBasicMaterial).opacity = showCross
        ? selected
          ? active
            ? edge.from === selected || edge.to === selected
              ? 0.72
              : 0.34
            : 0.03
          : 0.12
        : 0;
    });

    graph.nodes.forEach((node) => {
      const mesh = nodesM.current[node.id];
      const label = labelsM.current[node.id];
      const line = hierarchyL.current[node.id];
      const related = isRel(graph.nodes, graph.cross, node.id, selected);

      if (mesh) {
        const material = mesh.material as THREE.MeshPhongMaterial;
        material.transparent = true;
        material.opacity = related ? 1 : 0.1;
        mesh.scale.setScalar(node.id === selected ? 1.6 : 1);
      }

      if (label) {
        (label.material as THREE.SpriteMaterial).opacity = related ? 1 : 0.06;
      }

      if (line) {
        const parentId = node.parent;
        const lineActive =
          selected && parentId
            ? connectedNodeIds.has(node.id) && connectedNodeIds.has(parentId)
            : false;
        (line.material as THREE.LineBasicMaterial).opacity = selected
          ? lineActive
            ? node.id === selected || node.parent === selected
              ? 0.82
              : 0.58
            : 0.07
          : 0.22;
      }
    });
  }, [graph, selected, showCross]);

  return <div ref={ref} style={{ width: "100%", height: "100%", cursor: "grab" }} />;
}

function FrontElevation({ graph, selected, onSelect, showCross, isDark }: SharedProps) {
  const width = 520;
  const height = 380;
  const pad = 28;
  const levelY = { 0: pad + 10, 1: pad + 55, 2: pad + 155, 3: pad + 290 };
  const dim = isDark ? "#8d857a" : "#8f8170";
  const line = isDark ? "#3a352e" : "#e6ddd1";
  const fg = isDark ? "#e0d7ca" : "#2f281f";

  const pts = useMemo(() => {
    const points: Record<string, { x: number; y: number }> = {};
    points.root = { x: width / 2, y: levelY[0] };

    const l1 = graph.nodes.filter((node) => node.level === 1);
    const step = (width - pad * 2) / (l1.length + 1);
    l1.forEach((node, index) => {
      points[node.id] = { x: pad + step * (index + 1), y: levelY[1] };
    });

    graph.l1Ids.forEach((l1Id) => {
      const l2 = graph.nodes.filter((node) => node.level === 2 && node.parent === l1Id);
      const cx = points[l1Id]?.x ?? width / 2;
      const spread = Math.min(step * 0.9, l2.length * 18);
      l2.forEach((node, index) => {
        points[node.id] = {
          x: cx + (l2.length > 1 ? (index / (l2.length - 1) - 0.5) * spread : 0),
          y: levelY[2],
        };
      });

      l2.forEach((l2Node) => {
        const l3 = graph.nodes.filter((node) => node.level === 3 && node.parent === l2Node.id);
        const l2x = points[l2Node.id]?.x ?? width / 2;
        const l3Spread = Math.min(30, l3.length * 14);
        l3.forEach((node, index) => {
          points[node.id] = {
            x: l2x + (l3.length > 1 ? (index / (l3.length - 1) - 0.5) * l3Spread : 0),
            y: levelY[3],
          };
        });
      });
    });

    return points;
  }, [graph.l1Ids, graph.nodes]);

  const activeCross = useMemo(() => {
    if (!selected) return [];
    return graph.cross.filter((edge) => edge.from === selected || edge.to === selected);
  }, [graph.cross, selected]);

  const labelOffsets = useMemo(() => computeFrontLabelOffsets(graph.nodes, pts), [graph.nodes, pts]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "100%", display: "block" }}>
      {Object.entries(levelY).map(([level, y]) => (
        <g key={level}>
          <line x1={pad - 8} y1={y} x2={width - pad + 8} y2={y} stroke={line} strokeWidth="0.25" strokeDasharray="1 3" />
          <text x={6} y={y + 3} fontSize="7" fill={dim} fontFamily="'IBM Plex Mono', monospace">
            L{level}
          </text>
        </g>
      ))}

      {graph.nodes
        .filter((node) => node.parent && pts[node.parent] && pts[node.id])
        .map((node) => (
          <line
            key={`h-${node.id}`}
            x1={pts[node.parent as string].x}
            y1={pts[node.parent as string].y}
            x2={pts[node.id].x}
            y2={pts[node.id].y}
            stroke={sty(graph.nodes, graph.l1s, node.id).css}
            strokeWidth={0.4}
            opacity={selected ? (isRel(graph.nodes, graph.cross, node.id, selected) ? 0.62 : 0.08) : 0.28}
          />
        ))}

      {showCross &&
        !selected &&
        graph.cross.map((edge, index) => {
          const from = pts[edge.from];
          const to = pts[edge.to];
          if (!from || !to) return null;
          const arcY = Math.min(from.y, to.y) - 8 - (index % 7) * 3;

          return (
            <path
              key={`${edge.from}-${edge.to}-${index}`}
              d={`M${from.x},${from.y} C${from.x},${arcY} ${to.x},${arcY} ${to.x},${to.y}`}
              fill="none"
              stroke="#7F77DD"
              strokeWidth={0.25}
              strokeDasharray="1.5 1.5"
              opacity={0.1}
            />
          );
        })}

      {showCross &&
        activeCross.map((edge, index) => {
          const from = pts[edge.from];
          const to = pts[edge.to];
          if (!from || !to) return null;
          const arcY = Math.min(from.y, to.y) - 12 - index * 4;

          return (
            <g key={`active-${edge.from}-${edge.to}-${index}`}>
              <path
                d={`M${from.x},${from.y} C${from.x},${arcY} ${to.x},${arcY} ${to.x},${to.y}`}
                fill="none"
                stroke="#7F77DD"
                strokeWidth={1}
                opacity={0.5}
              />
              <text
                x={(from.x + to.x) / 2}
                y={arcY - 3}
                textAnchor="middle"
                fontSize="7"
                fill="#7F77DD"
                fontFamily="'IBM Plex Mono', monospace"
                opacity={0.82}
              >
                {edge.label}
              </text>
            </g>
          );
        })}

      {graph.nodes
        .filter((node) => pts[node.id])
        .map((node) => {
          const point = pts[node.id];
          const style = sty(graph.nodes, graph.l1s, node.id);
          const isSelected = selected === node.id;
          const radius = node.level === 0 ? 4 : node.level === 1 ? 3.5 : node.level === 2 ? 2.2 : 1.6;
          const related = isRel(graph.nodes, graph.cross, node.id, selected);
          const labelFontSize = node.level === 0 ? "8" : node.level === 1 ? "8" : node.level === 2 ? "7" : "6.5";
          const labelWeight = node.level <= 1 ? 500 : 400;
          const labelOpacity = selected ? (related ? 1 : 0.2) : node.level <= 2 ? 1 : 0.82;
          const labelColor = isSelected ? style.css : isDark ? "#d5ccbf" : "#4f4437";
          const labelYOffset = labelOffsets[node.id] ?? 0;

          return (
            <g key={node.id} style={{ cursor: "pointer" }} onClick={() => onSelect(node.id)}>
              {node.level === 0 ? (
                <g opacity={selected ? (related ? 1 : 0.1) : 1}>
                  <line x1={point.x - 4} y1={point.y} x2={point.x + 4} y2={point.y} stroke={fg} strokeWidth="0.6" />
                  <line x1={point.x} y1={point.y - 4} x2={point.x} y2={point.y + 4} stroke={fg} strokeWidth="0.6" />
                </g>
              ) : (
                <g opacity={selected ? (related ? 1 : 0.08) : 1}>
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={radius}
                    fill={isSelected ? style.css : style.light}
                    stroke={style.css}
                    strokeWidth={isSelected ? 1.3 : 0.4}
                  />
                  {isSelected ? (
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={radius + 4}
                      fill="none"
                      stroke={style.css}
                      strokeWidth="0.35"
                      strokeDasharray="2 2"
                    />
                  ) : null}
                </g>
              )}

              <text
                x={point.x}
                y={point.y - radius - 3 + labelYOffset}
                textAnchor="middle"
                fontSize={labelFontSize}
                fontWeight={labelWeight}
                fill={labelColor}
                fontFamily="'IBM Plex Sans', sans-serif"
                opacity={labelOpacity}
                style={{ pointerEvents: "none" }}
              >
                {node.label}
              </text>
            </g>
          );
        })}

      <text x={8} y={14} fontSize="9" fill={dim} fontFamily="'IBM Plex Mono', monospace" fontWeight={500}>
        FRONT ELEVATION
      </text>
      <text x={width - 8} y={14} textAnchor="end" fontSize="7" fill={dim} fontFamily="'IBM Plex Mono', monospace">
        {selected ? `${activeCross.length} active connections` : `${graph.nodes.length} nodes`}
      </text>
    </svg>
  );
}

function LevelSlice({ graph, selected, onSelect, showCross, isDark }: SharedProps) {
  const [viewLevel, setViewLevel] = useState<1 | 2 | 3>(2);
  const levelNodes = graph.nodes.filter((node) => node.level === viewLevel);
  const width = 460;
  const height = 340;
  const pad = 28;
  const cols = Math.ceil(Math.sqrt(levelNodes.length * 1.5));
  const rows = Math.ceil(levelNodes.length / cols);
  const cellW = (width - pad * 2) / cols;
  const cellH = (height - pad * 2 - 34) / rows;
  const dim = isDark ? "#8d857a" : "#8f8170";

  const pts = useMemo(() => {
    const points: Record<string, { x: number; y: number }> = {};
    levelNodes.forEach((node, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      points[node.id] = {
        x: pad + col * cellW + cellW / 2,
        y: pad + 34 + row * cellH + cellH / 2,
      };
    });
    return points;
  }, [cellH, cellW, cols, levelNodes, pad]);

  const crossAtLevel = graph.cross.filter((edge) => pts[edge.from] && pts[edge.to]);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "100%", display: "block" }}>
      <text x={8} y={15} fontSize="9" fill={dim} fontFamily="'IBM Plex Mono', monospace" fontWeight={500}>
        LEVEL SLICE
      </text>

      {[1, 2, 3].map((level) => (
        <g key={level} style={{ cursor: "pointer" }} onClick={() => setViewLevel(level as 1 | 2 | 3)}>
          <rect
            x={width - pad - (3 - level + 1) * 38 + 2}
            y={3}
            width={34}
            height={18}
            rx={3}
            fill={viewLevel === level ? (isDark ? "#484038" : "#302920") : "transparent"}
            stroke={isDark ? "#5a5249" : "#c8b9a6"}
            strokeWidth="0.4"
          />
          <text
            x={width - pad - (3 - level + 1) * 38 + 19}
            y={15}
            textAnchor="middle"
            fontSize="10"
            fill={viewLevel === level ? "#f6f2ea" : isDark ? "#9d9386" : "#8c7d6a"}
            fontFamily="'IBM Plex Mono', monospace"
            fontWeight={500}
          >
            L{level}
          </text>
        </g>
      ))}

      {showCross &&
        crossAtLevel.map((edge, index) => {
          const from = pts[edge.from];
          const to = pts[edge.to];
          if (!from || !to) return null;
          const active = selected && (edge.from === selected || edge.to === selected);
          const mx = (from.x + to.x) / 2;
          const my = (from.y + to.y) / 2;
          const dx = to.x - from.x;
          const dy = to.y - from.y;
          const length = Math.sqrt(dx * dx + dy * dy) || 1;

          return (
            <path
              key={`slice-${edge.from}-${edge.to}-${index}`}
              d={`M${from.x},${from.y} Q${mx + (-dy / length) * 22},${my + (dx / length) * 22} ${to.x},${to.y}`}
              fill="none"
              stroke="#7F77DD"
              strokeWidth={active ? 1 : 0.4}
              strokeDasharray={active ? "none" : "3 2"}
              opacity={selected ? (active ? 0.6 : 0.06) : 0.16}
            />
          );
        })}

      {levelNodes.map((node) => {
        const point = pts[node.id];
        if (!point) return null;

        const style = sty(graph.nodes, graph.l1s, node.id);
        const isSelected = selected === node.id;
        const radius = viewLevel === 1 ? 12 : viewLevel === 2 ? 8 : 6;

        return (
          <g
            key={node.id}
            style={{ cursor: "pointer" }}
            opacity={selected ? (isRel(graph.nodes, graph.cross, node.id, selected) ? 1 : 0.16) : 1}
            onClick={() => onSelect(node.id)}
          >
            <circle
              cx={point.x}
              cy={point.y}
              r={radius}
              fill={isSelected ? style.css : style.light}
              stroke={style.css}
              strokeWidth={isSelected ? 1.5 : 0.5}
            />
            {isSelected ? (
              <circle
                cx={point.x}
                cy={point.y}
                r={radius + 5}
                fill="none"
                stroke={style.css}
                strokeWidth="0.4"
                strokeDasharray="3 2"
              />
            ) : null}
            <text
              x={point.x}
              y={point.y + radius + 11}
              textAnchor="middle"
              fontSize={viewLevel === 1 ? "9" : "8"}
              fontWeight={500}
              fill={isDark ? "#ddd4c8" : "#473c30"}
              fontFamily="'IBM Plex Sans', sans-serif"
            >
              {node.label}
            </text>
          </g>
        );
      })}

      <text x={8} y={height - 6} fontSize="8" fill={isDark ? "#736b61" : "#9e907f"} fontFamily="'IBM Plex Mono', monospace">
        {levelNodes.length} nodes / {crossAtLevel.length} links at L{viewLevel}
      </text>
    </svg>
  );
}

function DetailPanel({
  graph,
  selected,
  onSelect,
  isDark,
}: Pick<SharedProps, "graph" | "selected" | "onSelect" | "isDark">) {
  const node = selected ? findNode(graph.nodes, selected) : null;
  const crossFor = selected ? graph.cross.filter((edge) => edge.from === selected || edge.to === selected) : [];
  const children = selected ? graph.nodes.filter((candidate) => candidate.parent === selected) : [];
  const path: NodeRecord[] = [];

  if (node) {
    let cursor: NodeRecord | null = node;
    while (cursor) {
      path.unshift(cursor);
      cursor = findNode(graph.nodes, cursor.parent);
    }
  }

  const fg = isDark ? "#e2d9cc" : "#2b241d";
  const dim = isDark ? "#a2988b" : "#76695b";
  const line = isDark ? "#342f2a" : "#ece5da";

  if (!node) {
    return (
      <div style={{ height: "100%", overflow: "auto", padding: "18px 20px", fontFamily: "'IBM Plex Sans', sans-serif", color: fg }}>
        <div style={{ fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.8px", color: dim, marginBottom: "10px", fontFamily: "'IBM Plex Mono', monospace" }}>
          Node inspector
        </div>
        <p style={{ fontSize: "17px", lineHeight: 1.85, color: dim, margin: 0 }}>
          Click any node in the 3D view, elevation, or level slice to inspect it.
        </p>
        <p style={{ fontSize: "17px", lineHeight: 1.85, color: dim, margin: "12px 0 0" }}>
          The data is now loaded from committed markdown files in the local vault.
        </p>
        <div style={{ marginTop: "20px", borderTop: `0.5px solid ${line}`, paddingTop: "10px" }}>
          <div style={{ fontSize: "11px", color: dim, fontFamily: "'IBM Plex Mono', monospace", marginBottom: "6px" }}>
            Quick stats
          </div>
          <div style={{ fontSize: "17px", lineHeight: 1.75 }}>{graph.nodes.length} nodes across {graph.l1Ids.length} domains</div>
          <div style={{ fontSize: "17px", lineHeight: 1.75 }}>{graph.cross.length} cross-branch connections</div>
          <div style={{ fontSize: "17px", lineHeight: 1.75 }}>{graph.nodes.filter((item) => item.level === 3).length} implementation details (L3)</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ height: "100%", overflow: "auto", padding: "18px 20px", fontFamily: "'IBM Plex Sans', sans-serif", color: fg }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
        <div>
          <div style={{ fontSize: "22px", fontWeight: 600, marginBottom: "7px", lineHeight: 1.2 }}>{node.label}</div>
          <span style={{ display: "inline-block", fontSize: "13px", fontWeight: 500, padding: "4px 10px", borderRadius: "4px", background: sty(graph.nodes, graph.l1s, node.id).light, color: sty(graph.nodes, graph.l1s, node.id).css }}>
            Level {node.level} - {graph.l1s[anc(graph.nodes, node.id) ?? ""]?.name || "Root"}
          </span>
        </div>
        <button
          onClick={() => onSelect(null)}
          style={{
            border: "none",
            background: isDark ? "#33302c" : "#f2eee8",
            borderRadius: 5,
            cursor: "pointer",
            fontSize: 14,
            color: dim,
            width: 30,
            height: 30,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          x
        </button>
      </div>

      <p style={{ fontSize: "19px", lineHeight: 1.9, color: fg, margin: "16px 0 22px", borderLeft: `3px solid ${sty(graph.nodes, graph.l1s, node.id).css}`, paddingLeft: "16px" }}>
        {node.desc}
      </p>

      <div style={{ fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", color: dim, marginBottom: "6px", fontFamily: "'IBM Plex Mono', monospace" }}>
        Hierarchy path
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "3px", marginBottom: "14px" }}>
        {path.map((entry, index) => (
          <span key={entry.id} style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
            <span
              onClick={() => onSelect(entry.id)}
              style={{
                cursor: "pointer",
                fontSize: "14px",
                padding: "4px 8px",
                borderRadius: "4px",
                background: entry.id === selected ? sty(graph.nodes, graph.l1s, entry.id).light : "transparent",
                color: entry.id === selected ? sty(graph.nodes, graph.l1s, entry.id).css : dim,
                fontWeight: entry.id === selected ? 500 : 400,
              }}
            >
              {entry.label}
            </span>
            {index < path.length - 1 ? <span style={{ color: dim, fontSize: 11 }}>/</span> : null}
          </span>
        ))}
      </div>

      {children.length > 0 ? (
        <>
          <div style={{ fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", color: dim, marginBottom: "6px", fontFamily: "'IBM Plex Mono', monospace" }}>
            Children ({children.length})
          </div>
          <div style={{ marginBottom: "14px" }}>
            {children.map((child) => (
              <div
                key={child.id}
                onClick={() => onSelect(child.id)}
                style={{
                  cursor: "pointer",
                  padding: "8px 10px",
                  borderRadius: "4px",
                  fontSize: "14px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "8px",
                  marginBottom: "4px",
                  background: isDark ? "#211f1c" : "#faf8f4",
                  border: `0.5px solid ${isDark ? "#34302a" : "#efeadf"}`,
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: sty(graph.nodes, graph.l1s, child.id).css, flexShrink: 0, marginTop: "3px" }} />
                <div>
                  <div style={{ fontWeight: 500, fontSize: "15px" }}>{child.label}</div>
                  <div style={{ fontSize: "15px", color: dim, lineHeight: 1.7, marginTop: "3px" }}>
                    {child.desc.slice(0, 80)}...
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {crossFor.length > 0 ? (
        <>
          <div style={{ fontSize: "11px", fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.5px", color: "#7F77DD", marginBottom: "6px", fontFamily: "'IBM Plex Mono', monospace" }}>
            Cross-links ({crossFor.length})
          </div>
          <div style={{ marginBottom: "10px" }}>
            {crossFor.map((edge, index) => {
              const otherId = edge.from === selected ? edge.to : edge.from;
              const other = findNode(graph.nodes, otherId);
              const direction = edge.from === selected ? "->" : "<-";

              return (
                <div
                  key={`${edge.from}-${edge.to}-${index}`}
                  onClick={() => onSelect(otherId)}
                  style={{
                    cursor: "pointer",
                    padding: "8px 10px",
                    borderRadius: "4px",
                    background: "rgba(127,119,221,0.05)",
                    border: "0.5px solid rgba(127,119,221,0.15)",
                    marginBottom: "4px",
                    fontSize: "14px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span style={{ color: "#7F77DD", fontWeight: 500, fontSize: "15px" }}>{direction}</span>
                    <span style={{ fontWeight: 500, fontSize: "15px" }}>{other?.label}</span>
                    <span style={{ fontSize: "13px", color: dim, marginLeft: "auto" }}>
                      {graph.l1s[anc(graph.nodes, otherId) ?? ""]?.name}
                    </span>
                  </div>
                  <div style={{ fontSize: "15px", color: dim, marginTop: "4px", lineHeight: 1.65 }}>{edge.label}</div>
                  {other?.desc ? (
                    <div style={{ fontSize: "14px", color: dim, marginTop: "5px", fontStyle: "italic", lineHeight: 1.65 }}>
                      {other.desc.slice(0, 100)}...
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      ) : null}

      <div style={{ borderTop: `0.5px solid ${line}`, paddingTop: "10px", fontSize: "12px", color: dim, fontFamily: "'IBM Plex Mono', monospace" }}>
        {vaultPathFor(node)}
      </div>
    </div>
  );
}

export function TechDraw({ graph }: { graph: GraphData }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showCross, setShowCross] = useState(true);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setIsDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const onSelect = useCallback((id: string | null) => {
    setSelected((current) => (current === id ? null : id));
  }, []);

  const dim = isDark ? "#9d9488" : "#7e7263";
  const line = isDark ? "#34302a" : "#ddd3c8";

  return (
    <div style={{ fontFamily: "'IBM Plex Mono', monospace", color: isDark ? "#d2c9bc" : "#2c2924" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "7px", padding: "0 2px", flexWrap: "wrap", gap: "6px" }}>
        <div style={{ fontSize: "11px", fontWeight: 500, letterSpacing: "1px", textTransform: "uppercase", color: dim }}>
          Knowledge graph - markdown vault / build-time import
        </div>
        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          {Object.entries(graph.l1s).map(([id, value]) => (
            <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11px", color: dim }}>
              <span style={{ width: 8, height: 8, borderRadius: "1.5px", background: value.css }} />
              {value.name}
            </span>
          ))}
          <label style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "11px", color: dim, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={showCross}
              onChange={(event) => setShowCross(event.target.checked)}
              style={{ accentColor: "#7F77DD", width: 12, height: 12 }}
            />
            cross-links
          </label>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1.1fr 1.2fr", gridTemplateRows: "420px 400px", gap: "1px", background: line, border: `0.5px solid ${line}`, borderRadius: "3px", overflow: "hidden" }}>
        <div style={{ background: isDark ? "#171714" : "#fcfbf8", position: "relative" }}>
          <ThreePanel graph={graph} selected={selected} onSelect={onSelect} showCross={showCross} isDark={isDark} />
          <div style={{ position: "absolute", top: 6, left: 8, fontSize: "9px", color: dim, pointerEvents: "none", fontWeight: 500 }}>
            3D ISOMETRIC
          </div>
          <div style={{ position: "absolute", bottom: 6, left: 8, fontSize: "8px", color: isDark ? "#7a7268" : "#9b8e7d", pointerEvents: "none" }}>
            drag orbit / scroll zoom
          </div>
        </div>
        <div style={{ background: isDark ? "#171714" : "#fcfbf8" }}>
          <FrontElevation graph={graph} selected={selected} onSelect={onSelect} showCross={showCross} isDark={isDark} />
        </div>
        <div style={{ background: isDark ? "#171714" : "#fcfbf8" }}>
          <LevelSlice graph={graph} selected={selected} onSelect={onSelect} showCross={showCross} isDark={isDark} />
        </div>
        <div style={{ background: isDark ? "#1c1916" : "#ffffff", overflow: "hidden" }}>
          <DetailPanel graph={graph} selected={selected} onSelect={onSelect} isDark={isDark} />
        </div>
      </div>
    </div>
  );
}
