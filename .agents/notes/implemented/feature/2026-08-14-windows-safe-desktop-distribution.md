# Agent Note: Windows safe desktop distribution

Status: implemented

English | [中文](2026-08-14-windows-safe-desktop-distribution.zh.md)

## Problem

The Harness Web profile is a complete Agent GUI, but its command-line entry requires users to start a process, wait for readiness, open a browser, and manage the Host lifecycle themselves. A community Windows release also needs an explicit licensing boundary: nearby projects include MIT-licensed launchers and desktop shells as well as an installer repository with no license.

## Decision

`apps/desktop` ships as an unofficial community Windows x64 distribution whose visible product name remains `DeepSeek Harness`. Electron owns a separately spawned, bundled Harness Host and displays the existing Web GUI in a sandboxed application window. The window appears immediately with a script-free local startup surface and switches to the Agent GUI only after the Host emits a validated `http://127.0.0.1:<port>` readiness origin.

The renderer has context isolation, sandboxing, Node integration disabled, permission denial, WebView denial, and exact-origin navigation. Only credential-free HTTPS links leave the application through the system browser. The Host environment excludes credential-named and runtime-injection variables, diagnostics redact common credential forms, and Windows shutdown terminates the complete Host tree with `taskkill /T /F`.

The system tray owns the application lifetime, reports startup and recovery state, exposes the diagnostics directory, and provides explicit restart and exit actions. Diagnostics keep a bounded active file and one rotated backup. Unexpected Host exit relaunches the complete application up to three times before recovery pauses for a user decision.

Electron Builder produces a per-user NSIS x64 installer with the runtime, Start menu shortcut, desktop shortcut, selectable installation directory, and normal ZIP compression. Uninstall preserves Harness configuration and credentials. Public distribution remains unsigned until a real Authenticode identity is supplied; release documentation states the SmartScreen consequence and never advises lowering Windows security.

## Alternatives considered

**Browser launcher only.** The MIT launcher provides useful readiness, status, and stop ideas, but it still requires Node.js and an external browser, so it does not satisfy the downloadable desktop-product requirement.

**Copy the community C#/WebView installer.** Its repository has no license. The project uses it only as an experience reference and copies no code, templates, or assets from it.

**Rewrite the Agent GUI and runtime.** Replacing the Web profile would duplicate the most complex and security-sensitive Harness behavior. The desktop instead keeps a replaceable Host boundary, following the client/backend separation used by mature Agent applications.

**Expose native IPC in the first release.** IPC can replace the loopback transport later, but changing the Host protocol together with the first Windows installer would enlarge the validation surface. Exact-origin loopback transport keeps the initial release incremental and testable.

## Verification

Desktop tests cover readiness parsing, process supervision, process-tree shutdown, environment filtering, diagnostic redaction and rotation, navigation decisions, recovery budgets, startup HTML, window lifecycle, packaging configuration, staged runtime presence, and release preflight. The Windows build also compares every runtime-relevant Web production file byte-for-byte during staging and AfterPack before generating the NSIS artifact; only debug source maps are excluded.

## Consequences

Users receive one installer and need neither a separate Node.js installation nor a browser workflow. The application keeps Agent core updates aligned with the upstream Harness instead of creating a second runtime implementation.

The installer is materially larger than a network bootstrap because it bundles Electron and the complete production Host closure. Unsigned community builds trigger normal Windows publisher warnings. The first release deliberately supports Windows x64 only and does not yet add worktree-isolated parallel desktop tasks or a native IPC transport.
