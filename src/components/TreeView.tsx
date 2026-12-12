interface TreeViewProps {
  name: string;
  nodes: Array<number | null>;
  changed: boolean;
}

interface PositionedNode {
  index: number;
  val: number;
  x: number;
  y: number;
  parentIdx: number | null;
}

function layoutBinaryTree(nodes: Array<number | null>): {
  positioned: PositionedNode[];
  width: number;
  height: number;
} {
  if (nodes.length === 0 || nodes[0] === null || nodes[0] === undefined) {
    return { positioned: [], width: 0, height: 0 };
  }

  // Reconstruct level-order parent-child relationships (matching LeetCode BFS array format)
  const children = new Map<number, { left?: number; right?: number }>();
  const queue: number[] = [0];
  let idx = 1;
  while (queue.length > 0 && idx < nodes.length) {
    const parent = queue.shift()!;
    const entry: { left?: number; right?: number } = {};
    if (idx < nodes.length) {
      if (nodes[idx] !== null && nodes[idx] !== undefined) {
        entry.left = idx;
        queue.push(idx);
      }
      idx++;
    }
    if (idx < nodes.length) {
      if (nodes[idx] !== null && nodes[idx] !== undefined) {
        entry.right = idx;
        queue.push(idx);
      }
      idx++;
    }
    children.set(parent, entry);
  }

  // In-order traversal assigns clean, collision-free horizontal slots
  let slot = 0;
  let maxDepth = 0;
  const coords = new Map<number, { slot: number; depth: number; parentIdx: number | null }>();

  const dfs = (nodeIdx: number, depth: number, parentIdx: number | null) => {
    maxDepth = Math.max(maxDepth, depth);
    const ch = children.get(nodeIdx);
    if (ch?.left !== undefined) dfs(ch.left, depth + 1, nodeIdx);
    coords.set(nodeIdx, { slot: slot++, depth, parentIdx });
    if (ch?.right !== undefined) dfs(ch.right, depth + 1, nodeIdx);
  };
  dfs(0, 0, null);

  const xStep = 52;
  const yStep = 58;
  const padX = 32;
  const padY = 26;

  const positioned: PositionedNode[] = [];
  for (const [nodeIdx, pos] of coords.entries()) {
    const val = nodes[nodeIdx];
    if (typeof val !== 'number') continue;
    positioned.push({
      index: nodeIdx,
      val,
      x: padX + pos.slot * xStep,
      y: padY + pos.depth * yStep,
      parentIdx: pos.parentIdx,
    });
  }

  const width = Math.max(120, padX * 2 + Math.max(0, slot - 1) * xStep);
  const height = padY * 2 + maxDepth * yStep;
  return { positioned, width, height };
}

export function TreeView({ name, nodes, changed }: TreeViewProps) {
  const { positioned, width, height } = layoutBinaryTree(nodes);
  const byIdx = new Map(positioned.map((n) => [n.index, n]));

  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between mb-2.5 gap-3">
        <div className="flex items-center gap-2">
          <span className="tabular-mono text-[13px] font-semibold text-white">{name}</span>
          <span className="tabular-mono text-[11px] text-[#71717A]">
            TreeNode* · {positioned.length} {positioned.length === 1 ? 'node' : 'nodes'}
          </span>
        </div>
        {changed && (
          <span className="tabular-mono text-[10.5px] font-medium text-white bg-[#18181B] border border-white/20 px-2 py-0.5 rounded">
            active
          </span>
        )}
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
              if (node.parentIdx === null) return null;
              const parent = byIdx.get(node.parentIdx);
              if (!parent) return null;
              return (
                <line
                  key={`e-${node.index}`}
                  x1={parent.x}
                  y1={parent.y}
                  x2={node.x}
                  y2={node.y}
                  stroke="rgba(255,255,255,0.18)"
                  strokeWidth="1.25"
                />
              );
            })}

            {/* Nodes */}
            {positioned.map((node) => (
              <g key={`n-${node.index}`} transform={`translate(${node.x}, ${node.y})`}>
                <circle
                  r={18}
                  fill="#121214"
                  stroke={node.index === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.16)'}
                  strokeWidth={1.25}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#FFFFFF"
                  fontSize="12.5"
                  fontWeight="600"
                  fontFamily="'JetBrains Mono', ui-monospace, monospace"
                >
                  {node.val}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}
