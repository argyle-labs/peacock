import type { DesignActions, DesignData, Service, System } from './types';

const EMPTY: DesignData = {
  apps: [],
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

export function design(): DesignData {
  return source.data;
}

export function actions(): DesignActions {
  return source.actions;
}

export function provideDesign(data: DesignData, provided: DesignActions): void {
  source = { data, actions: provided };
}

export function systemById(id: string): System | undefined {
  return source.data.systems.find(s => s.id === id);
}

export function serviceById(id: string): Service | undefined {
  return source.data.services.find(s => s.id === id);
}

export function childSystems(id: string | null): System[] {
  return source.data.systems.filter(s => s.parent === id);
}

export function servicesOn(id: string): Service[] {
  return source.data.services.filter(s => s.host === id);
}

export function personName(id: string): string {
  return source.data.people.find(p => p.id === id)?.name ?? id;
}
