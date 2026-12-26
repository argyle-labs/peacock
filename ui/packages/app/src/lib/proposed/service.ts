import type {
  SeamKind,
  ServiceOverviewResponse,
  ServiceRow,
  ServiceSection,
  ServiceViewData,
  ServiceViewResponse,
} from '$lib/client/types.gen';

export type { SeamKind, ServiceRow, ServiceSection };

export type ServiceView = ServiceViewResponse;
export type ServiceList = ServiceOverviewResponse;
export type ServiceIdArgs = ServiceViewData['body'];
