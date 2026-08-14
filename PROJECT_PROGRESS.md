# DeepSeek Harness Desktop — continuation record

Updated: 2026-08-14

## Goal

Ship a Windows desktop Agent application derived from the MIT-licensed DeepSeek Harness desktop work. The release must install with a `Setup.exe`, bundle its runtime, open in an application window, supervise its local Host, and default to restrictive Electron and subprocess policies.

## Current checkpoint

- [x] Collected the official Harness and four Windows desktop/launcher candidates.
- [x] Collected Codex and Hermes architecture references and Claude Code security documentation.
- [x] Audited repository licenses and selected the MIT-licensed `anywhere-labs/deepseek-harness-desktop` commit `dbb520f` as the base.
- [x] Created branch `agent/windows-safe-desktop` in this formal working copy.
- [x] Add a Windows x64 NSIS installer configuration and distribution metadata.
- [x] Build the Windows installer and verify its packaged runtime and one complete silent installation.
- [x] Perform a normal desktop-session GUI launch test outside the command sandbox.
- [x] Harden child environment, secret-bearing startup diagnostics, and Windows process-tree shutdown.
- [x] Pin navigation to the exact `127.0.0.1` Host origin, deny renderer permissions and embedded webviews, and allow only credential-free HTTPS external links.
- [x] Add bounded redacted logs, tray status and diagnostics actions, automatic Host recovery, and explicit failure/retry experiences.
- [x] Open an immediate script-free startup window with system theme, reduced-motion support, and visible local-security state.
- [x] Run focused tests, type checking, lint, documentation checks, packaging preflight, and build `Setup.exe`.
- [ ] Publish to the user's public GitHub repository `BLUE-DSH` after GitHub CLI authentication is available.

## Source audit

| Source | License | Use |
| --- | --- | --- |
| `deepseek-ai/deepseek-harness` | MIT | Upstream Agent runtime and authoritative behavior. |
| `anywhere-labs/deepseek-harness-desktop` | MIT | Selected base: tray lifecycle, strict renderer defaults, exact-origin navigation policy, readiness parser, and lifecycle tests. |
| `salathleizhang/deepseek-harness-desktop` | MIT | Packaging and restart-supervision reference; copy only where it improves the selected base and retain attribution. |
| `RYun601/dsh-launcher` | MIT | Status, stop, readiness, and environment-check product ideas; scripts are not the desktop runtime. |
| `121103qwq/deepseek-desktop` | No repository license found | Experience reference only. Do not copy code, assets, or installer templates. |
| `openai/codex` | Apache-2.0 | Architectural reference only: explicit sessions/events, approvals, sandbox policy, and worktree isolation. |
| `NousResearch/hermes-agent` | MIT | Architectural reference only: narrow preload, replaceable backend, desktop/backend separation. |
| Claude Code documentation | Documentation reference | Deny-first permissions, lifecycle hooks, and isolated subagent concepts; no implementation copied. |

## Decisions

- Keep the Harness Agent core as a separate supervised Host instead of forking its internal logic into Electron.
- Use the newest tested desktop lifecycle as the base; add Windows distribution features incrementally.
- Treat a loopback renderer as untrusted web content: sandbox it, deny permissions, pin navigation to the ready Host origin, and open only allowlisted external protocols through the OS.
- Never copy from the unlicensed installer repository.
- Prioritize a reliable single-task installer release. Worktree-isolated parallel tasks remain a later capability.

## Resume instructions

Read `AGENTS.md`, `docs/defensive-patterns.md`, `.agents/notes/README.md`, and this file before editing. Use `apply_patch` for file changes. Update this record and the Obsidian note after every completed milestone. Do not modify `../references`.

## Known blockers

- `gh` is not installed. The user selected the public repository name `BLUE-DSH`; publication still needs an authenticated GitHub CLI session and the account owner login.
- A public Windows build will be unsigned until the user supplies an Authenticode certificate; document the SmartScreen consequence without weakening the installer.
- The command sandbox still cannot open Chromium (`Crashpad not connected` before main-process logging), but a user-authorized Computer Use run proved the final renamed unpacked build starts as `DeepSeek Harness`, connects to its bundled Host, renders and interacts with the full Harness GUI without an external browser, hides to the tray on window close, and leaves no process after test cleanup.
- The corpus-wide translation check reports a pre-existing root `README.md`/`README.i18n.yaml` mismatch. Both changed bilingual pairs pass their targeted checks.

## Latest verification

- `vitest run apps/desktop/tests/packaging-config.spec.ts`: 8 tests passed after adding the NSIS target, per-user install policy, shortcuts, uninstall data-retention policy, and root Windows distribution command.
- Host security verification: 25 focused tests passed, followed by clean desktop source and test TypeScript checks. Coverage includes environment credential removal, runtime-injection removal, diagnostic redaction, and Windows `taskkill /T /F` tree termination.
- Navigation verification: 33 focused tests passed, followed by clean desktop source and test TypeScript checks. The policy rejects HTTP, URL credentials, local files, custom protocols, lookalike origins, other loopback ports, and WebView attachment.
- Desktop lifecycle verification: the complete desktop suite passes 67 tests across 9 files. New coverage verifies bounded log rotation, credential redaction, recovery counters, process-tree termination, navigation, packaging, runtime staging, window ownership, and macOS release preflight.
- Startup-surface verification: its focused test and both desktop TypeScript programs pass; the window appears before Host initialization and switches only after readiness validation.
- Final desktop verification: 71 tests across 11 files pass; targeted oxlint, both desktop TypeScript programs, `git diff --check`, Agent Note format/classification, changed bilingual pairs, and all Markdown links pass.
- Branding and complete-Web verification: 75 tests across 12 files pass. The application, tray, shortcuts, uninstall entry, executable, and installer are named `DeepSeek Harness`; packaging compares all 89 runtime-relevant Web production files byte-for-byte during staging and AfterPack. Debug-only source maps remain excluded.
- Final GUI smoke verification: the `dist-deepseek-harness-final` executable opened a unique `DeepSeek Harness` window, rendered existing workspaces and sessions, opened the complete settings surface, hid to the tray on close, retained five expected Electron processes, and cleaned all five after the verified main process stopped.
- Windows artifact: `DeepSeek-Harness-0.1.0-safe.1-x64.exe`, 157,842,794 bytes, SHA-256 `F3F6817BAC1C2DABF37CEC69787D9282D62298136FE309D20A2DABC73B651A77`, intentionally unsigned.
- Packaged runtime verification found the CLI and Web frontend in `win-unpacked`. A complete silent-install run produced the application, `app.asar`, Host CLI, Web frontend, and uninstaller (31,992 files; 618,422,885 bytes installed). The final build changes only installer compression and the last lint-safe desktop bundle.
- Dependency resolution completed, but the repository postinstall hook hit a host `uv_os_get_passwd` `ENOMEM` failure after packages were installed. Direct local test binaries work; treat this as a host/tooling issue unless it reproduces in product build steps.
