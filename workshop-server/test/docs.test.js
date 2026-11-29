import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ws-docs-"));
Object.assign(process.env, { DATA_DIR: dir, WORKSHOP_DEV_AUTH: "1", ADMIN_NAMES: "Admin", NODE_ENV: "test" });
const { buildServer } = await import("../src/server.js");
const app = buildServer();
await app.listen({ port: 0 });
const base = `http://127.0.0.1:${app.server.address().port}`;
async function login(name) {
  const r = await fetch(`${base}/api/auth`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ minecraftToken: `dev:${name}` }) });
  return (await r.json()).token;
}
const req = async (method, url, token, body) => {
  const r = await fetch(base + url, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json() };
};

test("docs", async () => {
  const admin = await login("Admin");
  const max = await login("Max");
  assert.deepEqual((await req("GET", "/api/docs")).body, { pages: [], tips: {} });
  assert.equal((await req("PUT", "/api/admin/docs/pages/bloecke", max, { title: "x" })).status, 403);
  assert.equal((await req("PUT", "/api/admin/docs/pages/Bad ID", admin, { title: "x" })).status, 400);
  const p = await req("PUT", "/api/admin/docs/pages/bloecke", admin, { title: "Blöcke", category: "Inhalte", body: "# Blöcke", links: ["block/Härte", "<script>"] });
  assert.equal(p.status, 200);
  const t = await req("PUT", "/api/admin/docs/tips", admin, { anchor: "block/Härte", text: "Wie lange das Abbauen dauert.", page: "bloecke", section: "Abbauen" });
  assert.equal(t.status, 200);
  const d = (await req("GET", "/api/docs")).body;
  assert.equal(d.pages[0].title, "Blöcke");
  assert.deepEqual(d.pages[0].links, ["block/Härte"]);
  assert.equal(d.pages[0].updatedBy, "Admin");
  assert.equal(d.tips["block/Härte"].page, "bloecke");
  await req("PUT", "/api/admin/docs/pages/alt", admin, { deleted: true });
  assert.equal((await req("GET", "/api/docs")).body.pages.find((x) => x.id === "alt").deleted, true);
  await req("DELETE", "/api/admin/docs/tips?anchor=" + encodeURIComponent("block/Härte"), admin);
  await req("DELETE", "/api/admin/docs/pages/bloecke", admin);
  const e = (await req("GET", "/api/docs")).body;
  assert.equal(e.tips["block/Härte"], undefined);
  assert.equal(e.pages.length, 1);
  // Bilder
  const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").toString("base64");
  assert.equal((await req("POST", "/api/admin/docs/images", max, { data: png })).status, 403);
  assert.equal((await req("POST", "/api/admin/docs/images", admin, { data: Buffer.from("<svg>").toString("base64") })).status, 400);
  const img = await req("POST", "/api/admin/docs/images", admin, { data: "data:image/png;base64," + png });
  assert.equal(img.status, 200);
  assert.match(img.body.url, /^\/docs-img\/[a-f0-9]{32}\.png$/);
  const g = await fetch(base + img.body.url);
  assert.equal(g.status, 200);
  assert.equal(g.headers.get("content-type"), "image/png");
  assert.equal((await fetch(base + "/docs-img/..%2Fx.png")).status, 404);
  await app.close();
});
