import { render, screen, fireEvent, within } from '@testing-library/svelte';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tick } from 'svelte';
import type {
  HealthReport,
  MeshHealthRow,
  MeshInstance,
  MeshInstancesOutput,
  MeshStaleRow,
  SystemInfoReport,
} from '$lib/client/types.gen';

vi.mock('$lib/client/sdk.gen', () => ({
  systemList: vi.fn(),
  systemHealth: vi.fn(),
  systemInfoDetail: vi.fn(),
}));

import { systemList, systemHealth, systemInfoDetail } from '$lib/client/sdk.gen';
import Page from './+page.svelte';

const NOW = Date.parse('2026-06-01T12:00:00Z');
const NOW_S = NOW / 1000;

function member(over: Partial<MeshInstance>): MeshInstance {
  return {
    addresses: [],
    available_versions: [],
    health: 'up',
    id: 'peer',
    label: 'host',
    origin: '',
    peer_id: 'peer',
    port: 12000,
    reachable_addrs: [],
    role: 'system',
    update_available: false,
    version: '0.3.0',
    ...over,
  };
}

function report(over: Partial<HealthReport> = {}): HealthReport {
  return {
    checkedAtMs: NOW - 30_000,
    daemon: { running: true, uptime_seconds: 7200 },
    displayName: 'host',
    healthy: true,
    machineId: 'm',
    version: '0.3.0',
    ...over,
  };
}

function staleRow(over: Partial<MeshStaleRow>): MeshStaleRow {
  return {
    addr: '192.0.2.50',
    hostname: 'stale',
    id: 'stale-peer',
    last_seen_at: NOW_S,
    peer_id: 'stale-peer',
    port: 12000,
    reason: 'orphan',
    ...over,
  };
}

const members: MeshInstance[] = [
  member({
    id: 'sys-bravo',
    peer_id: 'peer-healthy',
    label: 'bravo',
    origin: '192.0.2.2:12000',
    reachable_addrs: ['192.0.2.2:12000'],
    addresses: [{ kind: 'lan', kind_label: 'LAN', value: '192.0.2.2' }],
  }),
  member({
    id: 'peer-sick',
    peer_id: 'peer-sick',
    label: 'charlie',
    origin: '192.0.2.9:12000',
    reachable_addrs: ['192.0.2.3:12000'],
  }),
  member({ id: 'peer-down', peer_id: 'peer-down', label: 'delta' }),
  member({ id: 'peer-disk', peer_id: 'peer-disk', label: 'echo' }),
  member({ id: 'peer-noprobe', peer_id: 'peer-noprobe', label: 'foxtrot' }),
  member({
    id: '',
    peer_id: 'local-machine',
    role: 'local',
    label: 'alpha',
    health: 'unknown',
    reachable_addrs: [''],
  }),
];

const stale: MeshStaleRow[] = [
  staleRow({ id: 'sys-bravo', peer_id: 'peer-bravo-old', hostname: 'bravo' }),
  staleRow({
    id: 'peer-ghost',
    peer_id: 'ghost-a',
    hostname: 'golf',
    last_seen_at: NOW_S - 1000,
  }),
  staleRow({ id: 'peer-ghost', peer_id: 'ghost-b', hostname: 'golf', last_seen_at: NOW_S - 10 }),
  staleRow({
    id: 'old-self',
    peer_id: 'old-self-peer',
    hostname: 'alpha',
    reason: 'stale self identity',
  }),
];

const healthRows: MeshHealthRow[] = [
  { id: 'local-machine', host: 'alpha', health: report() },
  { id: 'sys-bravo', host: 'bravo', health: report() },
  { id: 'peer-sick', host: 'charlie', health: report({ healthy: false }) },
  { id: 'peer-down', host: 'delta', error: 'connection refused' },
  {
    id: 'peer-disk',
    host: 'echo',
    health: report({ disk: { availGb: 4, path: '/', totalGb: 50, usedPct: 92 } }),
  },
  { id: '', host: '', error: 'enumerate mesh systems: roster locked' },
];

const listOutput: MeshInstancesOutput = { candidates: [], inbound_offers: [], members, stale };

function hwReport(cpu: string): { host: SystemInfoReport } {
  return { host: { cpuModel: cpu, gpus: [], interfaces: [], detectedCapabilities: [] } };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>(r => (resolve = r));
  return { promise, resolve };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.mocked(systemList).mockReset();
  vi.mocked(systemHealth).mockReset();
  vi.mocked(systemInfoDetail).mockReset();
  vi.mocked(systemList).mockResolvedValue({ data: listOutput } as never);
  vi.mocked(systemHealth).mockResolvedValue({ data: { systems: healthRows } } as never);
});

afterEach(() => {
  vi.useRealTimers();
});

async function renderPage() {
  const result = render(Page);
  await screen.findByRole('button', { name: 'bravo' });
  return result;
}

function systemsTable(): HTMLTableElement {
  const table = document.querySelector<HTMLTableElement>('.page table');
  if (!table) throw new Error('no systems table');
  return table;
}

function rowsNamed(name: string): HTMLTableRowElement[] {
  return Array.from(systemsTable().querySelectorAll('tbody tr')).filter(tr =>
    tr.querySelector('td')?.textContent.trim().startsWith(name),
  ) as HTMLTableRowElement[];
}

function rowNamed(
  name: string,
  where: (tr: HTMLTableRowElement) => boolean = () => true,
): HTMLTableRowElement {
  const row = rowsNamed(name).find(where);
  if (!row) throw new Error(`no row named ${name}`);
  return row;
}

function healthCell(tr: HTMLTableRowElement): HTMLElement {
  const cell = Array.from(tr.querySelectorAll('td')).at(-1)?.querySelector<HTMLElement>('.health');
  if (!cell) throw new Error('row has no health cell');
  return cell;
}

describe('/systems page', () => {
  it('renders every row, including route popovers that have never been opened', async () => {
    await renderPage();
    expect(systemsTable().querySelectorAll('tbody tr')).toHaveLength(8);
  });

  it('opens a route popover through the function binding', async () => {
    await renderPage();
    const trigger = within(rowNamed('bravo')).getByRole('button', { name: /192\.0\.2\.2/ });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await fireEvent.click(trigger);
    await tick();
    expect(screen.getByRole('dialog', { name: 'Routes for bravo' })).toBeInTheDocument();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('derives health from the probe: healthy, daemon stopped, unreachable, disk pressure', async () => {
    await renderPage();
    expect(healthCell(rowNamed('bravo'))).toHaveTextContent('up');
    const charlie = healthCell(rowNamed('charlie'));
    expect(charlie).toHaveTextContent('down');
    expect(charlie.querySelector('.fail')).toBeTruthy();
    expect(charlie.title).toBe('daemon not running · checked 30s ago');
    const delta = healthCell(rowNamed('delta'));
    expect(delta).toHaveTextContent('unreachable');
    expect(delta.title).toBe('connection refused');
    const echo = healthCell(rowNamed('echo'));
    expect(echo).toHaveTextContent('degraded');
    expect(echo.title).toBe('disk 92% used on / · checked 30s ago');
  });

  it('shows unknown, not the roster status, when there is no probe', async () => {
    await renderPage();
    const foxtrot = healthCell(rowNamed('foxtrot'));
    expect(foxtrot).toHaveTextContent('unknown');
    expect(foxtrot.querySelector('.unknown')).toBeTruthy();
    expect(foxtrot.title).toBe('no health probe');
  });

  it('uses the probe checkedAtMs for the tooltip', async () => {
    await renderPage();
    expect(healthCell(rowNamed('bravo')).title).toBe('checked 30s ago');
  });

  it('warns when the current route is not in the reachable set', async () => {
    await renderPage();
    const warn = rowNamed('charlie').querySelector('.route-warn');
    expect(warn).toHaveAttribute('aria-label', 'current route not in the reachable set');
    expect(rowNamed('bravo').querySelector('.route-warn')).toBeNull();
  });

  it('joins health by id, falling back to peer id for an id-less local row, not the id-less roster error row', async () => {
    await renderPage();
    expect(healthCell(rowNamed('bravo'))).toHaveTextContent('up');
    const local = rowNamed('alpha', tr => tr.textContent.includes('(this system)'));
    expect(healthCell(local)).toHaveTextContent('up');
    expect(screen.getByText(/Health is incomplete: enumerate mesh systems/)).toBeInTheDocument();
  });

  it('renders the local route without a warning and an empty LAN list sensibly', async () => {
    await renderPage();
    const local = rowNamed('alpha', tr => tr.textContent.includes('(this system)'));
    expect(local.querySelector('.route-warn')).toBeNull();
    await fireEvent.click(within(local).getByRole('button', { name: /localhost/ }));
    await tick();
    expect(screen.getByText('No LAN addresses reported')).toBeInTheDocument();
  });

  it('drops stale rows whose id duplicates a member or each other', async () => {
    await renderPage();
    expect(rowsNamed('bravo')).toHaveLength(1);
    const golf = rowsNamed('golf');
    expect(golf).toHaveLength(1);
    expect(healthCell(rowNamed('golf'))).toHaveTextContent('up');
  });

  it('labels a stale self-identity row instead of showing it as a second live system', async () => {
    await renderPage();
    const former = rowNamed('alpha', tr => !tr.textContent.includes('(this system)'));
    expect(former).toHaveTextContent('(former identity of this system)');
    expect(healthCell(former)).toHaveTextContent('retired');
    expect(within(former).queryByRole('button', { name: 'alpha' })).toBeNull();
  });

  it('ignores a stale hardware response that resolves after a newer one', async () => {
    const first = deferred<{ data: { host: SystemInfoReport } }>();
    const second = deferred<{ data: { host: SystemInfoReport } }>();
    vi.mocked(systemInfoDetail)
      .mockReturnValueOnce(first.promise as never)
      .mockReturnValueOnce(second.promise as never);
    await renderPage();

    await fireEvent.click(screen.getByRole('button', { name: 'bravo' }));
    await fireEvent.click(screen.getByRole('button', { name: 'charlie' }));
    second.resolve({ data: hwReport('second-cpu') });
    await tick();
    await screen.findByText('second-cpu');

    first.resolve({ data: hwReport('first-cpu') });
    await tick();
    await tick();
    expect(screen.queryByText('first-cpu')).toBeNull();
    expect(screen.getByText('second-cpu')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Hardware · charlie' })).toBeInTheDocument();
  });

  it('renders identical GPUs as separate entries', async () => {
    const gpu = { name: 'RTX 4090', vendor: 'nvidia', utilizationPercent: 10 };
    vi.mocked(systemInfoDetail).mockResolvedValueOnce({
      data: { host: { ...hwReport('cpu').host, gpus: [gpu, gpu] } },
    } as never);
    await renderPage();
    await fireEvent.click(screen.getByRole('button', { name: 'bravo' }));
    await tick();
    expect(await screen.findAllByText('RTX 4090')).toHaveLength(2);
  });

  it('aborts the hardware request when the drawer closes', async () => {
    const pending = deferred<{ data: { host: SystemInfoReport } }>();
    vi.mocked(systemInfoDetail).mockReturnValueOnce(pending.promise as never);
    await renderPage();

    await fireEvent.click(screen.getByRole('button', { name: 'bravo' }));
    const signal = vi.mocked(systemInfoDetail).mock.lastCall?.[0].signal;
    if (!signal) throw new Error('hardware request has no abort signal');
    expect(signal.aborted).toBe(false);
    await fireEvent.keyDown(window, { key: 'Escape' });
    await tick();
    expect(signal.aborted).toBe(true);

    pending.resolve({ data: hwReport('late-cpu') });
    await tick();
    await tick();
    expect(screen.queryByText('late-cpu')).toBeNull();
    expect(screen.queryByText('Loading hardware detail…')).toBeNull();
  });
});
