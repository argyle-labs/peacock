import { resolve } from '$app/paths';
import type { NavListGroup } from '@peacock/ui-kit';
import { viewOf, type ViewsDocument } from './document';

export function resourceHref(resource: string): string {
  return resolve('/[resource]', { resource });
}

export function itemHref(resource: string, id: string): string {
  return resolve('/[resource]/[id]', { resource, id });
}

/** Where a reference leads, or `undefined` when the caller cannot open that resource. */
export function referenceHref(
  document: ViewsDocument,
  reference: string | null | undefined,
  value: unknown,
): string | undefined {
  if (!reference || (typeof value !== 'string' && typeof value !== 'number')) return undefined;
  return viewOf(document, reference)?.verbs.get && itemHref(reference, String(value));
}

export function navigation(document: ViewsDocument): NavListGroup[] {
  return document.nav.map(group => ({
    key: group.name,
    title: group.title,
    items: group.resources.flatMap(resource => {
      const view = viewOf(document, resource);
      if (!view) return [];
      return [{ key: resource, label: view.plural, href: resourceHref(resource), icon: view.icon }];
    }),
  }));
}
