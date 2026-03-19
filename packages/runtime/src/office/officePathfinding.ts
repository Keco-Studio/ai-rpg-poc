export interface GridPoint {
  x: number;
  y: number;
}

function keyOf(point: GridPoint): string {
  return `${point.x},${point.y}`;
}

function neighbors(point: GridPoint): GridPoint[] {
  return [
    { x: point.x + 1, y: point.y },
    { x: point.x - 1, y: point.y },
    { x: point.x, y: point.y + 1 },
    { x: point.x, y: point.y - 1 },
  ];
}

/**
 * Minimal BFS pathfinding on a bounded walkable grid.
 */
export function findPathBfs(
  start: GridPoint,
  goal: GridPoint,
  cols: number,
  rows: number,
  isBlocked?: (point: GridPoint) => boolean,
): GridPoint[] {
  if (start.x === goal.x && start.y === goal.y) return [start];

  const queue: GridPoint[] = [start];
  const visited = new Set<string>([keyOf(start)]);
  const parent = new Map<string, string>();

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of neighbors(current)) {
      if (next.x < 0 || next.y < 0 || next.x >= cols || next.y >= rows) continue;
      if (isBlocked?.(next)) continue;
      const nextKey = keyOf(next);
      if (visited.has(nextKey)) continue;
      visited.add(nextKey);
      parent.set(nextKey, keyOf(current));
      if (next.x === goal.x && next.y === goal.y) {
        const path: GridPoint[] = [goal];
        let cursor = keyOf(goal);
        while (cursor !== keyOf(start)) {
          const prev = parent.get(cursor);
          if (!prev) break;
          const [px, py] = prev.split(',').map(Number);
          path.push({ x: px, y: py });
          cursor = prev;
        }
        path.reverse();
        return path;
      }
      queue.push(next);
    }
  }

  return [start];
}

