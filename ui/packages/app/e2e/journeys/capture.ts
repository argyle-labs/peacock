import { test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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

// Bounds are in canvas coordinates: the web phone viewport is the canvas
// below the status bar, so every element is shifted down by the mask. Plain
// text outside any role is emitted as `text`, matching what a native
// accessibility tree shows.
function structureOf(page: Page) {
  return page.evaluate(
    ({ roles, top }) => {
      const elements = Array.from(document.querySelectorAll<HTMLElement>('body *'));
      const roleOf = (element: Element) => element.getAttribute('role') ?? roles[element.tagName];
      const ownText = (element: HTMLElement) =>
        Array.from(element.childNodes)
          .filter(node => node.nodeType === Node.TEXT_NODE)
          .map(node => node.textContent ?? '')
          .join(' ');
      const labelOf = (element: HTMLElement) =>
        element.getAttribute('aria-label') ??
        element.getAttribute('alt') ??
        ((element as HTMLInputElement).labels?.[0]?.textContent || null) ??
        element.textContent ??
        '';
      return elements.flatMap(element => {
        if (element.closest('[aria-hidden="true"]') || !element.checkVisibility()) return [];
        let role = roleOf(element);
        let text: string;
        if (role) text = labelOf(element);
        else {
          const insideRole = element.parentElement?.closest(
            Object.keys(roles).join(',') + ',[role]',
          );
          text = insideRole ? '' : ownText(element);
          role = 'text';
        }
        text = text.replace(/\s+/g, ' ').trim();
        if (role === 'text' && !text) return [];
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return [];
        return [
          {
            role,
            text,
            x: Math.round(box.x),
            y: Math.round(box.y) + top,
            width: Math.round(box.width),
            height: Math.round(box.height),
          },
        ];
      });
    },
    { roles: implicitRoles, top: MASK.top },
  );
}

export async function captureStep(page: Page, story: string, step: string) {
  if (!captureSteps[story]?.steps.includes(step)) {
    throw new Error(`${story} has no capture step "${step}" in journeys/steps.json`);
  }
  const root = process.env.JOURNEYS_CAPTURE;
  if (!root || test.info().project.name !== 'journeys-phone') return;
  const path = join(root, 'web-phone', story, `${step}.png`);
  mkdirSync(dirname(path), { recursive: true });
  await page.mouse.move(0, 0);
  await page.screenshot({ path, animations: 'disabled', caret: 'hide' });
  writeFileSync(path.replace(/\.png$/, '.json'), JSON.stringify(await structureOf(page), null, 2));
}
