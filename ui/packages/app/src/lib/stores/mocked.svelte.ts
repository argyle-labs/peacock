let issues = $state<string[]>([]);

export function noteMocked(issue: string | null) {
  if (issue && !issues.includes(issue)) issues = [...issues, issue];
}

export function mockedIssues(): string[] {
  return issues;
}

export function clearMocked() {
  issues = [];
}
