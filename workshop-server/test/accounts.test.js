import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "acc-"));
Object.assign(process.env, { DATA_DIR: dir, NODE_ENV: "test", WORKSHOP_DEV_AUTH: "1", ADMIN_NAMES: "Admin" });
delete process.env.SMTP_HOST;
const { buildServer } = await import("../src/server.js");
const app = buildServer();
// Codes aus dem Log abfangen (ohne SMTP landen sie dort)
const codes = [];
const origInfo = app.log.info.bind(app.log);
app.log.info = (obj, ...rest) => {
  if (obj && obj.text) codes.push(/(\d{6})/.exec(obj.text)[1]);
  return origInfo(obj, ...rest);
};
await app.listen({ port: 0 });
const base = `http://127.0.0.1:${app.server.address().port}`;
const post = async (url, body, token) => {
  const r = await fetch(base + url, { method: "POST", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
};

test("Konto: registrieren, bestätigen, anmelden, Passwort zurücksetzen, löschen", async () => {
  let r = await post("/api/account/register", { email: "Test@Example.com", password: "kurz" });
  assert.equal(r.status, 400);
  r = await post("/api/account/register", { email: "Test@Example.com", password: "geheim123", name: "Sebi" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(codes.length, 1);

  r = await post("/api/account/login", { email: "test@example.com", password: "geheim123" });
  assert.equal(r.status, 403);
  assert.equal(r.body.needVerify, true);
  const code = codes.at(-1);

  r = await post("/api/account/verify", { email: "test@example.com", code: "000000" === code ? "111111" : "000000" });
  assert.equal(r.status, 400);
  r = await post("/api/account/verify", { email: "test@example.com", code });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const token = r.body.token;
  assert.equal(r.body.account.email, "test@example.com");

  let me = await fetch(base + "/api/account/me", { headers: { authorization: `Bearer ${token}` } });
  assert.equal(me.status, 200);

  r = await post("/api/account/login", { email: "test@example.com", password: "falsch123" });
  assert.equal(r.status, 401);
  r = await post("/api/account/login", { email: "test@example.com", password: "geheim123" });
  assert.equal(r.status, 200);

  r = await post("/api/account/register", { email: "test@example.com", password: "geheim123" });
  assert.equal(r.status, 409);

  r = await post("/api/account/forgot", { email: "test@example.com" });
  assert.equal(r.status, 200);
  r = await post("/api/account/reset", { email: "test@example.com", code: codes.at(-1), password: "neuesPasswort1" });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  // alte Sitzung ist weg
  me = await fetch(base + "/api/account/me", { headers: { authorization: `Bearer ${token}` } });
  assert.equal(me.status, 401);
  const t2 = r.body.token;

  // Problem melden (ohne GitHub-Token nur gespeichert)
  r = await post("/api/report", { kind: "mc_crash", title: "Absturz", description: "Beim Start", system: { Version: "0.5.0" }, logs: [{ name: "latest.log", text: "x".repeat(100000) }] }, t2);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.stored, true);
  r = await post("/api/report", { title: "ohne Konto" });
  assert.equal(r.status, 401);

  // Feedback + gleiche Abstürze zusammenfassen
  const png = "data:image/png;base64,iVBORw0KGgo=";
  r = await post("/api/report", { kind: "feedback", feedbackType: "bug", title: "Pins springen", description: "Beim Zoomen", area: "Blueprint-Editor › Test", version: "0.6.0-beta.1", channel: "beta", screenshot: png }, t2);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  for (let i = 0; i < 2; i++) {
    r = await post("/api/report", { kind: "app_crash", title: "", description: "", logs: [{ name: "crash", text: `thread main panicked at src/x.rs:${10 + i}: Error 0x1234abcd${i}` }], version: "0.6.0-beta.1", channel: "beta" }, t2);
    assert.equal(r.status, 200);
  }
  const auth = await post("/api/auth", { minecraftToken: "dev:Admin" });
  const at = auth.body.token;
  const get = async (url, tok) => {
    const x = await fetch(base + url, { headers: tok ? { authorization: `Bearer ${tok}` } : {} });
    return { status: x.status, body: await x.json() };
  };
  assert.equal((await get("/api/admin/reports")).status, 401);
  const list = (await get("/api/admin/reports?status=open", at)).body;
  const crash = list.reports.find((x) => x.kind === "app_crash");
  assert.equal(crash.count, 2, JSON.stringify(list.reports));
  const fb = list.reports.find((x) => x.kind === "feedback");
  assert.equal(fb.feedbackType, "bug");
  assert.equal(fb.area, "Blueprint-Editor › Test");
  const det = (await get(`/api/admin/reports/${fb.id}`, at)).body;
  assert.equal(det.screenshot, png);
  assert.equal(det.channel, "beta");
  const put = await fetch(`${base}/api/admin/reports/${crash.id}`, { method: "PUT", headers: { "content-type": "application/json", authorization: `Bearer ${at}` }, body: JSON.stringify({ status: "done" }) });
  assert.equal((await put.json()).changed, 2);
  assert.equal((await get("/api/admin/reports?status=open", at)).body.reports.some((x) => x.kind === "app_crash"), false);
  const del = await fetch(`${base}/api/admin/reports/${crash.id}?all=1`, { method: "DELETE", headers: { authorization: `Bearer ${at}` } });
  assert.equal((await del.json()).deleted, 2);
  const sync = await fetch(`${base}/api/admin/reports/sync`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${at}` }, body: "{}" });
  assert.equal((await sync.json()).github, false);

  r = await post("/api/account/delete", { password: "falsch" }, t2);
  assert.equal(r.status, 401);
  r = await post("/api/account/delete", { password: "neuesPasswort1" }, t2);
  assert.equal(r.status, 200);
  r = await post("/api/account/login", { email: "test@example.com", password: "neuesPasswort1" });
  assert.equal(r.status, 401);
  await app.close();
});
