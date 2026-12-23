import type { Verb } from '$lib/control/catalog';

export const wake: Verb = {
  name: 'system.power.wake',
  operationId: 'systemPowerWake',
  path: '/api/v1/system.power.wake',
  method: 'post',
  noun: 'system.power',
  tag: 'system.power',
  group: 'System',
  description: 'Wake a sleeping system with a Wake-on-LAN packet.',
  mutates: true,
  role: null,
  risk: null,
  input: [
    {
      name: 'id',
      label: 'Id',
      required: true,
      nullable: false,
      description: null,
      defaultValue: undefined,
      field: { kind: 'ref', entity: 'system' },
    },
  ],
};

export const list: Verb = {
  ...wake,
  name: 'system.list',
  operationId: 'systemList',
  path: '/api/v1/system.list',
  noun: 'system',
  tag: 'system',
  description: 'Unified systems roster.',
  mutates: false,
  input: [
    {
      name: 'limit',
      label: 'Limit',
      required: false,
      nullable: true,
      description: 'Max items to return this page.',
      defaultValue: null,
      field: { kind: 'number', integer: true, minimum: 0, maximum: null },
    },
  ],
};
