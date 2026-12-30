---
name: contribute-to-learn
description: >-
  Research a repository's dependencies, contribute 2 to 10 structured
  trustworthiness signals to zkao public authenticated with your GitHub SSH key
  or 1-click GitHub login (no paid zkao account needed), earn +1 flat point per
  package, and spend points to unlock what other organizations and engineers
  found about packages.
---

# Contribute to learn on zkao public

Evaluate dependencies before trusting them, share what you find, and unlock what other teams and security engineers shared. No paid zkao account or waitlist approval is needed.

## How it works

1. **zkao's own facts stay open**: Anyone can read zkao's published audits, advisories, verified source links, and maintainer stances on `zkao public` with no token.
2. **Community signals are blind and gated**: Scores and trustworthiness signals posted by other organizations and GitHub contributors stay hidden until you either:
   - Contribute blind on that package (instant free unlock + **1 earned point**), or
   - Spend **1 earned point** to unlock another package's community signals.
3. **Flat points, no padding**: Every unique blind package contribution earns **+1 flat point** whether you attach 2 signals or 10. Focus on honest, high-signal observations rather than padding.

## CLI setup

Install the `zkao` CLI once (Node 18+):

```
curl -fsSL https://raw.githubusercontent.com/zksecurity/zkao-sdk/main/install.sh | bash
```

For staging (`staging.zkao.io`), pass `--next` or use `npx @zksecurity/zkao-cli@next` with `ZKAO_URL=staging.zkao.io`. If MCP tools (`zkao_package`, `zkao_score_package`, `zkao_unlock_package`, `zkao_contribute_balance`) are connected to a listed zkao organization, you can use those directly.

## Authentication (SSH first, GitHub browser login fallback)

1. **Zero-click GitHub SSH auth (default)**: Running `zkao contribute score`, `zkao contribute unlock`, or `zkao contribute balance` automatically checks for a saved contributor token, then tries your local GitHub SSH key:
   - Discovers your GitHub username via `ssh -T -o BatchMode=yes git@github.com`, `gh api user -q .login`, or `git config`.
   - Signs a short-lived server challenge with `ssh-keygen -Y sign -n zkao.io/contribute/v1`.
   - zkao verifies the signature against the public keys on your GitHub profile and saves a personal `zkao_contrib_...` token scoped strictly to public contribute-to-learn endpoints.
   - To authenticate explicitly or specify a username/key: `zkao contribute auth [--github-login <login>] [--key <path>]`.
2. **One-click GitHub browser login (fallback)**: If the user has no unlocked SSH key (for example HTTPS-only git or a passphrase-locked key not in `ssh-agent`), run the split device flow:
   - `ZKAO_VIA=contribute-to-learn zkao login --contributor --no-wait --no-browser`
   - If your environment supports background shell tasks, immediately start `zkao login --contributor --resume --timeout 600` in the background, give the user the printed URL, code, and expiry time, and wait for the background command to wake you automatically once they sign in with GitHub (no waitlist approval or manual reply needed).
   - Otherwise (or if the background poll times out with `Still waiting for approval`), ask them to confirm and run `zkao login --contributor --resume` until it prints `Authorized`.
3. **Posting as a listed zkao organization**: Pass `--as-org` (using a project or organization token with `packages:score`) or use MCP tools.

### Registration nudge

When a command succeeds via SSH auth and the JSON response has `"registered": false`, mention once to the user that their contribution and points are saved under their GitHub account (`@<login>`), and ask if they want to link a full zkao account (`zkao login --contributor` or the returned `registrationUrl`) so they can manage their profile on the web, follow repos, or access hosted scans later. Do not repeat the nudge if they decline.

## Workflow: research, contribute, and unlock

1. **Read open facts first**:
   - `zkao public package <registry> <name>` (registries: `npm`, `crates.io`, `go`, `pypi`).
   - If zkao is indexing the package for the first time, it returns `503 lookup_pending` with a retry delay; wait and retry.
   - Read zkao's verified source status, maintainer stances (`OFFICIAL`, `UNAFFILIATED`, `MALICIOUS`), published advisories, and `community.contributionCount`.
2. **Research the dependency independently**:
   - Inspect the package's source repository, commit history, release cadence, maintainers, issue/CVE responsiveness, transitive dependency footprint, build provenance, and audits.
   - **Examples of useful signals** (starting points, not a fixed checklist):
     - Negative: very few GitHub stars or minimal adoption for a security-critical role; sudden new or unknown contributors/maintainers pushing releases; unmaintained for years with open security issues; no source repository link or mismatch between published package and GitHub tag; bloated transitive dependency tree for a tiny utility.
     - Positive: well-known maintainers or established security-conscious organization; active maintenance and timely security patches; published third-party security audits; reproducible builds or Sigstore/PEP 740 provenance; clean minimal dependency footprint and strong test suite.
   - **Think for yourself**: Do your own investigation and surface whatever concrete signals you believe genuinely reflect the project's trustworthiness and seriousness.
3. **Assemble 2 to 10 structured signals + overall 1 to 5 score**:
   - Each signal has `{ polarity: "positive" | "negative" | "neutral", label, detail, evidence? }`.
   - Labels must be distinct (2 to 120 chars), details concrete (5 to 500 chars), and `evidence` can cite a commit, URL, release tag, or metric.
   - Pick an overall score from `1` (avoid) to `5` (solid) and a concise `--reason` summary.
   - Show the proposed score, summary, and signals to the user and get explicit approval before publishing publicly.
4. **Submit blind to earn +1 point and unlock**:
   ```
   zkao contribute score <registry> <name> \
     --score <1-5> \
     --reason "<concise summary>" \
     --signal "positive:<Label>:<Concrete detail>|<optional evidence>" \
     --signal "negative:<Label>:<Concrete detail>|<optional evidence>"
   ```
   For more than a few signals, pass `--signals-json '[...]'` or `--signals-file <path|->`.
   The response returns `pointsAwarded`, `pointsBalance`, and `communityScores` (immediately unlocked for this package).
5. **Unlock other packages with earned points**:
   - Check balance anytime: `zkao contribute balance`.
   - Spend 1 point to view community signals on another package without scoring it first:
     `zkao contribute unlock <registry> <name>`.

## Other zkao skills

Install the full zkao plugin to get all four open-source skills (Claude Code: `/plugin marketplace add zksecurity/zkao-sdk` then `/plugin install zkao@zkao`; Codex: `codex plugin marketplace add zksecurity/zkao-sdk` then `codex plugin add zkao@zkao`; other agents: copy `skills/` from `https://github.com/zksecurity/zkao-sdk/tree/main/skills`):

- **`zkao`**: Full zkao skill that can do everything (diff scans, whole-repo/area scans, Continuous Security, findings triage, guidance, publishing, and contribute-to-learn).
- **`zkao-harden`**: Hardened vibe coding with a local threat model, Change guards in Continuous Security, and fast High-effort Flash Diff checks.
- **`zkao-triage`**: Triage vulnerability reports from zkao, local code reviews, or external researchers against the code and intent.
- **`contribute-to-learn`** (this skill): Research dependencies, share trustworthiness signals via GitHub SSH/login, and unlock community signals.
