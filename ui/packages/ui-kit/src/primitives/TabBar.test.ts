import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { describe, it, expect } from 'vitest';
import TabBar from './TabBar.svelte';

const items = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
];

describe('TabBar', () => {
  it('moves selection, focus and the single tab stop with the keyboard', async () => {
    const { rerender } = render(TabBar, {
      items,
      value: 'a',
      ariaLabel: 'Sections',
      onchange: (value: string) => void rerender({ value }),
    });
    await userEvent.tab();
    for (const [key, name] of [
      ['{ArrowRight}', 'Beta'],
      ['{End}', 'Gamma'],
      ['{ArrowRight}', 'Alpha'],
      ['{ArrowLeft}', 'Gamma'],
      ['{Home}', 'Alpha'],
    ] as const) {
      await userEvent.keyboard(key);
      const tab = screen.getByRole('tab', { name, selected: true });
      expect(tab).toHaveFocus();
      expect(screen.getAllByRole('tab').filter(t => t.tabIndex === 0)).toEqual([tab]);
    }
  });

  it('labels the panel by the selected tab', () => {
    render(TabBar, {
      items,
      value: 'b',
      ariaLabel: 'Sections',
      onchange: () => undefined,
      children: createRawSnippet(() => ({ render: () => '<p>Body</p>' })),
    });
    const panel = screen.getByRole('tabpanel', { name: 'Beta' });
    expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-controls', panel.id);
  });
});
