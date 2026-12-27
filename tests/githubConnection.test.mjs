import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { configured, github } from "../src/platform/github/client.ts";
import { saveConnection, readConnection } from "../src/platform/github/store.ts";
import { createGithubConnection } from "../src/lib/database/migrations/0013-github-connection.ts";

const env = { CORE_GITHUB_APP_ID: "42", CORE_GITHUB_PRIVATE_KEY: generateKeyPairSync("rsa", { modulusLength: 2048 })
  .privateKey.export({ type: "pkcs8", format: "pem" }).replaceAll("\n", "\\n") };
const installation = { id: 9, account: { id: 7 }, repository_selection: "selected" };
const repo = { id: 3, full_name: "owner/site", default_branch: "main" };
function mock(installs = [installation]) {
  return github(env, async (url, options) => {
    const { origin, pathname, searchParams } = new URL(url);
    assert.equal(origin, "https://api.github.com");
    assert.equal(options.redirect, "error");
    if (options.method === "POST") {
      assert.equal(pathname, "/app/installations/9/access_tokens");
      const body = JSON.parse(options.body);
      assert.deepEqual(body.permissions, { contents: "read" });
      if (body.repository_ids) assert.deepEqual(body.repository_ids, [3]);
      return Response.json({ token: body.repository_ids ? "limited" : "list" });
    }
    if (pathname === "/app") return Response.json({ slug: "example", owner: { id: 7 } });
    if (pathname === "/app/installations") return Response.json(installs);
    if (pathname === "/installation/repositories") return Response.json({ repositories: [repo] });
    assert.equal(options.headers.Authorization, "Bearer limited");
    if (pathname === "/repositories/3") return Response.json(repo);
    assert.equal(pathname, "/repos/owner/site/branches");
    return Response.json(searchParams.get("page") === "1"
      ? Array.from({ length: 100 }, (_, i) => ({ name: "feature/" + i })) : [{ name: "main" }]);
  });
}

test("optional connection works without supplying secrets to the browser", async () => {
  assert.equal(configured({}), false);
  assert.throws(() => github({}), /Set up/);
  assert.deepEqual(await mock([]).discover(), { installUrl: "https://github.com/apps/example/installations/new", repositories: [] });
  assert.deepEqual((await mock().discover()).repositories, [{ id: 3, name: "owner/site" }]);
});

test("reject invalid installations, revoked access and unavailable branches", async () => {
  for (const override of [{ account: { id: 8 } }, { suspended_at: "today" }, { repository_selection: "all" }]) {
    await assert.rejects(mock([{ ...installation, ...override }]).discover(), /owner account/);
  }
  await assert.rejects(mock().verify(10, 3, "main"), /Reconnect/);
  await assert.rejects(mock().verify(9, 3, "missing"), /unavailable/);
  await assert.rejects(github(env, async () => new Response("secret", { status: 401 })).discover(), /App ID/);
});

test("verify paginated branches and persist, change and disconnect one site connection", async () => {
  const db = new DatabaseSync(":memory:");
  createGithubConnection(db);
  for (const branch of ["main", "feature/3"]) {
    saveConnection(db, await mock().verify(9, 3, branch));
    assert.deepEqual({ ...readConnection(db) }, { installation: 9, repository: 3, name: "owner/site", branch });
  }
  saveConnection(db, null);
  assert.equal(readConnection(db), undefined);
  db.close();
});
