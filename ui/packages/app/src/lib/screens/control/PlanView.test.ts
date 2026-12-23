import { fireEvent, render, screen } from '@testing-library/svelte';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Verb } from '$lib/control/catalog';
import PlanView from './PlanView.svelte';

const verb = (risk: Verb['risk']): Verb => ({
  name: 'backup.restore',
  operationId: 'backupRestore',
  path: '/api/v1/backup.restore',
  method: 'post',
  noun: 'backup',
  tag: 'backup',
  group: 'Backup',
  description: '',
  mutates: true,
  role: null,
  risk,
  input: [],
});

const preview = {
  kind: 'plan' as const,
  plan: {
    dryRun: true,
    tool: 'backup.restore',
    summary: 'Restore plex from last night',
    changes: [{ target: 'plex', action: 'overwrite', detail: null }],
    detailed: true,
    inputs: {},
    howToExecute: '',
  },
};

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
  HTMLDialogElement.prototype.close = vi.fn();
});

describe('PlanView', () => {
  it('shows the plan and confirms on click', async () => {
    const onConfirm = vi.fn();
    render(PlanView, {
      props: {
        verb: verb(null),
        preview,
        applied: null,
        busy: false,
        error: null,
        onConfirm,
        onClose: vi.fn(),
      },
    });
    expect(screen.getByText('Restore plex from last night')).toBeInTheDocument();
    expect(screen.getByText('overwrite')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Confirm', hidden: true }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('asks for the verb name before a high-risk verb applies', async () => {
    const onConfirm = vi.fn();
    render(PlanView, {
      props: {
        verb: verb('high'),
        preview,
        applied: null,
        busy: false,
        error: null,
        onConfirm,
        onClose: vi.fn(),
      },
    });
    const confirm = screen.getByRole('button', { name: 'Confirm', hidden: true });
    expect(confirm).toBeDisabled();
    await fireEvent.input(screen.getByLabelText('Type backup.restore to confirm'), {
      target: { value: 'backup.restore' },
    });
    expect(confirm).toBeEnabled();
    await fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
