import type { DesignActions, DesignData, Service, System } from './types';

const EMPTY: DesignData = {
  systems: [],
  services: [],
  media: [],
  myServices: {},
  requests: [],
  notifications: [],
  issues: [],
  mediaTypes: [],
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
};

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
