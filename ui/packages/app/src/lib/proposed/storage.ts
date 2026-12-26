import type {
  DiskGroup,
  DiskView,
  FolderLocationView,
  MountProtocol,
  MountSource,
  MountSummary,
  ReplicationPair,
  StorageDiskOverviewResponse,
  StorageMountOverviewResponse,
  StorageMountViewData,
  StorageMountViewResponse,
  StorageOverviewData,
  StorageOverviewResponse,
  StorageReplicationOverviewResponse,
  StorageSystemRow,
} from '$lib/client/types.gen';

export type {
  DiskGroup,
  DiskView,
  FolderLocationView,
  MountProtocol,
  MountSource,
  MountSummary,
  ReplicationPair,
  StorageSystemRow,
};

export type ScopeArgs = StorageOverviewData['body'];
export type StorageOverview = StorageOverviewResponse;
export type DiskList = StorageDiskOverviewResponse;
export type MountList = StorageMountOverviewResponse;
export type MountDetail = StorageMountViewResponse;
export type MountIdArgs = StorageMountViewData['body'];
export type ReplicationList = StorageReplicationOverviewResponse;
