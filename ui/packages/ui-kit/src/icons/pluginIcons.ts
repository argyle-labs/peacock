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
  alpine: 'penguin',
  macos: 'workstation',
};

export function pluginIconUrl(name: string): string | undefined {
  const key = name.toLowerCase();
  return PLUGIN_ICONS[key] ?? PLUGIN_ICONS[SYSTEM_TYPE_ICONS[key] ?? ''];
}

export function systemTypeIcon(type: string): string | undefined {
  return SYSTEM_TYPE_ICONS[type.toLowerCase()];
}
