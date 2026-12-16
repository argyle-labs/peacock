import { describe, expect, it } from 'vitest';
import { fleet } from '../../../e2e/journeys/fixtures';
import { toCatalog, toNotification, toSystem } from './orcaSource.svelte';

describe('orca design source', () => {
  it('maps mesh members to systems with only the facts orca reports', () => {
    const [node, nas] = fleet.members;
    const system = nas && toSystem(nas, fleet.members);
    expect(system).toMatchObject({
      id: nas?.id,
      name: 'nas-1',
      status: 'Healthy',
      address: '192.0.2.11:12000',
      usage: { cpu: 0, mem: 0, disk: 0 },
      disks: [],
      shares: [],
    });
    expect(system?.updates).toEqual([
      {
        id: `${nas?.id ?? ''}-orca`,
        name: 'orca',
        from: '0.2.5',
        to: '0.2.6-rc.3',
        state: 'available',
      },
    ]);
    expect(node && toSystem(node, fleet.members).status).toBe('Idle');
  });

  it('maps a notification to its owner and its in-app target', () => {
    const now = Date.UTC(2026, 11, 4, 12);
    const n = toNotification(
      {
        key: 'k1',
        title: 'Backup failed',
        body: 'Offsite copy failed',
        source: 'backup',
        severity: 'critical',
        actionable: true,
        audience: 'user',
        state: 'active',
        sourceRef: '/systems/abc',
        createdAt: now - 5 * 60_000,
        updatedAt: now,
      },
      'user-1',
      now,
    );
    expect(n).toMatchObject({
      id: 'k1',
      user: 'user-1',
      read: false,
      severity: 'error',
      ageMin: 5,
      target: { kind: 'system', id: 'abc' },
    });
  });

  it('drops a sourceRef that is not an app page', () => {
    const n = toNotification(
      {
        key: 'k2',
        title: 't',
        source: 's',
        severity: 'info',
        actionable: false,
        audience: 'user',
        state: 'dismissed',
        sourceRef: 'GH-123',
        createdAt: 0,
        updatedAt: 0,
      },
      'u',
      0,
    );
    expect(n.target).toBeNull();
    expect(n.read).toBe(true);
  });

  it('maps plugins to the catalog with install state', () => {
    expect(
      toCatalog(
        {
          name: 'plex',
          toolCount: 4,
          status: 'loaded',
          sideloaded: false,
          installedVersion: '1.0.0',
        },
        'sys-1',
      ),
    ).toMatchObject({ id: 'plex', installedOn: ['sys-1'], unsigned: false });
  });
});
