const bundled = import.meta.glob<string>('./plugins/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

export const PLUGIN_ICONS: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(bundled).map(([path, url]) => [
    path.slice('./plugins/'.length, -'.svg'.length),
    url,
  ]),
);

const SYSTEM_TYPE_ICONS: Readonly<Record<string, string>> = {
  unraid: 'unraid',
  'proxmox-ve': 'proxmox',
  proxmox: 'proxmox',
  linux: 'penguin',
};

export function pluginIconUrl(name: string): string | undefined {
  return PLUGIN_ICONS[name.toLowerCase()];
}

export function systemTypeIcon(type: string): string | undefined {
  return SYSTEM_TYPE_ICONS[type.toLowerCase()];
}
