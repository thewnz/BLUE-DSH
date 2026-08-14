/** Static startup surface shown while the bundled local Host becomes ready. */

const STARTUP_HTML = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
  <title>DeepSeek Harness</title>
  <style>
    :root { color-scheme: light dark; --bg: #f3f3f3; --panel: #ffffff; --text: #1a1a1a; --muted: #616161; --line: #e1dfdd; --accent: #0f6cbd; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px; background: var(--bg); color: var(--text); font: 14px/1.5 "Segoe UI Variable", "Segoe UI", sans-serif; }
    main { width: min(620px, 100%); padding: 40px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); box-shadow: 0 8px 24px rgb(0 0 0 / 8%); }
    .brand { display: flex; align-items: center; gap: 12px; color: var(--muted); font-weight: 600; }
    .mark { display: grid; width: 32px; height: 32px; place-items: center; border-radius: 7px; background: var(--accent); color: #fff; font-size: 16px; }
    h1 { margin: 32px 0 8px; font-size: 28px; line-height: 1.2; font-weight: 600; letter-spacing: -0.02em; }
    p { margin: 0; color: var(--muted); }
    .progress { height: 3px; margin: 28px 0; overflow: hidden; border-radius: 2px; background: color-mix(in srgb, var(--accent) 18%, transparent); }
    .progress::after { content: ""; display: block; width: 38%; height: 100%; background: var(--accent); animation: loading 1.4s ease-in-out infinite; }
    dl { display: grid; grid-template-columns: max-content 1fr; gap: 12px 24px; margin: 0; padding-top: 24px; border-top: 1px solid var(--line); }
    dt { color: var(--muted); }
    dd { margin: 0; font-weight: 600; }
    .ok { color: #107c10; }
    @keyframes loading { from { transform: translateX(-110%); } to { transform: translateX(290%); } }
    @media (prefers-color-scheme: dark) { :root { --bg: #202020; --panel: #2b2b2b; --text: #fff; --muted: #c8c8c8; --line: #454545; --accent: #60a5df; } .ok { color: #6ccb5f; } }
    @media (prefers-reduced-motion: reduce) { .progress::after { width: 72%; animation: none; } }
  </style>
</head>
<body>
  <main role="status" aria-live="polite">
    <div class="brand"><span class="mark" aria-hidden="true">D</span> DeepSeek Harness</div>
    <h1>Starting the local Agent</h1>
    <p>The bundled runtime is preparing your workspace. This usually takes a few seconds.</p>
    <div class="progress" aria-hidden="true"></div>
    <dl>
      <dt>Connection</dt><dd class="ok">Loopback only</dd>
      <dt>Browser permissions</dt><dd>Blocked by default</dd>
      <dt>Runtime</dt><dd>Bundled — no Node.js setup</dd>
    </dl>
  </main>
</body>
</html>`

/** @returns A script-free data URL for the startup BrowserWindow. */
export function startupPageDataUrl(): string {
  return `data:text/html;charset=utf-8,${encodeURIComponent(STARTUP_HTML)}`
}
