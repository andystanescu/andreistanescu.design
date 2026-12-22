"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { AdminIcon } from "@/components/admin/AdminIcon/AdminIcon";
import { Button } from "@/components/Button/Button";
import { StatusBanner } from "@/components/admin/StatusBanner/StatusBanner";
import styles from "./UpdateUpload.module.css";

type Staged = { id: string; stagedAt: string; version?: string; minimumNode?: string; supportedCoreVersions?: string[]; files?: { path: string; size: number }[]; error?: string };
type Job = { status: "queued" | "running" | "passed" | "failed" | "cancelled"; message: string; stagedId?: string };
type Operation = "upload" | "discard" | "test" | "install";
const limit = 50 * 1024 * 1024;

export function UpdateUpload({ configured, testConfigured, installConfigured, currentVersion }: { configured: boolean; testConfigured: boolean; installConfigured: boolean; currentVersion: string }) {
  const input = useRef<HTMLInputElement>(null);
  const busyRef = useRef(false);
  const [operation, setOperation] = useState<Operation | null>(null);
  const busy = operation !== null;
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [staged, setStaged] = useState<Staged | null>(null);
  const [job, setJob] = useState<Job | null>(null);
  const [automaticTestId, setAutomaticTestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [statusUnavailable, setStatusUnavailable] = useState(false);
  const [installStatus, setInstallStatus] = useState<{ status: string; message: string } | null>(null);
  const testActive = job?.status === "queued" || job?.status === "running";
  const installing = operation === "install" || installStatus?.status === "installing";
  const testing = Boolean(automaticTestId) || operation === "test" || testActive;
  const progressTitle = installing ? "Installing update" : testing ? "Testing update" : null;
  const progressDetail = installing
    ? installStatus?.status === "installing" ? installStatus.message : "Starting the installation."
    : testActive && statusUnavailable
      ? "Test status is temporarily unavailable. Checking again shortly."
      : testActive ? job.message : "Starting the isolated build test.";

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([fetch("/api/admin/updates/validate", { cache: "no-store", signal: controller.signal }), fetch("/api/admin/updates/test", { cache: "no-store", signal: controller.signal })]).then(async ([response, jobResponse]) => {
      if (!response.ok || !jobResponse.ok) throw new Error("Could not load the staged update.");
      const data = await response.json(), jobData = await jobResponse.json(); setStaged(data.staged); setJob(jobData.job?.stagedId === data.staged?.id ? jobData.job : null); setLoading(false);
    }).catch(() => { if (!controller.signal.aborted) { setError("Could not load the staged update. Refresh the page to try again."); setLoading(false); } });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!testActive || !staged?.id) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const response = await fetch("/api/admin/updates/test", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("Status unavailable");
        const data = await response.json();
        if (controller.signal.aborted) return;
        setStatusUnavailable(Boolean(data.statusUnavailable));
        if (data.job?.stagedId === staged?.id) setJob(data.job);
      } catch {
        if (!controller.signal.aborted) setStatusUnavailable(true);
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 2000);
    }
    timer = setTimeout(poll, 2000);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [testActive, staged?.id]);

  useEffect(() => {
    if (!installConfigured) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const response = await fetch("/api/admin/updates/install", { cache: "no-store", signal: controller.signal });
        if (!response.ok) return;
        const { installation } = await response.json();
        if (controller.signal.aborted) return;
        if (installation?.status === "installed" && installation.version !== currentVersion) {
          window.location.reload();
          return;
        }
        setInstallStatus(installation);
      } catch { /* The local server can be restarting during activation. */ }
      finally { if (!controller.signal.aborted) timer = setTimeout(poll, installing ? 1000 : 2000); }
    }
    void poll();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [installConfigured, currentVersion, installing]);

  async function install() {
    if (!staged || busyRef.current || job?.status !== "passed") return;
    busyRef.current = true;
    setOperation("install");
    setError("");
    try {
      const response = await fetch("/api/admin/updates/install", { method: "POST", headers: { "x-staged-update-id": staged.id } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setInstallStatus(result.installation);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not start installation.");
    } finally {
      busyRef.current = false;
      setOperation(null);
    }
  }

  async function upload(file: File | undefined) {
    if (!file || busyRef.current) return;
    setAttempt((value) => value + 1);
    if (!configured) { setError("The update signing key has not been configured for this site."); return; }
    if (!file.name.toLowerCase().endsWith(".zip")) { setError("Choose a .zip update package."); return; }
    if (!file.size || file.size > limit) { setError("Choose a non-empty package no larger than 50 MiB."); return; }
    busyRef.current = true; setOperation("upload"); setError("");
    try {
      const response = await fetch("/api/admin/updates/validate", { method: "POST", headers: { "Content-Type": "application/zip" }, body: file });
      const body = await response.json();
      if (!response.ok) setError(typeof body.error === "string" ? body.error : "The package could not be validated.");
      else {
        setStaged(body.staged);
        setJob(null);
        if (testConfigured) setAutomaticTestId(body.staged.id);
      }
    } catch { setError("The upload could not be completed. Check your connection and try again."); }
    finally { busyRef.current = false; setOperation(null); if (input.current) input.current.value = ""; }
  }

  function drop(event: DragEvent<HTMLButtonElement>) { event.preventDefault(); setDragging(false); void upload(event.dataTransfer.files[0]); }

  async function discard() {
    if (!staged || busyRef.current) return;
    busyRef.current = true; setOperation("discard"); setError(""); setAttempt((value) => value + 1);
    try {
      const response = await fetch("/api/admin/updates/validate", { method: "DELETE", headers: { "x-staged-update-id": staged.id } });
      const body = await response.json();
      if (!response.ok) setError(typeof body.error === "string" ? body.error : "The staged package could not be discarded.");
      else { setStaged(null); setJob(null); }
    } catch { setError("The staged package could not be discarded. Check your connection and try again."); }
    finally { busyRef.current = false; setOperation(null); }
  }

  const testUpdate = useCallback(async (id: string) => {
    if (busyRef.current) return;
    if (!testConfigured) { setError("The separate update test service has not been configured."); setAttempt((value) => value + 1); return; }
    busyRef.current = true; setOperation("test"); setError(""); setAttempt((value) => value + 1);
    try {
      const response = await fetch("/api/admin/updates/test", { method: "POST", headers: { "x-staged-update-id": id } });
      const body = await response.json();
      if (!response.ok) setError(typeof body.error === "string" ? body.error : "The test job could not be submitted.");
      else setJob({ ...body.job, stagedId: id });
    } catch { setError("The test job could not be submitted. Check your connection and try again."); }
    finally { busyRef.current = false; setOperation(null); }
  }, [testConfigured]);

  useEffect(() => {
    if (!automaticTestId || automaticTestId !== staged?.id) return;
    // Let the staged version comparison paint before submitting the test.
    let submitFrame = 0;
    const paintFrame = requestAnimationFrame(() => {
      submitFrame = requestAnimationFrame(() => {
        setAutomaticTestId(null);
        void testUpdate(automaticTestId);
      });
    });
    return () => { cancelAnimationFrame(paintFrame); cancelAnimationFrame(submitFrame); };
  }, [automaticTestId, staged?.id, testUpdate]);

  return <section className={styles.panel} aria-labelledby="updates-title">
    <div className={styles.header}>
      <div className={styles.intro}><h2 id="updates-title" className="heading-03">Updates</h2><p className="body-small">Installed version {currentVersion} · Review a signed update package.</p></div>
      {!staged && !loading && <Button variant="tertiary" onClick={() => { if (!busy) input.current?.click(); }} icon={<AdminIcon name="action-upload" />}>Choose update</Button>}
    </div>
    {!configured && <p className={styles.notice}>Update verification is unavailable until the site owner configures a trusted signing key.</p>}
    <input ref={input} className={styles.input} type="file" accept=".zip,application/zip" tabIndex={-1} aria-hidden="true" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; void upload(file); }} />
    {!staged && !loading && <button type="button" className={`${styles.dropZone} ${dragging ? styles.dragging : ""}`} aria-describedby="update-help" aria-disabled={busy} onClick={() => { if (!busy) input.current?.click(); }} onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
      <AdminIcon name="action-upload" /><span><strong>Drop an update .zip here, or choose a file</strong><span id="update-help">Signed ConScept packages only, up to 50 MiB. Validation does not change your site.</span></span>
    </button>}
    <p className={styles.progress} role="status">{loading ? "Checking for a staged package…" : busy && !progressTitle ? "Working on the update package…" : ""}</p>
    {progressTitle && (
      <div className={styles.updateProgress}>
        <div role="status">
          <strong>{progressTitle}</strong>
          <p className="body-small">{progressDetail}</p>
        </div>
        <div className={styles.progressTrack} role="progressbar" aria-label={progressTitle}>
          <span />
        </div>
      </div>
    )}
    {error && <StatusBanner key={attempt} tone="error" title="Update package" focus>{error}</StatusBanner>}
    {installStatus && !installing && <StatusBanner tone={installStatus.status === "installed" ? "success" : "error"} title={installStatus.status === "installed" ? "Update installed" : installStatus.status === "rolled_back" ? "Update rolled back" : "Installation failed"}>{installStatus.message}</StatusBanner>}
    {staged && <div className={styles.staged}>
      <div><h3 className="heading-03">{staged.version ? `Version ${staged.version} staged` : "Staged package needs attention"}</h3><p className="body-small">{staged.error || (installConfigured ? "Install becomes available after the test passes." : "The package passed validation and is held privately. Automatic installation is not configured for this site.")}</p></div>
      {staged.version && <p className="body-small"><strong>From</strong> Core {currentVersion} <span aria-hidden="true">→</span> <strong>To</strong> Core {staged.version}</p>}
      {staged.files && <><p className="body-small">Supported Core versions: {staged.supportedCoreVersions?.join(", ")} · Requires Node.js {staged.minimumNode} or newer · {staged.files.length} {staged.files.length === 1 ? "file" : "files"}</p><details><summary>View package contents</summary><ul className={styles.files}>{staged.files.map((file) => <li key={file.path}>{file.path} <span>({file.size} bytes)</span></li>)}</ul></details></>}
      {job && !testing && !installing && <StatusBanner tone={job.status === "failed" ? "error" : job.status === "passed" ? "success" : "info"} title={job.status === "passed" ? "Build passed" : `Test ${job.status}`}>{job.message}</StatusBanner>}
      {!testConfigured && <p className="body-small">A separate test service must be configured before a job can be submitted.</p>}
      {!busy && !testActive && !automaticTestId && installStatus?.status !== "installing" && !staged.error && (
        installConfigured && job?.status === "passed"
          ? <Button onClick={() => void install()}>Install update</Button>
          : <Button onClick={() => void testUpdate(staged.id)}>Test update</Button>
      )}
      {!busy && !testActive && !automaticTestId && installStatus?.status !== "installing" && <Button variant="tertiary" onClick={() => void discard()}>Discard package</Button>}
    </div>}
  </section>;
}
