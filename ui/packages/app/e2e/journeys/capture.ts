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
// below the status bar, so every element is shifted down by the mask.
function structureOf(page: Page) {
  return page.evaluate(
    ({ roles, top }) => {
      const elements = Array.from(document.querySelectorAll<HTMLElement>('body *'));
      return elements.flatMap(element => {
        const role = element.getAttribute('role') ?? roles[element.tagName];
        if (!role || element.closest('[aria-hidden="true"]')) return [];
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0) return [];
        const text = (
          element.getAttribute('aria-label') ??
          element.getAttribute('alt') ??
          element.textContent ??
          ''
        )
          .replace(/\s+/g, ' ')
          .trim();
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
