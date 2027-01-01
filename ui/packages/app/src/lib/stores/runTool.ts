// Tool dispatch: import the specific `sdk.gen` function by name, call it with
// its typed options, and hand the promise to `unwrap()`. Only that function is
// reachable from the caller's chunk, so the rest of the SDK tree-shakes away.
//
//    ```ts
//    import { configGet } from '$lib/client/sdk.gen';
//    import { unwrap } from '$lib/stores/runTool';
//    const r = await unwrap(configGet({ body: { noun, name } }));
//    ```
//
// Do not `import * as sdk from '$lib/client/sdk.gen'` here or in any caller of
// `unwrap`: the barrel import defeats tree-shaking.

/** Hey-api's uniform result envelope. */
export interface ToolResult<T> {
  data?: T | undefined;
  error?: unknown;
  response?: Response | undefined;
}

/**
 * Narrow a hey-api result envelope to its `data` payload. The global
 * client config sets `throwOnError: true`, so by the time we get here a
 * non-2xx has already thrown — this helper is just a typed `.data` pick.
 */
export async function unwrap<T>(promise: Promise<ToolResult<T>>): Promise<T> {
  const res = await promise;
  return res.data as T;
}
