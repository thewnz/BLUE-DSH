/** Security policy for the Electron-owned Host process and its diagnostics. */

const SENSITIVE_ENVIRONMENT_NAME = /(key|password|secret|token)/iu
const RUNTIME_INJECTION_NAMES = new Set([
  'DYLD_INSERT_LIBRARIES',
  'DYLD_LIBRARY_PATH',
  'ELECTRON_RUN_AS_NODE',
  'LD_LIBRARY_PATH',
  'LD_PRELOAD',
  'NODE_OPTIONS',
  'NODE_PATH',
])

/**
 * Copy the ambient environment without credentials or runtime-injection controls.
 * @param source - Electron's ambient process environment.
 * @returns A detached environment safe to pass to the local Harness Host.
 */
export function sanitizeHostEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const sanitized: NodeJS.ProcessEnv = {}
  for (const [name, value] of Object.entries(source)) {
    if (value === undefined
      || SENSITIVE_ENVIRONMENT_NAME.test(name)
      || RUNTIME_INJECTION_NAMES.has(name.toUpperCase())) continue
    sanitized[name] = value
  }
  return sanitized
}

/**
 * Remove common credential forms before Host output reaches logs or error UI.
 * @param input - One diagnostic chunk or assembled startup diagnostic.
 * @returns Text with recognizable secrets replaced by a stable marker.
 */
export function redactDiagnosticText(input: string): string {
  return input
    .replace(/\bBearer\s+[a-z0-9._~+/=-]{8,}/giu, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}/gu, '[REDACTED]')
    .replace(
      /((?:api[-_ ]?key|access[-_ ]?token|password|secret)\s*["']?\s*[:=]\s*["']?)[^\s"',;}]+/giu,
      '$1[REDACTED]',
    )
}
