---
name: zkao-initialize
description: Initialize zkao for a repository. Turn code, docs, and relevant human decisions from local project conversations into a reusable codebase skill and a threat model for future scans.
---

# Initialize zkao

Give the next reviewer two things they can use from a fresh checkout: a short guide to where the important behavior lives, and an account of what the application promises to protect. This setup works locally without a zkao account.

Read the existing repository guidance, codebase skills, and root `zkao.md` first. Follow the main user or data flow from its entry point to the code that enforces its permissions. Use repository-relative paths, symbols, and tests that another reviewer can open.

## Recover the decisions behind the code

Look for decisions about who is trusted, what data may be shared, and which deployments the project supports. Use project-scoped history in the coding agent, or identify local sessions by their recorded working directory or repository before reading messages. Search for concrete role names, settings, or components from this checkout. Read the original human turns and later corrections. Text pasted from an issue, an assistant's proposal, or an unanswered question does not establish a maintainer decision.

Keep each excerpt verbatim and separate. In the private conversation with the user, show the relevant words next to the expectation you inferred and the code that supports or contradicts it. Before putting an excerpt **or its substance** into a file or zkao, get approval for the precise text, path or destination, and audience. A committed file may be public and will travel with the repo. Keep session paths, private identifiers, and secrets out of shared artifacts. If history is unavailable or approval is pending, continue from repository evidence and mark any material unknowns.

## Write the two artifacts

- **Codebase skill.** Extend the existing project skill where it fits. Otherwise use the repository's skill convention, defaulting to `.agents/skills/<project>-codebase/SKILL.md`. Give it matching `name` and `description` frontmatter that says when a reviewer should use it. Map each important behavior to an entry point, its enforcement code, and a relevant test or document. Link to the threat model.
- **Threat model.** Merge a compact threat model into root `zkao.md`, which zkao reads at the scanned commit. Where the repo already has a threat model, link to it and summarize the assumptions that should guide a scan. For each material boundary, identify the actor, asset, allowed action, and security property. Distinguish documented intent, observed enforcement, accepted risk, and unresolved assumptions. A mismatch between a promise and the code belongs in the open questions.

Preserve existing guidance and refresh stale references on repeat runs. Open the paths you cite, then tell the user what changed and which unanswered question would most affect a review.
