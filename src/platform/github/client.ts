import { sign } from "node:crypto";

export type Repository = { id: number; name: string };
export type Connection = { installation: number; repository: number; name: string; branch: string };
export class ConnectionError extends Error {}

export function configured(env = process.env) {
  return Boolean(env.CORE_GITHUB_APP_ID?.trim() && env.CORE_GITHUB_PRIVATE_KEY?.trim());
}

function appToken(env: NodeJS.ProcessEnv) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const data = encode({ alg: "RS256", typ: "JWT" }) + "." +
    encode({ iat: now - 60, exp: now + 480, iss: env.CORE_GITHUB_APP_ID?.trim() });
  try {
    const key = env.CORE_GITHUB_PRIVATE_KEY!.trim().replaceAll("\\n", "\n");
    return data + "." + sign("RSA-SHA256", Buffer.from(data), key).toString("base64url");
  } catch {
    throw new ConnectionError("Check the GitHub App private key in the host settings.");
  }
}

export function github(env = process.env, send = fetch) {
  if (!configured(env)) throw new ConnectionError("Set up the GitHub App first.");
  const jwt = appToken(env);
  const signal = AbortSignal.timeout(15000);
  async function request<T>(path: string, token: string, body?: object): Promise<T> {
    const response = await send("https://api.github.com" + path, {
      method: body ? "POST" : "GET", redirect: "error", cache: "no-store", signal,
      headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json",
        "Content-Type": "application/json", "User-Agent": "Core-GitHub-Connection" },
      body: body && JSON.stringify(body),
    });
    if (response.status === 401) throw new ConnectionError("Check the GitHub App ID and private key.");
    if (response.status === 404 || response.status === 422)
      throw new ConnectionError("Check that the app still has access to this repository and the branch exists.");
    if (response.status === 403) throw new ConnectionError("GitHub denied access. Check the app permissions or retry later.");
    if (!response.ok) throw new ConnectionError("GitHub is unavailable. Try again later.");
    return response.json();
  }

  async function installationToken(installation: number, repository?: number) {
    const result = await request<{ token: string }>("/app/installations/" + installation + "/access_tokens", jwt, {
      permissions: { contents: "read" }, ...(repository ? { repository_ids: [repository] } : {}),
    });
    return result.token;
  }

  async function pages<T, U>(path: string, token: string, items: (result: T) => U[]) {
    const results: U[] = [];
    for (let page = 1; ; page++) {
      const batch = items(await request<T>(path + "?per_page=100&page=" + page, token));
      results.push(...batch);
      if (batch.length < 100) return results;
    }
  }

  async function branches(installation: number, repository: number) {
    const access = await installationInfo();
    if (installation !== access.installation) throw new ConnectionError("Reconnect the GitHub App to this site.");
    const token = await installationToken(installation, repository);
    const repo = await request<{ id: number; full_name: string; default_branch: string }>("/repositories/" + repository, token);
    if (repo.id !== repository) throw new ConnectionError("Select the repository again.");
    const names = await pages<{ name: string }[], string>("/repos/" + repo.full_name + "/branches", token, list => list.map(b => b.name));
    return { name: repo.full_name, defaultBranch: repo.default_branch, branches: names };
  }

  async function installationInfo() {
    const app = await request<{ slug: string; public?: boolean; owner: { id: number } }>("/app", jwt);
    if (app.public) throw new ConnectionError("Use a private GitHub App dedicated to this site.");
    const installUrl = "https://github.com/apps/" + encodeURIComponent(app.slug) + "/installations/new";
    type Installation = { id: number; account: { id: number }; suspended_at: string | null; repository_selection: string };
    const installs = await request<Installation[]>("/app/installations", jwt);
    if (!installs.length) return { installUrl, installation: null };
    const [install] = installs;
    if (installs.length !== 1 || !app.owner?.id || install.account?.id !== app.owner.id ||
        install.repository_selection !== "selected" || install.suspended_at)
      throw new ConnectionError("Install the app only on its owner account and choose “Only select repositories” in GitHub.");
    return { installUrl, installation: install.id };
  }

  return {
    async discover() {
      const { installUrl, installation } = await installationInfo();
      if (!installation) return { installUrl, repositories: [] };
      const token = await installationToken(installation);
      const repositories = await pages<{ repositories: { id: number; full_name: string }[] }, Repository>("/installation/repositories", token,
        result => result.repositories.map(repo => ({ id: repo.id, name: repo.full_name })));
      return { installUrl, installation, repositories };
    },
    branches,
    async verify(installation: number, repository: number, branch: string): Promise<Connection> {
      const result = await branches(installation, repository);
      if (!result.branches.includes(branch)) throw new ConnectionError("This branch is unavailable. Choose another branch.");
      return { installation, repository, name: result.name, branch };
    },
  };
}
