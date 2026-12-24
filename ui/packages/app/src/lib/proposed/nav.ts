import type { Target, Text } from './plan';

export interface NavItem {
  id: string;
  label: string;
  icon: string;
  target: Target;
  children: NavItem[];
}

export interface NavSection {
  id: string;
  label: string;
  items: NavItem[];
}

export interface NavView {
  sections: NavSection[];
}

export interface NavSearchArgs {
  query: string;
}

export interface NavResult extends NavItem {
  section: string;
}

export interface NavResults {
  results: NavResult[];
  empty: Text;
}
