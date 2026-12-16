import type { Service, System } from './types';

export type TreeItem = { type: 'system'; item: System } | { type: 'service'; item: Service };

export function childrenOf(systems: System[], services: Service[], id: string | null): TreeItem[] {
  const subSystems = systems
    .filter(s => s.parent === id)
    .map(item => ({ type: 'system' as const, item }));
  const subServices =
    id === null
      ? []
      : services.filter(s => s.host === id).map(item => ({ type: 'service' as const, item }));
  return [...subSystems, ...subServices];
}

export function countDescendants(systems: System[], services: Service[], id: string): number {
  return childrenOf(systems, services, id).reduce(
    (n, c) => n + 1 + (c.type === 'system' ? countDescendants(systems, services, c.item.id) : 0),
    0,
  );
}
