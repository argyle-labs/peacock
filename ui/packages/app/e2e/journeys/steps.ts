import { test } from '@playwright/test';

// Marks an acceptance criterion the journey walks but cannot yet assert,
// usually because orca does not offer what it needs (see the story's
// "Missing in orca"). It shows in the report instead of passing silently.
export function notAsserted(criterion: number, reason = 'not yet asserted') {
  test
    .info()
    .annotations.push({ type: 'not asserted', description: `criterion ${criterion}: ${reason}` });
}
