import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import DateTimeField from './DateTimeField.svelte';
import ItemsField from './ItemsField.svelte';
import ListField from './ListField.svelte';
import NumberField from './NumberField.svelte';
import PickerField from './PickerField.svelte';
import SearchField from './SearchField.svelte';
import SecretField from './SecretField.svelte';
import SelectField from './SelectField.svelte';
import TextField from './TextField.svelte';
import ToggleField from './ToggleField.svelte';
import { reactiveProps } from './test-fixtures/reactiveProps.svelte';
import { localInputToUtc, utcToLocalInput } from '../utils/dateTime';

const options = [
  { value: 'small', label: 'Small' },
  { value: 'large', label: 'Large' },
];

describe('Field wiring', () => {
  const wiring = { label: 'Thing', required: true, description: 'About it.', error: 'Bad value.' };
  const cases = [
    ['TextField', () => render(TextField, wiring)],
    ['TextField multiline', () => render(TextField, { ...wiring, multiline: true })],
    ['NumberField', () => render(NumberField, wiring)],
    ['SelectField', () => render(SelectField, { ...wiring, options })],
    ['ToggleField', () => render(ToggleField, wiring)],
    ['SecretField', () => render(SecretField, wiring)],
    ['DateTimeField', () => render(DateTimeField, wiring)],
  ] as const;

  it.each(cases)('%s associates its label, description and error', (_name, mount) => {
    mount();
    const control = screen.getByLabelText(/^Thing/);
    expect(control).toHaveAccessibleDescription('About it. Bad value.');
    expect(control).toHaveAttribute('aria-invalid', 'true');
    expect(control).toHaveAttribute('aria-required', 'true');
  });

  it('adds no error or description wiring when there is none', () => {
    render(TextField, { label: 'Thing' });
    const control = screen.getByLabelText('Thing');
    expect(control).not.toHaveAttribute('aria-describedby');
    expect(control).not.toHaveAttribute('aria-invalid');
    expect(control).not.toHaveAttribute('aria-required');
  });
});

describe('NumberField', () => {
  it('is empty for null, and reports null again when cleared', async () => {
    const props = reactiveProps<{ label: string; value: number | null }>({
      label: 'Count',
      value: null,
    });
    render(NumberField, { props });
    const input = screen.getByLabelText('Count');
    expect(input).toHaveValue(null);
    await userEvent.type(input, '0');
    expect(props.value).toBe(0);
    await userEvent.clear(input);
    expect(props.value).toBeNull();
  });
});

describe('SelectField', () => {
  it('offers an empty choice that reports null when not required', async () => {
    const props = reactiveProps({ label: 'Size', options, value: 'small' });
    render(SelectField, { props });
    await userEvent.selectOptions(screen.getByLabelText('Size'), 'None');
    expect(props.value).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Size'), 'Large');
    expect(props.value).toBe('large');
  });

  it('has no empty choice when required, and does not pick one for the user', () => {
    render(SelectField, { label: 'Size', options, required: true });
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['Small', 'Large']);
    expect(screen.getByLabelText(/^Size/)).toBeInvalid();
  });
});

describe('ToggleField', () => {
  it('flips its value from its label', async () => {
    const props = reactiveProps({ label: 'Alerts', value: false });
    render(ToggleField, { props });
    await userEvent.click(screen.getByText('Alerts'));
    expect(props.value).toBe(true);
    expect(screen.getByRole('switch', { name: 'Alerts' })).toBeChecked();
  });
});

describe('SecretField', () => {
  it('stays masked until revealed and never writes the value into markup', async () => {
    const { container } = render(SecretField, { label: 'Key', value: 'sample-value' });
    const input = screen.getByLabelText('Key');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(container.innerHTML).not.toContain('sample-value');

    await userEvent.click(screen.getByRole('button', { name: 'Show Key' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('sample-value');
    expect(container.innerHTML).not.toContain('sample-value');

    await userEvent.click(screen.getByRole('button', { name: 'Hide Key' }));
    expect(input).toHaveAttribute('type', 'password');
  });
});

describe('DateTimeField', () => {
  beforeEach(() => {
    vi.stubEnv('TZ', 'America/New_York');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['2030-01-15T12:30:00Z', '2030-01-15T07:30'],
    ['2030-07-15T02:30:00Z', '2030-07-14T22:30'],
    ['2030-07-15T02:30:09Z', '2030-07-14T22:30:09'],
  ])('round trips %s through local time', (utc, local) => {
    expect(utcToLocalInput(utc)).toBe(local);
    expect(localInputToUtc(local)).toBe(utc);
  });

  it('shows local time and reports UTC', async () => {
    const props = reactiveProps<{ label: string; value: string | null }>({
      label: 'Starts',
      value: '2030-01-15T12:30:00Z',
    });
    render(DateTimeField, { props });
    const input = screen.getByLabelText('Starts');
    expect(input).toHaveValue('2030-01-15T07:30');
    await userEvent.clear(input);
    expect(props.value).toBeNull();
    await userEvent.type(input, '2030-07-14T22:30');
    expect(props.value).toBe('2030-07-15T02:30:00Z');
  });
});

describe('ListField', () => {
  it('adds a focused row, edits it, and removes the chosen one', async () => {
    const props = reactiveProps({ label: 'Tags', value: ['a', 'b', 'c'] });
    render(ListField, { props });
    await userEvent.click(screen.getByRole('button', { name: 'Add to Tags' }));
    expect(screen.getByLabelText('Tags 4')).toHaveFocus();
    await userEvent.keyboard('d');
    expect(props.value).toEqual(['a', 'b', 'c', 'd']);

    await userEvent.click(screen.getByRole('button', { name: 'Remove Tags 2' }));
    expect(props.value).toEqual(['a', 'c', 'd']);
    expect(screen.getByLabelText('Tags 2')).toHaveValue('c');
    expect(screen.getByLabelText('Tags 2')).toHaveFocus();
  });

  it('moves focus to the add button once the last row is gone', async () => {
    render(ListField, { label: 'Tags', value: ['a'] });
    await userEvent.click(screen.getByRole('button', { name: 'Remove Tags 1' }));
    expect(screen.getByRole('button', { name: 'Add to Tags' })).toHaveFocus();
  });

  it('puts a row error on its own row', () => {
    render(ListField, { label: 'Tags', value: ['a', 'b'], rowErrors: [undefined, 'Taken.'] });
    expect(screen.getByLabelText('Tags 1')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText('Tags 2')).toHaveAccessibleDescription('Taken.');
  });
});

describe('SearchField', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports once after typing settles, and clears at once', async () => {
    const user = userEvent.setup({ advanceTimers: ms => vi.advanceTimersByTime(ms) });
    const onchange = vi.fn();
    render(SearchField, { label: 'Find', delay: 200, onchange });
    const input = screen.getByRole('searchbox', { name: 'Find' });
    await user.type(input, 'abc');
    vi.advanceTimersByTime(199);
    expect(onchange).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onchange.mock.calls).toEqual([['abc']]);

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onchange.mock.calls).toEqual([['abc'], ['']]);
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
  });

  it('drops a pending report when it goes away', async () => {
    const user = userEvent.setup({ advanceTimers: ms => vi.advanceTimersByTime(ms) });
    const onchange = vi.fn();
    const { unmount } = render(SearchField, { label: 'Find', onchange });
    await user.type(screen.getByRole('searchbox'), 'abc');
    unmount();
    vi.runAllTimers();
    expect(onchange).not.toHaveBeenCalled();
  });
});

describe('ListField rows', () => {
  it('offers only the options it is given', async () => {
    const props = reactiveProps({ label: 'Sizes', value: ['small'], options });
    render(ListField, { props });
    await userEvent.selectOptions(screen.getByLabelText('Sizes 1'), 'Large');
    expect(props.value).toEqual(['large']);
  });
});

describe('ItemsField', () => {
  it('adds a blank item and removes the chosen one', async () => {
    const props = reactiveProps({
      label: 'Loans',
      value: [{ to: 'Ada' }, { to: 'Grace' }],
      blank: () => ({ to: '' }),
      children: createRawSnippet<[number]>(i => ({
        render: () => `<input aria-label="To ${i()}" />`,
      })),
    });
    render(ItemsField<{ to: string }>, { props });
    await userEvent.click(screen.getByRole('button', { name: 'Add to Loans' }));
    expect(props.value).toHaveLength(3);
    expect(screen.getByLabelText('To 2')).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Loans 1' }));
    expect(props.value).toEqual([{ to: 'Grace' }, { to: '' }]);
    expect(screen.getByRole('button', { name: 'Add to Loans' })).toHaveFocus();
  });
});

describe('PickerField', () => {
  const shelves = [
    { value: 's1', label: 'By the window' },
    { value: 's2', label: 'In the hall' },
  ];

  it('searches, chooses with the keyboard, and clears', async () => {
    const onsearch = vi.fn();
    const props = reactiveProps<{
      label: string;
      value: string | null;
      options: typeof shelves;
      onsearch: (text: string) => void;
      delay: number;
    }>({ label: 'Shelf', value: null, options: shelves, onsearch, delay: 0 });
    render(PickerField, { props });
    const input = screen.getByRole('combobox', { name: 'Shelf' });
    await userEvent.type(input, 'in');
    await vi.waitFor(() => {
      expect(onsearch).toHaveBeenLastCalledWith('in');
    });
    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(props.value).toBe('s2');
    expect(input).toHaveValue('In the hall');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(screen.getByRole('button', { name: 'Clear Shelf' }));
    expect(props.value).toBeNull();
    expect(input).toHaveValue('');
  });

  it('puts the chosen name back when a search is left unfinished', async () => {
    render(PickerField, {
      label: 'Shelf',
      value: 's9',
      valueLabel: 'In the attic',
      options: shelves,
      onsearch: () => undefined,
    });
    const input = screen.getByRole('combobox');
    await userEvent.type(input, 'zzz');
    await userEvent.tab();
    expect(input).toHaveValue('In the attic');
  });
});
