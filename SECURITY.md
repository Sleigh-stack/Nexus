# Security policy

## Trust boundaries

NEXUS has three, and they are not equally trusted:

| Boundary | Rule |
|---|---|
| Browser bundle | Public by definition. No keys, no tokens, ever. |
| Dev/preview relay (`vite.config.ts`) | May hold credentials from the server environment. Development facility only. |
| Upstream AI provider | Receives only the messages you send it; responses are untrusted data rendered as markdown. |

Markdown rendering uses `react-markdown` with `remark-gfm` and `rehype-highlight`. Raw HTML is not enabled,
so model output cannot inject markup into the page.

## Reporting

Report vulnerabilities privately through [GitHub Security Advisories](../../security/advisories/new) or
contact the maintainer at <https://github.com/Sleigh-stack>. Please do not open a public issue.

Include reproduction steps, the affected endpoint or view, and your Node version.

## Known limitations

- The workspace endpoints (`/api/workspace/*`) read files and run a build command **on the machine running
  the dev server**. They are bound to the development server and are not hardened for exposure to a
  network. Do not publish the relay.
- The `direct` provider path stores a user-supplied key in local storage. That is a deliberate,
  user-visible choice, and it is not suitable for shared machines.

## Never commit

- `.env` files, keys or tokens.
- Captured transcripts containing anything private.
