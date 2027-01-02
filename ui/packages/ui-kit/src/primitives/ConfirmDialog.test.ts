import { render, screen, fireEvent } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import ConfirmDialog from './ConfirmDialog.svelte';

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
});

function mount(busy = false) {
  const onconfirm = vi.fn();
  const oncancel = vi.fn();
  const { rerender } = render(ConfirmDialog, {
    open: true,
    title: 'Remove it?',
    confirmLabel: 'Remove',
    busy,
    onconfirm,
    oncancel,
    children: createRawSnippet(() => ({ render: () => '<p>Gone for good.</p>' })),
  });
  return { onconfirm, oncancel, rerender, dialog: screen.getByRole('dialog') };
}

describe('ConfirmDialog', () => {
  it('is named by its title and confirms without also cancelling', async () => {
    const { onconfirm, oncancel, rerender, dialog } = mount();
    expect(dialog).toHaveAccessibleName('Remove it?');
    await fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onconfirm).toHaveBeenCalledTimes(1);
    await rerender({ open: false });
    expect(oncancel).not.toHaveBeenCalled();
  });

  it('cancels once when dismissed', async () => {
    const { oncancel, dialog } = mount();
    (dialog as HTMLDialogElement).close();
    expect(oncancel).toHaveBeenCalledTimes(1);
    await fireEvent.click(screen.getByRole('button', { name: 'Cancel', hidden: true }));
    expect(oncancel).toHaveBeenCalledTimes(2);
  });

  it('cannot be confirmed or dismissed while busy', async () => {
    const { oncancel, onconfirm, dialog } = mount(true);
    for (const name of ['Cancel', 'Remove', 'Close']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
    expect(await fireEvent(dialog, new Event('cancel', { cancelable: true }))).toBe(false);
    (dialog as HTMLDialogElement).close();
    await fireEvent.click(dialog);
    expect(dialog).toHaveAttribute('open');
    expect(oncancel).not.toHaveBeenCalled();
    expect(onconfirm).not.toHaveBeenCalled();
  });
});
