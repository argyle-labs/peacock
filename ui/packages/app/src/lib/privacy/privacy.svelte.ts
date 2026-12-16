import { PrivacyMasker, type AliasTable } from './mask';

const ENABLED_KEY = 'orca-privacy';
const ALIASES_KEY = 'orca-privacy-aliases';

function readEnabled(): boolean {
  try {
    return localStorage.getItem(ENABLED_KEY) === 'on';
  } catch {
    return false;
  }
}

let enabled = $state(readEnabled());

export const masker = new PrivacyMasker({
  load() {
    try {
      const raw = localStorage.getItem(ALIASES_KEY);
      return raw ? (JSON.parse(raw) as AliasTable) : null;
    } catch {
      return null;
    }
  },
  save(table) {
    try {
      localStorage.setItem(ALIASES_KEY, JSON.stringify(table));
    } catch {
      /* storage blocked: aliases stay stable for this page only */
    }
  },
});

export function isPrivacyOn(): boolean {
  return enabled;
}

// Reloading drops every payload fetched under the old setting, so nothing
// unmasked stays on screen and nothing masked lingers after turning it off.
export function setPrivacy(
  on: boolean,
  reload: () => void = () => {
    location.reload();
  },
) {
  enabled = on;
  try {
    if (on) localStorage.setItem(ENABLED_KEY, 'on');
    else localStorage.removeItem(ENABLED_KEY);
  } catch {
    /* storage blocked */
  }
  reload();
}

export async function maskResponse(response: Response): Promise<Response> {
  if (!enabled) return response;
  const type = response.headers.get('content-type') ?? '';
  if (type.includes('json')) {
    const body: unknown = await response.json();
    return rebuild(response, JSON.stringify(masker.mask(body)));
  }
  if (type.startsWith('text/')) {
    return rebuild(response, masker.maskText(await response.text()));
  }
  return response;
}

function rebuild(response: Response, body: string): Response {
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}
