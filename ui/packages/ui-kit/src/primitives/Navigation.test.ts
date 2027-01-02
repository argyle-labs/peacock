import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ActionMenu from './ActionMenu.svelte';
import CommandMenu from './CommandMenu.svelte';
import Icon from './Icon.svelte';
import { glyphOf, iconNames } from './icons/glyphs';
import Link from './Link.svelte';
import LiveStatus from './LiveStatus.svelte';
import NavList from './NavList.svelte';
import PageHeader from './PageHeader.svelte';

const text = (value: string) => createRawSnippet(() => ({ render: () => `<span>${value}</span>` }));

describe('NavList', () => {
  it('lists each group by title and marks the current page', () => {
    render(NavList, {
      ariaLabel: 'Main',
      current: '/b',
      groups: [
        { key: 'one', title: 'One', items: [{ key: 'a', label: 'Alpha', href: '/a' }] },
        { key: 'two', title: 'Two', items: [{ key: 'b', label: 'Beta', href: '/b' }] },
      ],
    });
    expect(screen.getByRole('list', { name: 'Two' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Alpha' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Beta' })).toHaveAttribute('aria-current', 'page');
  });
});

describe('CommandMenu', () => {
  const entries = [
    { key: 'a', label: 'Alpha', group: 'One' },
    { key: 'b', label: 'Beta', group: 'Two' },
    { key: 'c', label: 'Better', group: 'Two' },
  ];
  const props = { open: true, ariaLabel: 'Go to', placeholder: 'Search', emptyText: 'Nothing' };

  beforeEach(() => {
    // jsdom has no layout, so it leaves this out.
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('filters, moves with the arrow keys and selects with Enter', async () => {
    const onselect = vi.fn();
    const onclose = vi.fn();
    render(CommandMenu, { ...props, entries, onselect, onclose });
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'bet{ArrowDown}');
    expect(screen.getAllByRole('option')).toHaveLength(2);
    const active = screen.getByRole('option', { selected: true });
    expect(active).toHaveTextContent('Better');
    expect(input).toHaveAttribute('aria-activedescendant', active.id);
    await userEvent.keyboard('{Enter}');
    expect(onselect).toHaveBeenCalledWith(entries[2]);
    expect(onclose).toHaveBeenCalled();
  });

  it('says when nothing matches and closes on Escape', async () => {
    const onclose = vi.fn();
    render(CommandMenu, { ...props, entries, onselect: vi.fn(), onclose });
    await userEvent.type(screen.getByRole('combobox'), 'zzz');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing');
    await userEvent.keyboard('{Escape}');
    expect(onclose).toHaveBeenCalled();
  });
});

describe('Icon', () => {
  it('draws one picture per name and the generic one for any other', () => {
    const pictures = iconNames.map(glyphOf);
    expect(new Set(pictures).size).toBe(iconNames.length);
    expect(pictures).not.toContain(glyphOf('no such icon'));
    for (const name of [undefined, null, '', 'constructor'])
      expect(glyphOf(name)).toBe(glyphOf('no such icon'));
  });

  it('is hidden from assistive technology', () => {
    const { container } = render(Icon, { name: 'storage' });
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});

describe('Link and PageHeader', () => {
  it('renders a link to its href', () => {
    render(Link, { href: '/a', children: text('Alpha') });
    expect(screen.getByRole('link', { name: 'Alpha' })).toHaveAttribute('href', '/a');
  });

  it('titles the page with its level one heading', () => {
    render(PageHeader, { title: 'Notebooks', description: 'On the shelf' });
    expect(screen.getByRole('heading', { level: 1, name: 'Notebooks' })).toBeVisible();
    expect(screen.getByText('On the shelf')).toBeVisible();
  });
});

describe('ActionMenu', () => {
  it('opens, reports the choice and closes', async () => {
    const onselect = vi.fn();
    render(ActionMenu, { label: 'Actions', actions: [{ key: 'lend', label: 'Lend' }], onselect });
    const trigger = screen.getByRole('button', { name: 'Actions' });
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Lend' }));
    expect(onselect).toHaveBeenCalledWith('lend');
    expect(screen.queryByRole('button', { name: 'Lend' })).toBeNull();
  });
});

describe('LiveStatus', () => {
  it('is quiet while all is well', () => {
    render(LiveStatus, { onshow: vi.fn() });
    expect(screen.getByRole('status')).toHaveTextContent('');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says it is not live, and keeps the focus when changes are shown', async () => {
    const onshow = vi.fn();
    render(LiveStatus, { offline: true, updated: true, onshow });
    expect(screen.getByText('Not live')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Updated, show changes' }));
    expect(onshow).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveFocus();
  });
});
