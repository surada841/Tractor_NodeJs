<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Frontend data boundaries

- Keep demo business records and the demo session in browser storage behind shared typed state utilities, while keeping production API calls behind a centralized HTTP client and feature service modules; this preserves an easy switch to the separately supplied backend without mixing demo records into production data.

## Documentation-First Spec Gate (`Project-Documentation/`)

- Before adding or modifying any feature, route, field, API payload, validation, calculation, or role rule in `monthly_Expo`, verify it against `Project-Documentation/` (`02-Engineering-Specification-Pack/`, `04-Database-Documentation/`, `05-API-Documentation/`, `06-Security-Documentation/`).
- If the requested behavior is **not documented** (or contradicts the docs), **stop before editing code** and ask: *"This functionality (`<brief description>`) is not documented in `Project-Documentation/`. Do you want me to proceed and update the documentation for it?"*
- Only after user confirmation, update the relevant files in `Project-Documentation/` (and `11-Releases-and-Version-Control/CHANGELOG.md`) first, then implement the code to match. Pure bugfixes, styling tweaks, and refactors preserving documented behavior do not require a doc update.
