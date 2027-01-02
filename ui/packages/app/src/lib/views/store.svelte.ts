import type { ViewsDocument } from './document';
import { read, type Answer } from './read';

let answer = $state.raw<Answer<ViewsDocument> | null>(null);
let latest = 0;

/** The signed-in session's views document; `null` until orca has answered. */
export function viewsAnswer(): Answer<ViewsDocument> | null {
  return answer;
}

export function viewsDocument(): ViewsDocument | undefined {
  return answer?.kind === 'ok' ? answer.data : undefined;
}

/** Loads the document for whoever is signed in now; an older load still on its way is dropped. */
export async function loadViews(): Promise<void> {
  forgetViews();
  const load = latest;
  const loaded = await read<ViewsDocument>('/v1/views');
  if (load === latest) answer = loaded;
}

export function forgetViews(): void {
  latest++;
  answer = null;
}
