import type { Object3D } from "three";

function getDepth(node: Object3D, root: Object3D): number {
  let depth = 0;
  let current: Object3D | null = node;
  while (current && current.uuid !== root.uuid) {
    depth += 1;
    current = current.parent;
  }
  return depth;
}

export function logSceneHierarchy(root: Object3D, maxDepth = 6, maxLines = 3000): void {
  const lines: string[] = [];

  root.traverse((node) => {
    if (lines.length >= maxLines) {
      return;
    }
    const depth = getDepth(node, root);
    if (depth > maxDepth) {
      return;
    }
    const nodeName = node.name || "(unnamed)";
    lines.push(`${"  ".repeat(depth)}- ${nodeName} [${node.type}]`);
  });

  console.groupCollapsed("[Anatomy] GLB hierarchy (truncated by depth/line limits)");
  console.log(lines.join("\n"));
  console.groupEnd();
}
