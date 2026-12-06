// @ts-check
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLlmsTxt from "starlight-llms-txt";
import starlightOpenAPI, { openAPISidebarGroups } from "starlight-openapi";
import markdown from "./scripts/markdown.ts";

// One site per release channel: main builds docs.zkao.io, staging builds
// docs.staging.zkao.io with PUBLIC_DOCS_CHANNEL=staging.
const staging = process.env.PUBLIC_DOCS_CHANNEL === "staging";
const site = staging ? "https://docs.staging.zkao.io" : "https://docs.zkao.io";

export default defineConfig({
  site,
  integrations: [
    starlight({
      title: "zkao docs",
      description:
        "Drive zkao security audits from code: the REST API, the zkao CLI, the TypeScript SDK, the GitHub Action, and the agent skills.",
      logo: {
        src: "./src/assets/logo-docs.png",
        alt: "zkao docs",
        replacesTitle: true,
      },
      favicon: "/favicon.png",
      head: staging ? [{ tag: "meta", attrs: { name: "robots", content: "noindex" } }] : [],
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/zksecurity/zkao-sdk" },
      ],
      editLink: {
        baseUrl: `https://github.com/zksecurity/zkao-sdk/edit/${staging ? "staging" : "main"}/docs/`,
      },
      customCss: [
        "@fontsource/ibm-plex-sans/400.css",
        "@fontsource/ibm-plex-sans/500.css",
        "@fontsource/ibm-plex-sans/600.css",
        "@fontsource/ibm-plex-mono/400.css",
        "@fontsource-variable/space-grotesk",
        "./src/styles/theme.css",
      ],
      components: {
        Banner: "./src/components/Banner.astro",
        PageTitle: "./src/components/PageTitle.astro",
        SocialIcons: "./src/components/SocialIcons.astro",
      },
      plugins: [
        starlightOpenAPI([
          {
            base: "api",
            schema: "../openapi/v1.yaml",
            sidebar: { label: "Endpoints", collapsed: false },
          },
        ]),
        starlightLlmsTxt({
          projectName: "zkao",
          details:
            `zkao audits code repositories for security bugs, with a focus on cryptography and zero-knowledge circuits. A project API token drives one project: list repositories, launch and poll scans, triage findings, edit repository guidance, read credit usage, and publish results. Each page has a Markdown version. Replace its trailing slash with \`.md\`, or request the page with Accept: text/markdown. The home page is at /index.md. Install the three agent skills at ${site}/guides/agents/. Read the scan skill at ${site}/skill.md and the OpenAPI spec at ${site}/openapi/v1.yaml.` +
            (staging
              ? " These docs describe staging (https://staging.zkao.io) and the @zksecurity/zkao-cli@next release. Set ZKAO_URL=staging.zkao.io."
              : ""),
        }),
      ],
      sidebar: [
        {
          label: "Get started",
          items: ["index", "quickstart", "authentication", "environments"],
        },
        {
          label: "Guides",
          items: [
            "guides/scans",
            "guides/diff-scans",
            "guides/findings",
            "guides/guidance",
            "guides/reports",
            "guides/credits",
            "guides/publishing",
            "guides/webhooks",
            "guides/github-action",
            "guides/agents",
          ],
        },
        {
          label: "Reference",
          items: ["reference/cli", "reference/sdk", "reference/api-conventions"],
        },
        { label: "API reference", items: openAPISidebarGroups },
      ],
    }),
    markdown(),
  ],
});
