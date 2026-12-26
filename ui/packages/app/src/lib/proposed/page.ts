import type {
  AccountCredentialRevealData,
  Block,
  ChartSlice,
  ChartUnit,
  HomeViewResponse,
  PluginViewData,
  Progress,
  RevealedCredential,
  Row,
  ScopeOption,
  Series,
  SeriesPoint,
  StageView,
  TopologyNode,
  TopologyNodeData,
  TopologyViewData,
  TopologyViewResponse,
  WorkloadViewData,
} from '$lib/client/types.gen';

export type {
  Block,
  ChartSlice,
  ChartUnit,
  Progress,
  RevealedCredential,
  Row,
  ScopeOption,
  Series,
  SeriesPoint,
  TopologyNode,
};

export type Stage = StageView;
export type SeamPage = HomeViewResponse;
export type TopologyView = TopologyViewResponse;
export type FilterArgs = TopologyViewData['body'];
export type NodeArgs = TopologyNodeData['body'];
export type WorkloadIdArgs = WorkloadViewData['body'];
export type PluginNameArgs = PluginViewData['body'];
export type CredentialArgs = AccountCredentialRevealData['body'];
