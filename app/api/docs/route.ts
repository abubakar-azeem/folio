import { db } from "../../database";
import { people, role, samples, type Doc, type User } from "../../model";

const error = (message: string, status = 400) =>
  Response.json({ error: message }, { status });
const validGrants = (value: unknown, owner: User) =>
  value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.entries(value).every(
    ([id, r]) =>
      Object.hasOwn(people, id) &&
      id !== owner &&
      (r === "viewer" || r === "editor"),
  );

export async function POST(request: Request) {
  const input = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!input) return error("Invalid request.");
  const {
    workspace,
    user,
    action,
    id,
    title,
    body,
    grants,
    version,
    token,
    permission,
  } = input;
  if (action === "new" || action === "save") {
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 100 ||
      typeof body !== "string" ||
      body.length > 500000
    )
      return error("Use a title of 1–100 characters and a smaller document.");
  }
  // Guest requests never receive the workspace key, grant list or other links.
  if (token !== undefined) {
    if (typeof token !== "string") return error("Invalid link.");
    const row = await db
      .prepare(
        "SELECT d.id,d.title,d.body,d.owner,d.version,d.updated,l.permission FROM links l JOIN documents d ON d.workspace=l.workspace AND d.id=l.document WHERE l.token=?",
      )
      .bind(token)
      .first();
    if (!row) return error("This link is invalid or has been revoked.", 404);
    if (action === "list") return Response.json([{ ...row, grants: {} }]);
    if (action !== "save" || row.permission !== "editor" || row.id !== id)
      return error("This link does not allow that change.", 403);
    if (typeof version !== "number" || !Number.isInteger(version))
      return error("Invalid version.");
    // Recheck the link in the write itself in case it was revoked after the read.
    const result = await db
      .prepare(
        "UPDATE documents SET title=?,body=?,updated=?,version=version+1 WHERE id=? AND version=? AND workspace=(SELECT workspace FROM links WHERE token=? AND permission='editor' AND document=?)",
      )
      .bind((title as string).trim(), body, Date.now(), id, version, token, id)
      .run();
    if (!result.meta.changes)
      return error(
        "Access or content changed. Copy your edits before reloading.",
        409,
      );
    return Response.json({ version: version + 1 });
  }
  if (
    !input ||
    typeof input.user !== "string" ||
    typeof input.workspace !== "string" ||
    !Object.hasOwn(people, input.user) ||
    !/^[a-f0-9-]{36}$/.test(input.workspace)
  )
    return error("Invalid profile or workspace.");
  const insert = db.prepare(
    "INSERT OR IGNORE INTO documents(workspace,id,owner,title,body,grants,updated) VALUES(?,?,?,?,?,?,?)",
  );
  if (action === "list") {
    const list = db
      .prepare(
        "SELECT id,owner,title,body,grants,version,updated,EXISTS(SELECT 1 FROM links l WHERE l.workspace=documents.workspace AND l.document=documents.id) AS linked FROM documents WHERE workspace=? ORDER BY updated DESC,id",
      )
      .bind(workspace);
    let rows = (await list.all<Omit<Doc, "grants"> & { grants: string }>())
      .results;
    if (!rows.length) {
      await db.batch(
        samples.map((d, i) =>
          insert.bind(
            workspace,
            d.id,
            d.owner,
            d.title,
            d.body,
            JSON.stringify(d.grants),
            Date.now() - i * 60000,
          ),
        ),
      );
      rows = (await list.all<Omit<Doc, "grants"> & { grants: string }>())
        .results;
    }
    return Response.json(
      rows
        .map((row) => ({ ...row, grants: JSON.parse(row.grants) }))
        .filter((d) => role(d, user as User)),
    );
  }
  if (action === "new") {
    const key = crypto.randomUUID();
    await insert
      .bind(
        workspace,
        key,
        user,
        (title as string).trim(),
        body,
        "{}",
        Date.now(),
      )
      .run();
    return Response.json({ id: key });
  }
  if (
    action === "links" ||
    action === "createLink" ||
    action === "revokeLink"
  ) {
    if (typeof id !== "string") return error("Invalid document.");
    const owner = await db
      .prepare("SELECT owner FROM documents WHERE workspace=? AND id=?")
      .bind(workspace, id)
      .first();
    if (owner?.owner !== user)
      return error("Only the owner can manage links.", 403);
    if (action !== "links") {
      if (permission !== "viewer" && permission !== "editor")
        return error("Invalid role.");
      if (action === "createLink")
        await db
          .prepare(
            "INSERT OR IGNORE INTO links(token,workspace,document,permission) VALUES(?,?,?,?)",
          )
          .bind(crypto.randomUUID(), workspace, id, permission)
          .run();
      else
        await db
          .prepare(
            "DELETE FROM links WHERE workspace=? AND document=? AND permission=?",
          )
          .bind(workspace, id, permission)
          .run();
    }
    const links = await db
      .prepare(
        "SELECT permission,token FROM links WHERE workspace=? AND document=?",
      )
      .bind(workspace, id)
      .all<{ permission: string; token: string }>();
    return Response.json(
      Object.fromEntries(links.results.map((l) => [l.permission, l.token])),
    );
  }
  if (
    typeof id !== "string" ||
    typeof version !== "number" ||
    !Number.isInteger(version)
  )
    return error("Invalid document.");
  const row = await db
    .prepare("SELECT owner,grants FROM documents WHERE workspace=? AND id=?")
    .bind(workspace, id)
    .first<{ owner: User; grants: string }>();
  if (!row) return error("Document unavailable.", 404);
  const access = role({ ...row, grants: JSON.parse(row.grants) }, user as User);
  if (
    !access ||
    access === "viewer" ||
    (action === "share" && access !== "owner")
  )
    return error("You don't have permission for this change.", 403);
  if (action === "share" && !validGrants(grants, row.owner))
    return error("Invalid sharing settings.");
  if (action !== "save" && action !== "share")
    return error("Unknown operation.");
  const change = action === "share" ? "grants=?" : "title=?, body=?";
  const values =
    action === "share"
      ? [JSON.stringify(grants)]
      : [(title as string).trim(), body];
  const result = await db
    .prepare(
      "UPDATE documents SET " +
        change +
        ",updated=?,version=version+1 WHERE workspace=? AND id=? AND version=?",
    )
    .bind(...values, Date.now(), workspace, id, version)
    .run();
  if (!result.meta.changes)
    return error(
      "A newer version exists. Copy your edits before reloading.",
      409,
    );
  return Response.json({ version: version + 1 });
}
