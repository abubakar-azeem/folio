export const people = {
  maya: "Maya Chen",
  sam: "Sam Rivera",
  lina: "Lina Ahmed",
};
export type User = keyof typeof people;
export type Grants = Partial<Record<User, "viewer" | "editor">>;
export type Doc = {
  permission?: "viewer" | "editor";
  linked?: boolean;
  id: string;
  owner: User;
  title: string;
  body: string;
  grants: Grants;
  version: number;
  updated: number;
};
export function role(doc: Pick<Doc, "owner" | "grants">, user: User) {
  return doc.owner === user ? "owner" : doc.grants[user];
}
export const samples = [
  {
    id: "launch",
    owner: "maya",
    title: "Product launch brief",
    grants: { sam: "editor" },
    body: `<h1>Introducing Atlas</h1><p>Atlas brings project updates, decisions, and next steps into one place. Our first release focuses on a simple question: <b>what changed since yesterday?</b></p><h2>Launch goals</h2><ul><li>Invite 12 pilot teams to the private beta</li><li>Help each team publish their first update in under five minutes</li><li>Collect feedback from at least eight team leads</li></ul><h2>Audience</h2><p>Small product teams working across time zones. They need a reliable handoff without adding another meeting to the calendar.</p><h2>Next steps</h2><p>Sam will draft the welcome email. Maya will confirm the pilot list and schedule the first round of interviews.</p>`,
  },
  {
    id: "notes",
    owner: "maya",
    title: "Weekly team notes",
    grants: {},
    body: "<h1>Monday check-in</h1><p>What shipped last week? What needs a decision?</p>",
  },
  {
    id: "research",
    owner: "sam",
    title: "Research insights",
    grants: { maya: "viewer" },
    body: "<h1>Interview highlights</h1><p>Four of six participants start their day by scanning the team chat for decisions.</p>",
  },
];
