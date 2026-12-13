export interface TreeNodeGraphItem {
  id: string;
  val: number;
  left: string | null;
  right: string | null;
}

export interface TreeSnapshot {
  rootId: string | null;
  activeId: string | null;
  nodes: TreeNodeGraphItem[];
}

interface TreeViewProps {
  name: string;
  snapshot: TreeSnapshot;
  changed: boolean;
  extraPointers?: Array<{ name: string; nodeId: string | null }>;
}

interface PositionedNode {
  id: string;
  val: number;
  x: number;
  y: number;
  parentId: string | null;
}

function layoutTreeGraph(snapshot: TreeSnapshot): {
  positioned: PositionedNode[];
  width: number;
  height: number;
} {
  if (!snapshot.rootId || snapshot.nodes.length === 0) {
    return { positioned: [], width: 0, height: 0 };
  }

  const nodeMap = new Map<string, TreeNodeGraphItem>();
  for (const n of snapshot.nodes) nodeMap.set(n.id, n);
  if (!nodeMap.has(snapshot.rootId)) {
    return { positioned: [], width: 0, height: 0 };
  }

  // Assign horizontal slots via in-order traversal, reserving a half-slot
  // when a node has only one child so left children always slant left
  // and right children always slant right.
  let slot = 0;
  let maxDepth = 0;
  const coords = new Map<string, { slot: number; depth: number; parentId: string | null }>();
  const visited = new Set<string>();

  const dfs = (id: string, depth: number, parentId: string | null) => {
    if (visited.has(id)) return;
    visited.add(id);
    const node = nodeMap.get(id);
    if (!node) return;
    maxDepth = Math.max(maxDepth, depth);

    const hasLeft = Boolean(node.left && nodeMap.has(node.left));
    const hasRight = Boolean(node.right && nodeMap.has(node.right));

    if (hasLeft) {
      dfs(node.left!, depth + 1, id);
    } else if (hasRight) {
      slot += 0.5;
    }

    coords.set(id, { slot: slot++, depth, parentId });

    if (hasRight) {
      dfs(node.right!, depth + 1, id);
    } else if (hasLeft) {
      slot += 0.5;
    }
  };

  dfs(snapshot.rootId, 0, null);

  const xStep = 56;
  const yStep = 64;
  const padX = 40;
  const padY = 38;

  const positioned: PositionedNode[] = [];
  for (const [id, pos] of coords.entries()) {
    const node = nodeMap.get(id);
    if (!node) continue;
    positioned.push({
      id,
      val: node.val,
      x: padX + pos.slot * xStep,
      y: padY + pos.depth * yStep,
      parentId: pos.parentId,
    });
  }

  const maxX = positioned.reduce((m, n) => Math.max(m, n.x), padX);
  const width = Math.max(160, maxX + padX);
  const height = padY * 2 + maxDepth * yStep + 8;
  return { positioned, width, height };
}

export function TreeView({ name, snapshot, extraPointers = [] }: TreeViewProps) {
  const { positioned, width, height } = layoutTreeGraph(snapshot);
  const byId = new Map(positioned.map((n) => [n.id, n]));

  // Collect all pointer labels per node id (primary + extra pointers into this tree)
  const labelsByNodeId = new Map<string, string[]>();
  const allPointers: Array<{ name: string; nodeId: string | null }> = [
    { name, nodeId: snapshot.activeId },
    ...extraPointers,
  ];
  for (const p of allPointers) {
    if (p.nodeId && byId.has(p.nodeId)) {
      const list = labelsByNodeId.get(p.nodeId) ?? [];
      if (!list.includes(p.name)) list.push(p.name);
      labelsByNodeId.set(p.nodeId, list);
    }
  }

  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between mb-2.5 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-white">{name}</span>
          <span className="tabular-mono text-[11px] text-[#71717A]">
            TreeNode* · {positioned.length} {positioned.length === 1 ? 'node' : 'nodes'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {allPointers.map((p) => {
            const target = p.nodeId ? byId.get(p.nodeId) : null;
            return target ? (
              <span
                key={p.name}
                className="tabular-mono text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white text-black"
              >
                {p.name} = {target.val}
              </span>
            ) : (
              <span
                key={p.name}
                className="tabular-mono text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#121214] border border-white/[0.12] text-[#A1A1AA]"
              >
                {p.name} = nullptr
              </span>
            );
          })}
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        {positioned.length === 0 ? (
          <span className="tabular-mono text-[12px] text-[#52525B] bg-[#121214] border border-dashed border-white/[0.1] px-2.5 py-1.5 rounded-md inline-block">
            nullptr
          </span>
        ) : (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="mx-auto block overflow-visible"
          >
            {/* Edges */}
            {positioned.map((node) => {
              if (!node.parentId) return null;
              const parent = byId.get(node.parentId);
              if (!parent) return null;
              const isActiveEdge = labelsByNodeId.has(node.id);
              return (
                <line
                  key={`e-${node.id}`}
                  x1={parent.x}
                  y1={parent.y}
                  x2={node.x}
                  y2={node.y}
                  stroke={isActiveEdge ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.18)'}
                  strokeWidth={isActiveEdge ? '1.75' : '1.25'}
                />
              );
            })}

            {/* Nodes */}
            {positioned.map((node) => {
              const ptrLabels = labelsByNodeId.get(node.id) ?? [];
              const isActive = ptrLabels.length > 0;
              const badgeText = ptrLabels.join(', ');
              const badgeW = Math.max(44, badgeText.length * 6.5 + 14);
              return (
                <g key={`n-${node.id}`} transform={`translate(${node.x}, ${node.y})`}>
                  {isActive && (
                    <g transform="translate(0, -30)">
                      <rect
                        x={-badgeW / 2}
                        y={-9}
                        width={badgeW}
                        height={16}
                        rx={8}
                        fill="#FFFFFF"
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        y={-1}
                        fill="#000000"
                        fontSize="9.5"
                        fontWeight="700"
                        fontFamily="'JetBrains Mono', ui-monospace, monospace"
                      >
                        {badgeText}
                      </text>
                    </g>
                  )}
                  <circle
                    r={18}
                    fill={isActive ? '#FFFFFF' : '#121214'}
                    stroke={isActive ? '#FFFFFF' : 'rgba(255,255,255,0.2)'}
                    strokeWidth={isActive ? 1.75 : 1.25}
                  />
                  <text
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={isActive ? '#000000' : '#FFFFFF'}
                    fontSize="12.5"
                    fontWeight="600"
                    fontFamily="'JetBrains Mono', ui-monospace, monospace"
                  >
                    {node.val}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
