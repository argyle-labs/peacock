import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import Chip from './Chip.svelte';
import Card from './Card.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

describe('Chip', () => {
  it('is a pressed toggle button when clickable', async () => {
    const onclick = vi.fn();
    render(Chip, { props: { selected: true, onclick, children: text('Movies') } });
    const chip = screen.getByRole('button', { name: 'Movies' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chip);
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('is static text without a handler', () => {
    render(Chip, { props: { children: text('Static') } });
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('Card', () => {
  it('names its region by title and shows the count', () => {
    render(Card, { props: { title: 'Libraries', count: 3, children: text('body') } });
    const region = screen.getByRole('region', { name: 'Libraries' });
    expect(region).toHaveTextContent('3');
  });
});
