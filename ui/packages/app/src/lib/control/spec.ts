import { buildCatalog, type Catalog } from './catalog';

let pending: Promise<Catalog> | null = null;

export function loadCatalog(): Promise<Catalog> {
  pending ??= import('../../../openapi.json?raw').then(m => buildCatalog(JSON.parse(m.default)));
  return pending;
}
