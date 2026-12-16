import { isPrivacyOn, masker } from '$lib/privacy/privacy.svelte';
import type { DesignActions, DesignData, NodeKind, Service, System } from './types';

const EMPTY: DesignData = {
  systems: [],
  services: [],
  media: [],
  myServices: {},
  requests: [],
  notifications: [],
  issues: [],
  mediaTypes: [],
  catalog: [],
  sources: [],
  people: [],
  groups: [],
  jobs: [],
  home: {
    room: '',
    scenes: [],
    activeScene: null,
    lights: [],
    playing: { device: '', title: '', position: '', paused: true },
  },
  serviceTypes: [],
  setupKey: '',
};

const NO_ACTIONS: DesignActions = {
  applyUpdate: () => undefined,
  saveSetting: () => undefined,
  setChannel: () => undefined,
  saveBackup: () => undefined,
  runBackup: () => undefined,
  scan: () => undefined,
  mount: () => undefined,
  unmount: () => undefined,
  setRunning: () => undefined,
  requestAccess: () => undefined,
  requestMediaType: () => undefined,
  decide: () => undefined,
  markRead: () => undefined,
  approvePluginUpdate: () => undefined,
  installPlugin: () => undefined,
  setSourceTrusted: () => undefined,
  invite: () => undefined,
  setPersonStatus: () => undefined,
  setGrant: () => undefined,
  cancelJob: () => undefined,
  restore: () => '',
  setLight: () => undefined,
  runScene: () => undefined,
  togglePlayback: () => undefined,
  createService: () => '',
  saveServiceSetting: () => undefined,
};

export function emptyDesign(): DesignData {
  return structuredClone(EMPTY);
}

export function noActions(): DesignActions {
  return { ...NO_ACTIONS };
}

let source = $state<{ data: DesignData; actions: DesignActions }>({
  data: EMPTY,
  actions: NO_ACTIONS,
});

const KIND_PREFIX: Record<NodeKind, string> = {
  gateway: 'router-',
  switch: 'net-',
  host: 'host-',
  vm: 'vm-',
  lxc: 'lxc-',
  device: 'device-',
};

export function learnInventory(data: DesignData): void {
  if (data.systems.length === 0) return;
  masker.learn([
    ...data.systems.map(s => ({ name: s.name, prefix: KIND_PREFIX[s.kind] })),
    ...data.services.map(s => ({ name: s.name, prefix: 'service-' })),
    ...data.people.map(p => ({ name: p.name, prefix: 'user ' })),
  ]);
}

const masked = $derived.by(() => {
  if (!isPrivacyOn()) return source.data;
  learnInventory(source.data);
  return masker.mask<DesignData>($state.snapshot(source.data));
});

export function design(): DesignData {
  return masked;
}

export function actions(): DesignActions {
  return source.actions;
}

export function provideDesign(data: DesignData, provided: DesignActions): void {
  if (isPrivacyOn()) learnInventory(data);
  source = { data, actions: provided };
}

export function systemById(id: string): System | undefined {
  return masked.systems.find(s => s.id === id);
}

export function serviceById(id: string): Service | undefined {
  return masked.services.find(s => s.id === id);
}

export function childSystems(id: string | null): System[] {
  return masked.systems.filter(s => s.parent === id);
}

export function servicesOn(id: string): Service[] {
  return masked.services.filter(s => s.host === id);
}

export function personName(id: string): string {
  return masked.people.find(p => p.id === id)?.name ?? id;
}
