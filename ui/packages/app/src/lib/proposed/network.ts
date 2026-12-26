import type {
  ContextColumn,
  ProviderHealth,
  Realization,
  RealizationContext,
  RouteOverviewResponse,
  RouteRow,
  RouteSummary,
  RouteViewData,
  RouteViewResponse,
} from '$lib/client/types.gen';

export type {
  ContextColumn,
  ProviderHealth,
  Realization,
  RealizationContext,
  RouteRow,
  RouteSummary,
};

export type RouteIndex = RouteOverviewResponse;
export type EntityRoutes = RouteViewResponse;
export type EntityArgs = RouteViewData['body'];
