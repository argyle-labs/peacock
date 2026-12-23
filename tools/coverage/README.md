# Operation coverage

`npm run coverage:operations` (from `ui/`, part of `npm run lint` and CI's check-ui job) maps every operation in the committed `ui/packages/app/openapi.json` to where the UI reaches it, and writes nothing unless asked:

- **Universal surface:** `/control/<verb>`, the form `ui/packages/app/src/lib/control/catalog.ts` builds from the operation's request schema. An operation the catalog cannot call (a path parameter, a non-JSON body, a method other than GET or POST) is listed as unreachable.
- **Dedicated screens:** every file under `ui/packages/app/src` outside the universal surface (`lib/control`, `lib/screens/control`, `routes/control`) that imports the operation's function from `$lib/client/sdk.gen`. Tests and Storybook stories do not count.

It prints the total, the reachable count and the share with a dedicated screen, and fails when:

1. an operation is unreachable from the UI;
2. an operation in `baseline.json` no longer has a dedicated screen, so the dedicated count only goes up;
3. `journeys/operations.json` is stale, or a new dedicated screen is not yet in `baseline.json`.

`npm run coverage:operations -- --write` records `journeys/operations.json` and raises `baseline.json`; it refuses while 1 or 2 fails. Tests: `npm run test:tools`.
