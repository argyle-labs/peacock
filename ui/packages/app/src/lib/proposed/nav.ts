import type {
  NavItem,
  NavResult,
  NavSearchData,
  NavSearchResponse,
  NavSection,
  NavViewResponse,
} from '$lib/client/types.gen';

export type { NavItem, NavResult, NavSection };

export type NavView = NavViewResponse;
export type NavResults = NavSearchResponse;
export type NavSearchArgs = NavSearchData['body'];
