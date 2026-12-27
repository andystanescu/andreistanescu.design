"use client";

import { useEffect, useState } from "react";
import type { Connection, Repository } from "@/platform/github/client";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import { Button } from "@/components/Button/Button";
import styles from "../admin.module.css";
import card from "./extensions.module.css";

type Choices = { installation?: number; repositories: Repository[]; installUrl: string };
type Action = "discover" | "branches" | "check" | "disconnect" | "save";

async function call(action: Action, selection = {}, signal?: AbortSignal) {
  const response = await fetch("/api/admin/github", {
    method: "POST", headers: { "Content-Type": "application/json", "X-Core-Action": "github" },
    body: JSON.stringify({ action, ...selection }), signal,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Check your connection and try again.");
  return data;
}

export function GithubConnection({ initial, configured }: { initial: Connection | null; configured: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [choices, setChoices] = useState<Choices>();
  const [repository, setRepository] = useState(0);
  const [branches, setBranches] = useState<string[]>([]);
  const [branch, setBranch] = useState("");
  const [busy, setBusy] = useState(Boolean(initial && configured));
  const [error, setError] = useState("");
  const [verified, setVerified] = useState(false);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    if (!initial || !configured) return;
    const controller = new AbortController();
    call("check", {}, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setSaved(data.connection);
      setVerified(Boolean(data.connection));
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    }).finally(() => {
      if (!controller.signal.aborted) setBusy(false);
    });
    return () => controller.abort();
  }, [initial, configured]);

  async function run(action: Action, id = repository) {
    setBusy(true);
    setError("");
    setConfirm(false);
    if (action === "branches" || action === "discover") {
      setRepository(action === "discover" ? 0 : id);
      setBranches([]);
      setBranch("");
    }
    try {
      const data = await call(action, { installation: choices?.installation, repository: id, branch });
      if (action === "discover") setChoices(data);
      else if (action === "branches") {
        setBranches(data.branches);
        setBranch(data.branches.includes(data.defaultBranch) ? data.defaultBranch : data.branches[0] || "");
        if (!data.branches.length) setError("This repository has no branches. Add a commit on GitHub first.");
      } else {
        setSaved(data.connection);
        setVerified(Boolean(data.connection));
        setChoices(undefined);
      }
    } catch (err) {
      if (action === "check") setVerified(false);
      setError(err instanceof Error ? err.message : "Try again.");
    } finally {
      setBusy(false);
    }
  }

  const status = !saved ? "Disconnected" : verified ? "Connected" : busy ? "Checking…" : "Needs attention";
  return <section className={card.card} aria-labelledby="github-title">
    <div className={card.head}>
      <div className={card.title}>
        <div className={card.name}>
          <h2 id="github-title" className="heading-03">GitHub</h2>
          <span role="status" className={verified ? card.live : card.off}>{status}</span>
        </div>
        <p className="body-small">Optional · Check access to a repository and branch. This connection can only read code.</p>
        {saved && <p className="body-small"><strong>{saved.name}</strong> · {saved.branch}</p>}
      </div>
    </div>
    <div className={card.details}>
      {error && <StatusBanner tone="error">{error}</StatusBanner>}
      {!configured && <details className={card.setup}>
        <summary>Set up GitHub</summary>
        <ol className="body-small">
          <li><a href="https://github.com/settings/apps/new" target="_blank" rel="noreferrer">Create a private GitHub App</a> for this site. Disable webhooks and give Contents read-only access.</li>
          <li>Generate a private key. In your hosting settings, save the App ID as <code>CORE_GITHUB_APP_ID</code> and the key as <code>CORE_GITHUB_PRIVATE_KEY</code>.</li>
          <li>Restart the site, then return here to connect and select your repository.</li>
        </ol>
      </details>}
      {busy ? <p role="status">Checking GitHub…</p> : confirm ? <>
        <p>Remove the saved repository and branch from Core? To revoke the app’s access, also <a href="https://github.com/settings/installations" target="_blank" rel="noreferrer">uninstall it on GitHub</a>.</p>
        <div className={card.links}>
          <Button variant="secondary" onClick={() => setConfirm(false)}>Cancel</Button>
          <Button onClick={() => run("disconnect")}>Disconnect</Button>
        </div>
      </> : choices ? <>
        {choices.repositories.length > 0 ? <div className={card.selectors}>
          <label className={styles.field}>Repository
            <select className={styles.input} value={repository} onChange={event => run("branches", Number(event.target.value))}>
              <option value={0} disabled>Choose a repository</option>
              {choices.repositories.map(repo => <option key={repo.id} value={repo.id}>{repo.name}</option>)}
            </select>
          </label>
          <label className={styles.field}>Deployment branch
            <select className={styles.input} value={branch} disabled={!branches.length} onChange={event => setBranch(event.target.value)}>
              {!branches.length && <option value="">Choose a repository first</option>}
              {branches.map(name => <option key={name}>{name}</option>)}
            </select>
          </label>
        </div> : <p>Install the app on GitHub, choose “Only select repositories” and select this site’s repository. Return here and refresh the list.</p>}
        <div className={card.links}>
          {branch && <Button onClick={() => run("save")}>Save connection</Button>}
          <Button variant="secondary" onClick={() => run("discover")}>Refresh list</Button>
          <Button variant="tertiary" onClick={() => { setChoices(undefined); setError(""); }}>Cancel</Button>
          <a href={choices.installUrl} target="_blank" rel="noreferrer">{choices.installation ? "Manage access on GitHub" : "Install on GitHub"}</a>
        </div>
      </> : <div className={card.links}>
        {configured && <Button onClick={() => run("discover")}>{saved ? "Change connection" : "Connect to GitHub"}</Button>}
        {saved && configured && <Button variant="secondary" onClick={() => run("check")}>Check connection</Button>}
        {saved && <Button variant="tertiary" onClick={() => setConfirm(true)}>Disconnect</Button>}
      </div>}
    </div>
  </section>;
}
