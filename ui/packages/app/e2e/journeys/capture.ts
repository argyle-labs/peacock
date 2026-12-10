import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import manifest from '../../../../../docs/journeys/platform.json' with { type: 'json' };
import { captureSteps, MASK } from './registry';

const implicitRoles: Record<string, string> = {
  A: 'link',
  BUTTON: 'button',
  H1: 'heading',
  H2: 'heading',
  H3: 'heading',
  H4: 'heading',
  H5: 'heading',
  H6: 'heading',
  INPUT: 'textbox',
  TEXTAREA: 'textbox',
  SELECT: 'combobox',
  IMG: 'img',
};

// Roles whose element is one item: its label is its text and nothing inside
// it is emitted again. Every other element is walked into.
const leafRoles = [
  'button',
  'link',
  'heading',
  'textbox',
  'combobox',
  'img',
  'alert',
  'status',
  'checkbox',
  'switch',
  'menuitem',
  'tab',
  'option',
];

// Walks the DOM in order and emits each leaf-role element and each run of
// plain text outside one, matching what a native accessibility tree shows.
// Bounds are in canvas coordinates: the web phone viewport is the canvas below
// the status bar, so every item is shifted down by the mask.
function structureOf(page: Page) {
  return page.evaluate(
    ({ roles, leaves, top }) => {
      interface Item {
        role: string;
        text: string;
        box: DOMRect;
      }
      const items: Item[] = [];
      const clean = (text: string) => text.replace(/\s+/g, ' ').trim();
      const visibleText = (node: Node): string => {
        if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
        if (!(node instanceof HTMLElement) || node.getAttribute('aria-hidden') === 'true')
          return '';
        return Array.from(node.childNodes).map(visibleText).join(' ');
      };
      const labelOf = (element: HTMLElement) =>
        element.getAttribute('aria-label') ??
        element.getAttribute('alt') ??
        (Array.from((element as HTMLInputElement).labels ?? [])
          .map(visibleText)
          .join(' ') ||
          visibleText(element));
      const visit = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = clean(node.textContent ?? '');
          if (!text) return;
          const range = document.createRange();
          range.selectNodeContents(node);
          items.push({ role: 'text', text, box: range.getBoundingClientRect() });
          return;
        }
        if (!(node instanceof HTMLElement)) return;
        const style = getComputedStyle(node);
        if (
          node.getAttribute('aria-hidden') === 'true' ||
          style.display === 'none' ||
          style.visibility === 'hidden'
        )
          return;
        if (node.id === 'svelte-announcer') return;
        if (node instanceof HTMLLabelElement && node.control) {
          if (node.contains(node.control)) visit(node.control);
          return;
        }
        const role = node.getAttribute('role') ?? roles[node.tagName];
        if (role && leaves.includes(role)) {
          items.push({ role, text: clean(labelOf(node)), box: node.getBoundingClientRect() });
          return;
        }
        node.childNodes.forEach(visit);
      };
      visit(document.body);
      return items
        .filter(({ box }) => box.width > 0 && box.height > 0)
        .map(({ role, text, box }) => ({
          role,
          text,
          x: Math.round(box.x),
          y: Math.round(box.y) + top,
          width: Math.round(box.width),
          height: Math.round(box.height),
        }));
    },
    { roles: implicitRoles, leaves: leafRoles, top: MASK.top },
  );
}

// Writes `<root>/web/<story>/<step>.<theme>.<viewport>.png`, plus the
// structure JSON for the content variant that the content check reads.
export async function captureStep(page: Page, story: string, step: string) {
  if (!captureSteps[story]?.steps.includes(step)) {
    throw new Error(`${story} has no capture step "${step}" in journeys/steps.json`);
  }
  const root = process.env['JOURNEYS_CAPTURE'];
  const { theme, viewport } = test.info().project.metadata as { theme?: string; viewport?: string };
  if (!root || !theme || !viewport) return;
  const path = join(root, 'web', story, `${step}.${theme}.${viewport}.png`);
  mkdirSync(dirname(path), { recursive: true });
  await page.mouse.move(0, 0);
  await page.screenshot({ path, animations: 'disabled', caret: 'hide' });
  if (theme === manifest.contentTheme && viewport === manifest.primaryViewport)
    writeFileSync(
      path.replace(/\.png$/, '.json'),
      JSON.stringify(await structureOf(page), null, 2),
    );
}
