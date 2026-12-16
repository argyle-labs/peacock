import { resolve } from '$app/paths';

export type Target =
  | { kind: 'system'; id: string }
  | { kind: 'service'; id: string }
  | {
      kind: 'page';
      path:
        | '/'
        | '/media'
        | '/requests'
        | '/network'
        | '/dashboard'
        | '/topology'
        | '/plugins'
        | '/people'
        | '/backups'
        | '/jobs'
        | '/kiosk'
        | '/setup'
        | '/services/new';
    };

export const systemHref = (id: string) => resolve('/systems/[id]', { id });
export const serviceHref = (id: string) => resolve('/services/[id]', { id });

export const targetHref = (target: Target) =>
  target.kind === 'page'
    ? resolve(target.path)
    : resolve(target.kind === 'system' ? '/systems/[id]' : '/services/[id]', { id: target.id });
