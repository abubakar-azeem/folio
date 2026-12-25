"use client";
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Plus,
  Upload,
  Search,
  Users,
  CloudCheck,
  UserPlus,
  PanelLeft,
  ChevronsUpDown,
  X,
  Check,
  NotebookPen,
  LockKeyhole,
  Save,
} from "lucide-react";
import { people, role, type Doc, type Grants, type User } from "./model";
import { LinkSettings } from "./links";
import { clean, Toolbar } from "./editor";

const users = Object.keys(people) as User[];
function avatar(u: User) {
  return (
    <span className={"avatar " + u}>
      {people[u].split(" ").map((s) => s[0])}
    </span>
  );
}
function count(el: HTMLElement) {
  return el.innerText.trim().split(/\s+/).filter(Boolean).length;
}
export default function Page() {
  const [user, setUser] = useState<User>("maya");
  const [docs, setDocs] = useState<Doc[]>([]);
  const [id, select] = useState("");
  const [query, search] = useState("");
  const [status, setStatus] = useState("Saved");
  const [error, warn] = useState("");
  const [modal, show] = useState("");
  const [grants, setGrants] = useState<Grants>({});
  const [words, setWords] = useState(0);
  const [busy, block] = useState(true);
  const [toggle, flip] = useState(false);
  const body = useRef<HTMLDivElement>(null),
    title = useRef<HTMLInputElement>(null);
  const file = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const dirty = useRef(false),
    timer = useRef<number>(0),
    saving = useRef<Promise<boolean> | null>(null);
  const current = useRef<Doc | null>(null);
  const doc = docs.find((d) => d.id === id);
  const token = useRef<string | null>(null);
  const [guest, setGuest] = useState(false);
  const access = doc && (doc.permission || role(doc, user));
  const readonly = access === "viewer";
  async function api(data: object) {
    const r = await fetch("/api/docs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        token.current !== null
          ? { ...data, token: token.current }
          : { workspace: localStorage.folio, user, ...data },
      ),
    });
    const out = (await r.json()) as any;
    if (!r.ok) throw Error(out.error);
    return out;
  }
  function open(d?: Doc, uid = user) {
    current.current = d || null;
    select(d?.id || "");
    if (token.current === null)
      sessionStorage.setItem("selected-" + uid, d?.id || "");
    if (matchMedia("(max-width: 800px)").matches) flip(false);
    warn("");
  }
  async function load(uid: User, key?: string) {
    const rows: Doc[] = await api({ action: "list", user: uid });
    setDocs(rows);
    setUser(uid);
    if (token.current === null) sessionStorage.profile = uid;
    search("");
    open(
      rows.find(
        (d) => d.id === (key || sessionStorage.getItem("selected-" + uid)),
      ) || rows[0],
      uid,
    );
  }
  useEffect(() => {
    token.current = new URLSearchParams(location.hash.slice(1)).get("share");
    setGuest(token.current !== null);
    function switchLink() {
      location.reload();
    }
    window.addEventListener("hashchange", switchLink);
    if (token.current === null && !localStorage.folio)
      localStorage.folio = crypto.randomUUID();
    run(() => load(sessionStorage.profile || "maya"));
    function guard(e: BeforeUnloadEvent) {
      if (dirty.current || saving.current) e.preventDefault();
    }
    window.addEventListener("beforeunload", guard);
    return () => {
      window.removeEventListener("beforeunload", guard);
      window.removeEventListener("hashchange", switchLink);
    };
  }, []);
  useEffect(() => {
    if (doc && body.current && title.current) {
      title.current.value = doc.title;
      body.current.innerHTML = clean(doc.body);
      setWords(count(body.current));
      body.current.parentElement!.parentElement!.scrollTop = 0;
    }
  }, [id, user]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  function changed() {
    dirty.current = true;
    setStatus("Unsaved");
    setWords(count(body.current!));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(save, 700);
  }
  async function save(): Promise<boolean> {
    if (saving.current) return saving.current;
    saving.current = (async () => {
      while (dirty.current) {
        const d = current.current!;
        const name = title.current!.value.trim() || "Untitled document";
        const html = clean(body.current!.innerHTML);
        dirty.current = false;
        setStatus("Saving…");
        try {
          const { version } = await api({
            action: "save",
            id: d.id,
            title: name,
            body: html,
            version: d.version,
          });
          const next = { ...d, title: name, body: html, version };
          current.current = next;
          setDocs((old) => [next, ...old.filter((item) => item.id !== d.id)]);
          warn("");
        } catch (e) {
          dirty.current = true;
          setStatus("Retry save");
          warn((e as Error).message);
          return false;
        }
      }
      setStatus("Saved");
      return true;
    })();
    try {
      return await saving.current;
    } finally {
      saving.current = null;
    }
  }
  async function run(task: () => unknown) {
    block(true);
    try {
      if (await save()) {
        warn("");
        await task();
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      block(false);
    }
  }
  function create(f?: File) {
    run(async () => {
      let name = "Untitled document",
        html = "";
      if (f) {
        if (!/\.txt$/i.test(f.name) || f.size > 65536)
          throw Error("Choose a UTF-8 .txt file up to 64 KB.");
        name = f.name.slice(0, -4).trim().slice(0, 100) || name;
        let text: string;
        try {
          text = new TextDecoder("utf-8", { fatal: true }).decode(
            await f.arrayBuffer(),
          );
        } catch {
          throw Error("Choose a UTF-8 plain text file.");
        }
        if (text.includes("\0")) throw Error("Use a plain text file.");
        const div = document.createElement("div");
        div.textContent = text.replace(/\r\n?/g, "\n");
        html = div.innerHTML;
      }
      const result = await api({ action: "new", title: name, body: html });
      await load(user, result.id);
      if (!f) setTimeout(() => title.current?.select(), 60);
    });
  }
  function share() {
    show("");
    run(async () => {
      const d = current.current!;
      await api({ action: "share", id: d.id, version: d.version, grants });
      await load(user, d.id);
    });
  }
  function group(own: boolean) {
    const rows = docs.filter(
      (d) =>
        (d.owner === user) === own &&
        d.title.toLowerCase().includes(query.toLowerCase()),
    );
    return (
      <section>
        <h4>
          {own ? "My documents" : "Shared with me"}
          <small>{rows.length}</small>
        </h4>
        {rows.map((d) => (
          <button
            className={id === d.id ? "active" : ""}
            key={d.id}
            onClick={() => run(() => open(d))}
          >
            <FileText size={17} />
            <span className="clip">{d.title}</span>
            {own && (d.linked || Object.keys(d.grants).length > 0) && (
              <Users size={15} />
            )}
          </button>
        ))}
        {!rows.length && (
          <small>
            {query
              ? "No matches"
              : own
                ? "No documents yet"
                : "Nothing shared yet"}
          </small>
        )}
      </section>
    );
  }
  return (
    <main
      className={toggle ? "toggle" : ""}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === "s") {
          e.preventDefault();
          save();
        }
      }}
    >
      {!guest && (
        <aside inert={busy}>
          <div className="brand">
            <span>
              <NotebookPen size={21} />
            </span>
            Folio
            <button aria-label="Close sidebar" onClick={() => flip(false)}>
              <X size={18} />
            </button>
          </div>
          <button className="primary" onClick={() => create()}>
            <Plus size={19} />
            New document
          </button>
          <button
            className="import"
            title="UTF-8 .txt up to 64 KB"
            onClick={() => file.current?.click()}
          >
            <Upload size={17} />
            Import .txt
          </button>
          <input
            hidden
            type="file"
            accept=".txt,text/plain"
            ref={file}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) create(f);
              e.target.value = "";
            }}
          />
          <label>
            <Search size={17} />
            <input
              type="search"
              placeholder="Search documents"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <nav>
            {group(true)}
            {group(false)}
          </nav>
          <button
            className="account"
            onClick={() => show("Switch demo profile")}
          >
            {avatar(user)}
            <span>
              {people[user]}
              <small>Switch demo profile</small>
            </span>
            <ChevronsUpDown size={16} />
          </button>
        </aside>
      )}
      <div className="work" inert={busy}>
        <header>
          {guest ? (
            <strong>Folio · Guest</strong>
          ) : (
            <button
              title="Toggle sidebar"
              aria-label="Toggle sidebar"
              onClick={() => flip(!toggle)}
            >
              <PanelLeft size={19} />
            </button>
          )}
          {doc && (
            <>
              <span className="crumb">
                {access === "owner" ? "My documents" : "Shared with me"}　/
              </span>
              <strong className="clip">{doc.title}</strong>
              <button className="save" title="Save now (Ctrl+S)" onClick={save}>
                {status === "Saved" ? (
                  <CloudCheck size={17} />
                ) : (
                  <Save size={17} />
                )}
                {status}
              </button>
              {access === "owner" ? (
                <button
                  className="primary"
                  onClick={() =>
                    run(() => {
                      setGrants(doc.grants);
                      show("Share document");
                    })
                  }
                >
                  <UserPlus size={17} />
                  Share
                </button>
              ) : (
                <small>{readonly ? "View only" : "Editor"}</small>
              )}
            </>
          )}
        </header>
        {error && (
          <div role="alert">
            {error}{" "}
            <button
              onClick={() =>
                dirty.current ? save() : run(() => load(user, id))
              }
            >
              Retry
            </button>
          </div>
        )}
        {doc ? (
          <>
            {!readonly ? (
              <Toolbar focus={() => body.current?.focus()} />
            ) : (
              <div className="tools">
                <LockKeyhole size={16} /> View only · Shared by{" "}
                {people[doc.owner]}
              </div>
            )}
            <div className="scroll">
              <article>
                <input
                  ref={title}
                  aria-label="Document title"
                  maxLength={100}
                  readOnly={readonly}
                  onChange={changed}
                  onBlur={(e) =>
                    (e.target.value =
                      e.target.value.trim() || "Untitled document")
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") body.current?.focus();
                  }}
                />
                <div className="byline">
                  {avatar(doc.owner)}
                  {people[doc.owner]} <span>·</span>{" "}
                  {access === "owner" ? "Owner" : "Document owner"}
                </div>
                <div
                  role="textbox"
                  aria-label="Document content"
                  aria-multiline="true"
                  spellCheck
                  className="body"
                  contentEditable={!readonly}
                  ref={body}
                  onInput={changed}
                  onDrop={(e) => e.preventDefault()}
                  onPaste={(e) => {
                    e.preventDefault();
                    document.execCommand(
                      "insertText",
                      false,
                      e.clipboardData.getData("text/plain"),
                    );
                  }}
                />
              </article>
            </div>
            <footer>
              {words} {words === 1 ? "word" : "words"}
              <span>
                {access === "owner"
                  ? doc.linked
                    ? "Link sharing on"
                    : Object.keys(doc.grants).length
                      ? "Shared with " + Object.keys(doc.grants).length
                      : "Only you"
                  : readonly
                    ? "View only"
                    : "Can edit"}
              </span>
            </footer>
          </>
        ) : (
          <div className="empty">
            {busy ? (
              "Opening workspace…"
            ) : guest ? (
              <a href="/">Open my workspace</a>
            ) : (
              <button className="primary" onClick={() => create()}>
                Create your first document
              </button>
            )}
          </div>
        )}
      </div>
      <dialog ref={dialog} onCancel={() => show("")}>
        <div className="row">
          <h2>{modal}</h2>
          <button aria-label="Close" onClick={() => show("")}>
            <X size={20} />
          </button>
        </div>
        {modal === "Share document" ? (
          <>
            <p className="clip">{doc?.title}</p>
            <LinkSettings
              request={(action, permission) => api({ action, id, permission })}
              changed={(linked) => {
                if (current.current?.id !== id) return;
                current.current = { ...current.current, linked };
                setDocs((old) =>
                  old.map((d) => (d.id === id ? { ...d, linked } : d)),
                );
              }}
            />
            <strong>Demo profiles</strong>
            <p>Use Save permissions for the profiles below.</p>
            {users
              .filter((u) => u !== user)
              .map((u) => (
                <div key={u} className="row">
                  {avatar(u)}
                  {people[u]}
                  <select
                    aria-label={people[u]}
                    value={grants[u] || ""}
                    onChange={(e) => {
                      const copy = { ...grants };
                      if (e.target.value)
                        copy[u] = e.target.value as "viewer" | "editor";
                      else delete copy[u];
                      setGrants(copy);
                    }}
                  >
                    <option value="">No access</option>
                    <option value="viewer">Can view</option>
                    <option value="editor">Can edit</option>
                  </select>
                </div>
              ))}

            <button className="primary" onClick={share}>
              Save permissions
            </button>
          </>
        ) : (
          <>
            <p>
              These profiles share one demo workspace in this browser. Use
              sample content only.
            </p>
            {users.map((u) => (
              <button
                key={u}
                onClick={() => {
                  show("");
                  run(() => load(u));
                }}
              >
                {avatar(u)}
                {people[u]}
                {user === u && <Check size={17} />}
              </button>
            ))}
          </>
        )}
      </dialog>
    </main>
  );
}
