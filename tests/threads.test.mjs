import assert from "node:assert/strict";
import test from "node:test";
import { CodexAppServerClient } from "../src/codex-runtime.mjs";

function stub(t) {
  const client = new CodexAppServerClient();
  const connection = {};
  t.mock.method(client, "ensureConnected", async options => {
    assert.equal(options.discoverModels, false);
    return connection;
  });
  t.mock.method(client, "sendRequestOn", async (conn, method, params) => {
    assert.equal(conn, connection);
    return { method, params };
  });
  return client;
}

test("thread inventory forwards optional filters including archived=false", async t => {
  const client = stub(t);
  assert.deepEqual(await client.listThreads(), { method: "thread/list", params: { limit: 20 } });
  const args = { limit: 3, cursor: "page2", cwd: process.cwd(), archived: false };
  assert.deepEqual(await client.listThreads(args), { method: "thread/list", params: args });
});

test("a metadata read does not request turns or start a new thread", async t => {
  const client = stub(t);
  assert.deepEqual(await client.readThread("sample", false), {
    method: "thread/read", params: { threadId: "sample", includeTurns: false },
  });
  assert.equal((await client.readThread("sample")).params.includeTurns, true);
});
