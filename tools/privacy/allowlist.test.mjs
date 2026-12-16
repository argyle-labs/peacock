import { strict as assert } from "node:assert";
import { it } from "node:test";
import { operationIds, readOperations, render } from "./allowlist.ts";

const spec = {
  paths: {
    "/api/auth/web/me": { get: {} },
    "/api/auth/web/signin": { post: {} },
    "/api/auth/web/signup": { post: {} },
    "/api/v1/system.list": { post: {}, delete: {}, put: {} },
    "/api/v1/system.update": { post: {} },
    "/api/v1/files.read": { post: {} },
    "/api/v1/files.search": { post: {} },
    "/api/v1/service.instance.audit": { post: {} },
    "/api/v1/files.tree": { post: {} },
  },
};

void it("allows only spec reads plus the health probe", () => {
  assert.deepEqual(readOperations(spec), [
    "GET /api/auth/web/me",
    "GET /api/health",
    "POST /api/auth/web/signin",
    "POST /api/v1/files.tree",
    "POST /api/v1/system.list",
  ]);
});

void it("rejects a mutating method on a read-verb path", () => {
  const operations = readOperations(spec);
  assert.ok(!operations.includes("DELETE /api/v1/system.list"));
  assert.ok(!operations.includes("PUT /api/v1/system.list"));
});

void it("renders a typed set", () => {
  assert.equal(
    render(["GET /a"], ["notify.list"]),
    "export const READ_OPERATIONS: ReadonlySet<string> = new Set([\n  'GET /a',\n]);\n\n" +
      "export const OPERATION_IDS: ReadonlySet<string> = new Set([\n  'notify.list',\n]);\n",
  );
});

void it("lists every v1 operation id", () => {
  assert.deepEqual(
    operationIds({
      paths: {
        "/api/v1/system.update": {},
        "/api/v1/notify.list": {},
        "/api/health": {},
      },
    }),
    ["notify.list", "system.update"],
  );
});
