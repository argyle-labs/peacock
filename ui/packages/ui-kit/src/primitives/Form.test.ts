import { render, screen, fireEvent } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import FormHarness from './test-fixtures/FormHarness.svelte';

describe('Form', () => {
  it('ignores further submits until the first one finishes', async () => {
    let finish: () => void = () => undefined;
    const onsubmit = vi.fn(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        }),
    );
    render(FormHarness, { onsubmit });
    const form = screen.getByRole('form', { name: 'Harness form' });
    await fireEvent.submit(form);
    await fireEvent.submit(form);
    expect(onsubmit).toHaveBeenCalledTimes(1);
    expect(form).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button')).toBeDisabled();

    finish();
    await vi.waitFor(() => {
      expect(form).toHaveAttribute('aria-busy', 'false');
    });
    await fireEvent.submit(form);
    expect(onsubmit).toHaveBeenCalledTimes(2);
  });

  it('ignores submits while the caller says it is busy', async () => {
    const onsubmit = vi.fn();
    render(FormHarness, { onsubmit, busy: true });
    await fireEvent.submit(screen.getByRole('form'));
    expect(onsubmit).not.toHaveBeenCalled();
  });

  it('announces a form-level error', () => {
    render(FormHarness, { onsubmit: vi.fn(), error: 'Not saved.' });
    expect(screen.getByRole('alert')).toHaveTextContent('Not saved.');
  });

  it('groups nested fields under a legend, edits the object, and disables them together', async () => {
    const { rerender } = render(FormHarness, { onsubmit: vi.fn() });
    expect(screen.getByRole('group', { name: 'Address' })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Town'), '!');
    expect(screen.getByRole('button')).toHaveTextContent('Save Exampleton!');
    await rerender({ disabled: true });
    expect(screen.getByLabelText('Town')).toBeDisabled();
  });
});
