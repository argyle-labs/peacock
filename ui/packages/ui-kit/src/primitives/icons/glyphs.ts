/** Icon names on a 24 by 24 grid, drawn as strokes. The one place a name gets its picture. */
const glyphs: Partial<Record<string, string>> = {
  accounts:
    'M3 5h18v14H3z M7 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M6 16c.5-2.5 5.5-2.5 6 0 M15 10h3 M15 14h3',
  activities: 'M3 12h4l3-8 4 16 3-8h4',
  alerts: 'M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7 M10 20h4',
  approvals: 'M8 4H5v17h14V4h-3 M8 2.5h8v4H8z M9 13.5l2.2 2.2L15.5 11',
  areas: 'M3 4h18v16H3z M3 12h8 M11 4v5 M11 15v5 M15 12h6',
  automations: 'M13 2L4 14h7l-1 8 9-12h-7z',
  backups: 'M4 4v5h5 M4.5 9a8 8 0 1 1-.5 4 M12 8v4.5l3 2',
  certs: 'M6 9a6 6 0 1 0 12 0a6 6 0 1 0-12 0 M8.5 14L7 22l5-3 5 3-1.5-8',
  'ci-runners': 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M10 8.5v7l6-3.5z',
  dev: 'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
  devices: 'M3 5h12v9H3z M2 18h11 M17 9h5v11h-5z',
  'disk-guard': 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0z M4 6c0 4 16 4 16 0 M9 14.5l2 2 4-4',
  'hardening-policies': 'M12 2.5l8 3v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10v-6z M9 12l2 2 4-4',
  instances: 'M12 2.5l9 5-9 5-9-5z M3 12l9 5 9-5 M3 16.5l9 5 9-5',
  meshes:
    'M9.5 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0 M2.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0 M16.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0 M10.8 7.2L6.3 15.8 M13.2 7.2l4.5 8.6 M7.5 18h9',
  models: 'M7 7h10v10H7z M10 3v4 M14 3v4 M10 17v4 M14 17v4 M3 10h4 M3 14h4 M17 10h4 M17 14h4',
  mounts: 'M3 5h6l2 2.5h10V19H3z M12 10.5v5 M9.5 13h5',
  networks: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0 M3 12h18 M12 3c5 5 5 13 0 18c-5-5-5-13 0-18z',
  plugins: 'M9 3v5 M15 3v5 M6 8h12v3a6 6 0 0 1-12 0z M12 17v4',
  profiles: 'M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M4.5 21c0-8 15-8 15 0',
  releases: 'M3 12.5V4h8.5l9 9-8 8z M7.5 8.5h.01',
  routes:
    'M3.5 19a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0 M15.5 5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0 M8.5 19H16a3.5 3.5 0 0 0 0-7H8a3.5 3.5 0 0 1 0-7h7.5',
  rules: 'M3 5h18l-7 8.5V20l-4-2v-4.5z',
  'secret-holders':
    'M4 4h16v15H4z M7 19v2 M17 19v2 M8.5 11.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0 M12 8v1.5',
  secrets: 'M4 15a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M11 12l9-9 M16 7l3 3',
  sessions: 'M14 4h6v16h-6 M3 12h11 M10 8l4 4-4 4',
  settings:
    'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M13 7a2 2 0 1 0 4 0a2 2 0 1 0-4 0 M7 17a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  shares: 'M3 5h6l2 2.5h10V19H3z',
  signup: 'M5 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M2 21c0-8 14-8 14 0 M19 8v6 M16 11h6',
  storage: 'M4 6c0-4 16-4 16 0v12c0 4-16 4-16 0z M4 6c0 4 16 4 16 0 M4 12c0 4 16 4 16 0',
  systems: 'M3 4h18v7H3z M3 13h18v7H3z M7 7.5h.01 M7 16.5h.01',
  titles: 'M3 4h18v16H3z M7 4v16 M17 4v16 M3 9h4 M3 15h4 M17 9h4 M17 15h4',
  topology: 'M9 3h6v5H9z M2 16h6v5H2z M16 16h6v5h-6z M12 8v4 M5 16v-4h14v4',
  users:
    'M5 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0 M2 21c0-8 14-8 14 0 M16 4.5a4 4 0 0 1 0 7 M18.5 14.5c2.3 1 3.5 3.2 3.5 6.5',
  workloads: 'M12 2.5l9 4.8v9.4l-9 4.8-9-4.8V7.3z M3 7.3l9 4.9 9-4.9 M12 12.2v9.3',
};

const generic = 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z';

export const iconNames: string[] = Object.keys(glyphs);

export function glyphOf(name: string | null | undefined): string {
  return (name && Object.hasOwn(glyphs, name) ? glyphs[name] : undefined) ?? generic;
}
