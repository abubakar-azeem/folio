import test, { after } from "node:test";
import assert from "node:assert/strict";
import { rolldown } from "rolldown";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
const folder = mkdtempSync("./.test-");
process.env.TURSO_DATABASE_URL = "file:" + folder + "/test.db";
delete process.env.TURSO_AUTH_TOKEN;
await import("../scripts/init.mjs");
const bundler = await rolldown({
  input: "app/api/docs/route.ts",
  external: ["@libsql/client"],
});
await bundler.write({ file: folder + "/route.mjs", format: "esm" });
await bundler.close();
const { POST } = await import("../" + folder + "/route.mjs");
after(() => rmSync(folder, { recursive: true, force: true }));
const worker = {
  dispatchFetch: (url, options) => POST(new Request(url, options)),
};
function workspace() {
  const workspace = crypto.randomUUID();
  return async (user, action, fields = {}, status = 200) => {
    const res = await worker.dispatchFetch("http://localhost/api/docs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspace, user, action, ...fields }),
    });
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data));
    return data;
  };
}
test("owner grants and revokes access, editor cannot reshare, viewer cannot write", async () => {
  const call = workspace();
  await call("maya", "list");
  const draft = { title: "Notes", body: "<h1>Decisions</h1>" };
  const { id } = await call("maya", "new", draft);
  assert.ok(!(await call("sam", "list")).some((d) => d.id === id));
  const grants = { sam: "editor", lina: "viewer" };
  await call("maya", "share", { id, version: 1, grants });
  await call("sam", "share", { id, version: 2, grants: {} }, 403);
  await call("lina", "save", { ...draft, id, version: 2 }, 403);
  await call("sam", "save", { ...draft, title: "Updated", id, version: 2 });
  const saved = (await call("lina", "list")).find((d) => d.id === id);
  assert.equal(saved.title, "Updated");
  assert.equal(saved.body, draft.body);
  await call("maya", "share", { id, version: 3, grants: {} });
  await call("sam", "save", { ...draft, id, version: 4 }, 403);
  assert.ok(!(await call("lina", "list")).some((d) => d.id === id));
});
test("only one of two concurrent writes wins", async () => {
  const call = workspace();
  const [doc] = await call("maya", "list");
  const writes = await Promise.allSettled(
    ["First", "Second"].map((title) => call("maya", "save", { ...doc, title })),
  );
  assert.equal(writes.filter((w) => w.status === "fulfilled").length, 1);
  assert.match(
    writes.find((w) => w.status === "rejected").reason.message,
    /newer version/,
  );
  assert.equal(
    (await call("maya", "list")).find((d) => d.id === doc.id).version,
    2,
  );
});
test("rejects invalid input and cross-workspace writes", async () => {
  const call = workspace();
  await call("maya", "new", { title: "  ", body: "" }, 400);
  await call("unknown", "list", {}, 400);
  const doc = { title: "Draft", body: "" };
  const { id } = await call("maya", "new", doc);
  await workspace()("maya", "save", { id, version: 1, ...doc }, 404);
});
test("guest links isolate one document and support independent revocation", async () => {
  const owner = workspace(),
    guest = workspace();
  const [doc] = await owner("maya", "list");
  const id = doc.id;
  await owner("sam", "createLink", { id, permission: "editor" }, 403);
  const { viewer } = await owner("maya", "createLink", {
    id,
    permission: "viewer",
  });
  const { editor } = await owner("maya", "createLink", {
    id,
    permission: "editor",
  });
  const rows = await guest("other", "list", { token: viewer });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].permission, "viewer");
  assert.equal(rows[0].workspace, undefined);
  assert.ok(!JSON.stringify(rows).includes(editor));
  const change = {
    id,
    version: doc.version,
    title: "Shared update",
    body: "<b>Done</b>",
  };
  await guest("maya", "save", { ...change, token: viewer }, 403);
  await guest("maya", "save", { ...change, id: "notes", token: editor }, 403);
  await guest("maya", "links", { id, token: editor }, 403);
  await guest("other", "save", { ...change, token: editor });
  assert.equal(
    (await owner("maya", "list")).find((d) => d.id === id).title,
    change.title,
  );
  await owner("maya", "revokeLink", { id, permission: "editor" });
  await guest("other", "save", { ...change, version: 2, token: editor }, 404);
  assert.equal(
    (await guest("other", "list", { token: viewer }))[0].body,
    change.body,
  );
});
