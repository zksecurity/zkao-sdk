import { execFileSync, spawn } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir, hostname, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import {
  type ContributeSshAuthResponse,
  DEFAULT_BASE_URL,
  ZkaoApiError,
  createContributeSshChallenge,
  exchangeContributeSshAuth,
  resolveBaseUrlFromEnv,
} from "@zksecurity/zkao-sdk";
import {
  type SavedContributor,
  readContributorCredentials,
  saveContributorCredentials,
} from "./config";

const PENDING_CONTRIBUTOR_PATH = join(
  homedir(),
  ".zkao",
  "pending-contributor-login.json"
);

type PendingContributorLogin = {
  deviceCode: string;
  userCode: string;
  verificationUriComplete: string;
  origin: string;
  baseUrl?: string;
  interval: number;
  expiresAtMs: number;
};

type ContributorDeviceStart = {
  deviceCode: string;
  userCode: string;
  verificationUri: string;
  verificationUriComplete: string;
  expiresIn: number;
  interval: number;
};

type ContributorDevicePoll =
  | { status: "pending" }
  | { status: "slow_down" }
  | { status: "denied" }
  | { status: "expired" }
  | {
      status: "approved";
      kind: "contributor";
      token: string;
      expiresAt: string;
      contributor: {
        id: string;
        githubId: string;
        githubLogin: string;
        registered: true;
      };
      pointsBalance: number;
    };

function appOrigin(baseUrl: string): string {
  const url = new URL(baseUrl);
  const prefix = url.pathname.replace(/\/+$/, "").replace(/\/api\/v\d+$/, "");
  return `${url.origin}${prefix}`;
}

function openBrowser(url: string): void {
  const [cmd, args]: [string, string[]] =
    process.platform === "darwin"
      ? ["open", [url]]
      : process.platform === "win32"
        ? ["cmd", ["/c", "start", "", url]]
        : ["xdg-open", [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: "ignore" });
    child.on("error", () => {});
    child.unref();
  } catch {
    // Non-fatal: the URL is always printed.
  }
}

function writePendingContributor(pending: PendingContributorLogin): void {
  mkdirSync(dirname(PENDING_CONTRIBUTOR_PATH), { recursive: true, mode: 0o700 });
  writeFileSync(
    PENDING_CONTRIBUTOR_PATH,
    `${JSON.stringify(pending, null, 2)}\n`,
    { mode: 0o600 }
  );
  try {
    chmodSync(PENDING_CONTRIBUTOR_PATH, 0o600);
  } catch {
    // Ignore on filesystems without POSIX permissions.
  }
}

function readPendingContributor(): PendingContributorLogin | null {
  try {
    const raw = readFileSync(PENDING_CONTRIBUTOR_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<PendingContributorLogin>;
    if (
      typeof parsed.deviceCode === "string" &&
      typeof parsed.userCode === "string" &&
      typeof parsed.origin === "string" &&
      typeof parsed.interval === "number" &&
      typeof parsed.expiresAtMs === "number"
    ) {
      return parsed as PendingContributorLogin;
    }
  } catch {
    return null;
  }
  return null;
}

function clearPendingContributor(): void {
  try {
    unlinkSync(PENDING_CONTRIBUTOR_PATH);
  } catch {
    // Ignore ENOENT.
  }
}

function tryExec(
  cmd: string,
  args: string[],
  options?: { timeoutMs?: number; env?: NodeJS.ProcessEnv }
): { stdout: string; stderr: string; status: number } {
  try {
    const stdout = execFileSync(cmd, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: options?.timeoutMs ?? 5000,
      env: options?.env ?? process.env,
    });
    return { stdout, stderr: "", status: 0 };
  } catch (err) {
    const e = err as {
      stdout?: string | Buffer;
      stderr?: string | Buffer;
      status?: number | null;
    };
    return {
      stdout:
        typeof e.stdout === "string"
          ? e.stdout
          : e.stdout?.toString("utf8") ?? "",
      stderr:
        typeof e.stderr === "string"
          ? e.stderr
          : e.stderr?.toString("utf8") ?? "",
      status: typeof e.status === "number" ? e.status : 1,
    };
  }
}

/**
 * Auto-discover the user's GitHub username from local tools without prompting:
 *   1. Explicit override / ZKAO_GITHUB_LOGIN
 *   2. `ssh -T -o BatchMode=yes git@github.com` ("Hi <login>!")
 *   3. `gh api user -q .login`
 *   4. `git config github.user` or GitHub noreply email in `git config user.email`
 */
export function discoverGithubLogin(explicit?: string): string | null {
  const fromFlag = explicit?.trim().replace(/^@/, "");
  if (fromFlag) {
    return fromFlag;
  }
  const fromEnv = process.env.ZKAO_GITHUB_LOGIN?.trim().replace(/^@/, "");
  if (fromEnv) {
    return fromEnv;
  }

  // 1. `ssh -T git@github.com` returns exit code 1 with `Hi <login>! You've successfully authenticated...`
  const sshCheck = tryExec(
    "ssh",
    [
      "-T",
      "-o",
      "BatchMode=yes",
      "-o",
      "StrictHostKeyChecking=accept-new",
      "-o",
      "ConnectTimeout=5",
      "git@github.com",
    ],
    { timeoutMs: 6000 }
  );
  const sshMatch = /Hi ([A-Za-z0-9-]+)! You've successfully authenticated/.exec(
    `${sshCheck.stderr}\n${sshCheck.stdout}`
  );
  if (sshMatch?.[1]) {
    return sshMatch[1];
  }

  // 2. `gh` CLI
  const ghCheck = tryExec("gh", ["api", "user", "-q", ".login"], {
    timeoutMs: 4000,
  });
  const ghLogin = ghCheck.stdout.trim();
  if (ghCheck.status === 0 && /^[A-Za-z0-9-]+$/.test(ghLogin)) {
    return ghLogin;
  }

  // 3. `git config`
  const gitUser = tryExec("git", ["config", "--get", "github.user"], {
    timeoutMs: 2000,
  }).stdout.trim();
  if (/^[A-Za-z0-9-]+$/.test(gitUser)) {
    return gitUser;
  }

  const gitEmail = tryExec("git", ["config", "--get", "user.email"], {
    timeoutMs: 2000,
  }).stdout.trim();
  const noreplyMatch = /^(?:\d+\+)?([A-Za-z0-9-]+)@users\.noreply\.github\.com$/i.exec(
    gitEmail
  );
  if (noreplyMatch?.[1]) {
    return noreplyMatch[1];
  }

  return null;
}

type LocalSshSigner =
  | { kind: "agent"; publicKeyLine: string; label: string }
  | { kind: "file"; keyPath: string; label: string };

function listLocalSshSigners(explicitKeyPath?: string): LocalSshSigner[] {
  if (explicitKeyPath) {
    return [{ kind: "file", keyPath: explicitKeyPath, label: explicitKeyPath }];
  }
  const signers: LocalSshSigner[] = [];

  // Prefer ssh-agent keys first (already unlocked, zero passphrase prompt).
  const agentList = tryExec("ssh-add", ["-L"], { timeoutMs: 3000 });
  if (agentList.status === 0) {
    for (const line of agentList.stdout.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (
        trimmed &&
        !trimmed.startsWith("sk-") &&
        /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(256|384|521))\s+/.test(trimmed)
      ) {
        signers.push({
          kind: "agent",
          publicKeyLine: trimmed,
          label: `ssh-agent:${trimmed.split(/\s+/)[2] ?? "key"}`,
        });
      }
    }
  }

  // Fallback to default unencrypted private key files in ~/.ssh.
  const sshDir = join(homedir(), ".ssh");
  for (const name of ["id_ed25519", "id_ecdsa", "id_rsa"]) {
    const keyPath = join(sshDir, name);
    if (existsSync(keyPath)) {
      signers.push({ kind: "file", keyPath, label: `~/.ssh/${name}` });
    }
  }
  return signers;
}

function signPayloadWithSigner(
  signer: LocalSshSigner,
  payload: string,
  namespace: string
): string | null {
  const dir = mkdtempSync(join(tmpdir(), "zkao-ssh-sign-"));
  try {
    const msgPath = join(dir, "payload.json");
    writeFileSync(msgPath, payload, { encoding: "utf8", mode: 0o600 });
    const args = ["-Y", "sign", "-n", namespace];
    if (signer.kind === "agent") {
      const pubPath = join(dir, "agent.pub");
      writeFileSync(pubPath, `${signer.publicKeyLine}\n`, {
        encoding: "utf8",
        mode: 0o600,
      });
      args.push("-U", "-f", pubPath, msgPath);
    } else {
      args.push("-f", signer.keyPath, msgPath);
    }
    const res = tryExec("ssh-keygen", args, {
      timeoutMs: 5000,
      env: {
        ...process.env,
        SSH_ASKPASS_REQUIRE: "never",
        DISPLAY: "",
      },
    });
    if (res.status !== 0) {
      return null;
    }
    const sigPath = `${msgPath}.sig`;
    if (!existsSync(sigPath)) {
      return null;
    }
    return readFileSync(sigPath, "utf8").trim();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export type SshAuthAttemptResult =
  | { ok: true; auth: ContributeSshAuthResponse; saved: SavedContributor }
  | { ok: false; reason: string };

/**
 * Zero-click SSH authentication: discovers GitHub login, signs a single-use
 * server challenge via `ssh-keygen -Y sign`, verifies against GitHub's keys,
 * and saves the resulting `zkao_contrib_...` token in `~/.zkao/config.json`.
 */
export async function authenticateContributorWithSsh(options: {
  baseUrl?: string;
  githubLogin?: string;
  keyPath?: string;
}): Promise<SshAuthAttemptResult> {
  const effectiveBaseUrl =
    options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL;
  const login = discoverGithubLogin(options.githubLogin);
  if (!login) {
    return {
      ok: false,
      reason:
        "Could not detect your GitHub username automatically (tried ssh -T git@github.com, gh, and git config). Pass --github-login <username> or run `zkao login --contributor`.",
    };
  }

  const signers = listLocalSshSigners(options.keyPath);
  if (signers.length === 0) {
    return {
      ok: false,
      reason:
        "No usable local SSH keys found in ssh-agent or ~/.ssh. Run `zkao login --contributor` to authenticate with GitHub in your browser.",
    };
  }

  let lastError = "None of your local SSH keys matched the keys on GitHub.";
  for (const signer of signers) {
    let challenge;
    try {
      challenge = await createContributeSshChallenge({
        githubLogin: login,
        baseUrl: effectiveBaseUrl,
      });
    } catch (err) {
      return {
        ok: false,
        reason:
          err instanceof Error
            ? err.message
            : "Could not request SSH challenge from zkao.",
      };
    }

    const payload = JSON.stringify({
      v: 1,
      action: "ssh_auth",
      origin: challenge.origin,
      nonce: challenge.nonce,
      githubLogin: login,
      issuedAt: new Date().toISOString(),
    });
    const signature = signPayloadWithSigner(
      signer,
      payload,
      challenge.namespace
    );
    if (!signature) {
      continue;
    }

    try {
      const auth = await exchangeContributeSshAuth({
        payload,
        signature,
        label: `ssh:${hostname()}`,
        baseUrl: effectiveBaseUrl,
      });
      const saved: SavedContributor = {
        token: auth.token,
        baseUrl: options.baseUrl ?? resolveBaseUrlFromEnv(),
        githubLogin: auth.contributor.githubLogin,
        registered: auth.contributor.registered,
        expiresAt: auth.expiresAt,
      };
      saveContributorCredentials(saved);
      return { ok: true, auth, saved };
    } catch (err) {
      if (err instanceof ZkaoApiError && err.status === 401) {
        lastError = err.message;
        continue;
      }
      return {
        ok: false,
        reason: err instanceof Error ? err.message : String(err),
      };
    }
  }

  return { ok: false, reason: lastError };
}

/**
 * Resolve a contributor token for `zkao contribute` commands:
 *   1. Explicit token (`--token` / `ZKAO_API_TOKEN`)
 *   2. Saved `zkao_contrib_...` token in `~/.zkao/config.json`
 *   3. Zero-click SSH key exchange (tries local SSH keys automatically)
 */
export async function resolveOrAutoAuthContributor(options: {
  explicitToken?: string;
  baseUrl?: string;
  githubLogin?: string;
  keyPath?: string;
}): Promise<{ token: string; baseUrl?: string; autoAuthNotice?: string }> {
  if (options.explicitToken) {
    return { token: options.explicitToken, baseUrl: options.baseUrl };
  }
  const effectiveBaseUrl =
    options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL;
  const saved = readContributorCredentials(effectiveBaseUrl);
  if (saved) {
    return { token: saved.token, baseUrl: options.baseUrl };
  }

  const sshAttempt = await authenticateContributorWithSsh({
    baseUrl: options.baseUrl,
    githubLogin: options.githubLogin,
    keyPath: options.keyPath,
  });
  if (sshAttempt.ok) {
    return {
      token: sshAttempt.auth.token,
      baseUrl: options.baseUrl,
      autoAuthNotice: `Authenticated via GitHub SSH key as @${sshAttempt.auth.contributor.githubLogin}.`,
    };
  }

  throw new Error(
    `No contributor credentials found and automatic GitHub SSH auth did not succeed (${sshAttempt.reason}).\nRun \`zkao login --contributor\` to sign in with GitHub in your browser.`
  );
}

/** Start or complete the GitHub browser device flow (`zkao login --contributor`). */
export async function loginContributorDevice(options: {
  baseUrl?: string;
  noBrowser?: boolean;
  wait?: boolean;
  timeoutMs?: number;
}): Promise<void> {
  const effectiveBaseUrl =
    options.baseUrl ?? resolveBaseUrlFromEnv() ?? DEFAULT_BASE_URL;
  const origin = appOrigin(effectiveBaseUrl);
  const via = process.env.ZKAO_VIA?.trim() || "contribute-to-learn";

  const startRes = await fetch(`${origin}/api/auth/contributor-device`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ label: hostname(), via }),
  });
  if (!startRes.ok) {
    const body = (await startRes.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(
      body.error?.message ||
        `Could not start contributor login (HTTP ${startRes.status}).`
    );
  }
  const start = (await startRes.json()) as ContributorDeviceStart;
  const expiresAtMs = Date.now() + start.expiresIn * 1000;
  const pending: PendingContributorLogin = {
    deviceCode: start.deviceCode,
    userCode: start.userCode,
    verificationUriComplete: start.verificationUriComplete,
    origin,
    baseUrl: options.baseUrl ?? resolveBaseUrlFromEnv(),
    interval: start.interval,
    expiresAtMs,
  };
  writePendingContributor(pending);

  console.log(`Open ${start.verificationUriComplete}`);
  console.log(`Code: ${start.userCode}`);
  console.log(
    `Expires in ${Math.round(start.expiresIn / 60)} minutes (${new Date(expiresAtMs).toISOString()}).`
  );

  if (!options.noBrowser) {
    openBrowser(start.verificationUriComplete);
  }
  if (options.wait === false) {
    console.log(
      "After approving in your browser, run `zkao login --contributor --resume`."
    );
    return;
  }

  await pollPendingContributorUntilDone(pending, options.timeoutMs);
}

export async function resumeContributorDevice(options?: {
  timeoutMs?: number;
}): Promise<void> {
  const pending = readPendingContributor();
  if (!pending) {
    throw new Error(
      "No pending contributor login. Run `zkao login --contributor --no-wait --no-browser` first."
    );
  }
  if (pending.expiresAtMs <= Date.now()) {
    clearPendingContributor();
    throw new Error(
      "The pending contributor login expired. Run `zkao login --contributor` to start a new one."
    );
  }
  await pollPendingContributorUntilDone(pending, options?.timeoutMs ?? 10_000);
}

async function pollPendingContributorUntilDone(
  pending: PendingContributorLogin,
  timeoutMs?: number
): Promise<void> {
  const deadline = Math.min(
    pending.expiresAtMs,
    timeoutMs ? Date.now() + timeoutMs : pending.expiresAtMs
  );
  let intervalMs = Math.max(1000, pending.interval * 1000);

  while (true) {
    const res = await fetch(`${pending.origin}/api/auth/contributor-device/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceCode: pending.deviceCode }),
    });
    if (!res.ok) {
      throw new Error(`Polling contributor login failed (HTTP ${res.status}).`);
    }
    const body = (await res.json()) as ContributorDevicePoll;
    if (body.status === "approved") {
      clearPendingContributor();
      saveContributorCredentials({
        token: body.token,
        baseUrl: pending.baseUrl,
        githubLogin: body.contributor.githubLogin,
        registered: true,
        expiresAt: body.expiresAt,
      });
      console.log(
        `Authorized for Contribute to Learn as @${body.contributor.githubLogin} (points: ${body.pointsBalance}).`
      );
      return;
    }
    if (body.status === "denied") {
      clearPendingContributor();
      throw new Error("Authorization was denied.");
    }
    if (body.status === "expired") {
      clearPendingContributor();
      throw new Error(
        "The login code expired. Run `zkao login --contributor` to start again."
      );
    }
    if (body.status === "slow_down") {
      intervalMs += 2000;
    }
    if (Date.now() + intervalMs >= deadline) {
      console.log("Still waiting for approval.");
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}
