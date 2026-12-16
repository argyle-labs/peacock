import { fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet, tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import Tooltip from './Tooltip.svelte';

const button = (attrs: string) =>
  createRawSnippet(() => ({ render: () => `<button ${attrs}>x</button>` }));

describe('Tooltip', () => {
  it('describes a control whose name differs from the tip', async () => {
    render(Tooltip, {
      props: { text: 'Search (/ or Ctrl K)', children: button('aria-label="Search"') },
    });
    await tick();
    expect(screen.getByRole('button')).toHaveAccessibleDescription('Search (/ or Ctrl K)');
  });

  it('adds no duplicate description when the label already says it', async () => {
    render(Tooltip, { props: { text: 'Home', children: button('aria-label="Home"') } });
    await tick();
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-describedby');
  });

  it('shows on focus and Escape dismisses it', async () => {
    render(Tooltip, { props: { text: 'Tip', children: button('aria-label="Go"') } });
    await fireEvent.focusIn(screen.getByRole('button'));
    await new Promise(r => setTimeout(r, 10));
    expect(screen.getByRole('tooltip', { hidden: true })).toHaveClass('visible');
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('tooltip', { hidden: true })).not.toHaveClass('visible');
  });

  it('opens to the right when asked', () => {
    render(Tooltip, {
      props: { text: 'Tip', placement: 'right', children: button('aria-label="Go"') },
    });
    expect(screen.getByRole('tooltip', { hidden: true })).toHaveClass('right');
  });
});
