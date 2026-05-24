# Repository Guidelines

## Project Structure & Module Organization
This repository is a Chrome Manifest V3 extension for automating parts of the Microsoft signup flow.

- `manifest.json`: extension manifest, permissions, content script registration.
- `background.js`: service worker; tab lookup, page opening, and message routing.
- `content/signup-live.js`: page automation for `signup.live.com`, field detection, filling, and step progression.
- `sidepanel/sidepanel.html|css|js`: side panel UI, runtime controls, logs, and account records.
- `docs/`: product and design notes.

Keep feature work localized: page automation belongs in `content/`, UI behavior in `sidepanel/`, and cross-tab orchestration in `background.js`.

## Build, Test, and Development Commands
There is no build step or package manager in this repo. Validate files directly:

- `node --check background.js`
- `node --check content/signup-live.js`
- `node --check sidepanel/sidepanel.js`

For manual testing:

1. Open `chrome://extensions/`
2. Enable Developer Mode
3. Load or reload this folder as an unpacked extension
4. Open the side panel and test against `https://signup.live.com/signup`

## Coding Style & Naming Conventions
- Use 2-space indentation in HTML/CSS/JS.
- Prefer plain ES modules/style-free browser JavaScript; avoid adding build tooling.
- Use `camelCase` for variables/functions, `UPPER_SNAKE_CASE` for constants, and kebab-case for file names only when already established.
- Keep selectors and automation rules explicit and defensive; prefer small helper functions over deeply nested logic.
- Use ASCII by default unless the file already contains Chinese UI copy.

## Testing Guidelines
Testing is currently manual plus syntax validation.

- Run `node --check` on every edited JS file.
- Reproduce the affected signup step in Chrome after reloading the extension.
- When changing UI, verify side panel layout in narrow widths.
- When changing automation, test both “auto run” and “reset” flows.

## Commit & Pull Request Guidelines
Git history is not available in this workspace, so use a simple convention:

- Commit titles should be imperative and scoped, for example: `feat: add consent-step automation`
- Keep PRs focused on one behavior change.
- Include a short summary, affected files, manual test notes, and screenshots for UI changes.

## Security & Configuration Tips
- Do not hardcode real credentials or tokens.
- Keep host permissions limited to `signup.live.com` unless expansion is required.
- Prefer `chrome.storage.local` for runtime state; document any new persisted keys in code comments.
