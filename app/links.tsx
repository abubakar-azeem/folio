import { useEffect, useState } from "react";
type Permission = "viewer" | "editor";
type Links = Partial<Record<Permission, string>>;
export function LinkSettings({
  request,
  changed,
}: {
  request: (action: string, permission?: Permission) => Promise<Links>;
  changed: (linked: boolean) => void;
}) {
  const [links, setLinks] = useState<Links>({});
  const [message, notify] = useState("");
  const [pending, setPending] = useState(true);
  async function update(action: string, permission?: Permission) {
    setPending(true);
    notify("");
    try {
      const result = await request(action, permission);
      setLinks(result);
      changed(Object.keys(result).length > 0);
      if (action === "revokeLink")
        notify("Link revoked. Previous copies no longer work.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  useEffect(() => {
    update("links");
  }, []);
  return (
    <section className="links">
      <strong>Share outside this workspace</strong>
      <p>
        Anyone with a link can open this document without an account. Send edit
        links only to people you trust.
      </p>
      {(["viewer", "editor"] as const).map((permission) => {
        const token = links[permission];
        const url = token ? location.origin + "/#share=" + token : "";
        return (
          <div key={permission}>
            <div className="row">
              {permission === "viewer" ? "Can view" : "Can edit"}
              {token ? (
                <>
                  <button
                    disabled={pending}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(url);
                        notify("Link copied. Send it to your teammate.");
                      } catch {
                        notify("Select and copy the URL below.");
                      }
                    }}
                  >
                    Copy link
                  </button>
                  <button
                    disabled={pending}
                    onClick={() => update("revokeLink", permission)}
                  >
                    Revoke
                  </button>
                </>
              ) : (
                <button
                  disabled={pending}
                  onClick={() => update("createLink", permission)}
                >
                  Create link
                </button>
              )}
            </div>
            {token && (
              <input
                aria-label={permission + " URL"}
                onFocus={(e) => e.target.select()}
                readOnly
                value={url}
              />
            )}
          </div>
        );
      })}
      <small role="status">{message}</small>
    </section>
  );
}
