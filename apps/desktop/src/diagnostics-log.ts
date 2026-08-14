/** Bounded, redacted diagnostics owned by the desktop application. */

import {
  appendFileSync,
  existsSync,
  mkdirSync,
  renameSync,
  statSync,
  unlinkSync,
} from 'node:fs'
import { join } from 'node:path'
import { redactDiagnosticText } from './security.ts'

const DEFAULT_MAX_BYTES = 1_048_576

/** A single-file desktop logger with one rotated backup. */
export interface DiagnosticsLogger {
  /** Directory exposed through the trusted tray action. */
  readonly directory: string
  /** Active UTF-8 log file. */
  readonly path: string
  /**
   * Append one redacted diagnostic record without throwing into app lifecycle code.
   * @param source - Short subsystem name.
   * @param message - Potentially multiline diagnostic text.
   */
  write(source: string, message: string): void
}

/**
 * Create a private, bounded diagnostics sink.
 * @param directory - Application-owned log directory.
 * @param maxBytes - Rotation threshold for the active file.
 * @returns A logger that retains the active file and one previous file.
 */
export function createDiagnosticsLogger(
  directory: string,
  maxBytes = DEFAULT_MAX_BYTES,
): DiagnosticsLogger {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error('desktop diagnostics maxBytes must be a positive safe integer')
  }
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const path = join(directory, 'desktop.log')
  const backupPath = join(directory, 'desktop.previous.log')

  const write = (source: string, message: string): void => {
    const redacted = redactDiagnosticText(message).replace(/\r?\n/gu, '\n  ')
    const record = `${new Date().toISOString()} [${source}] ${redacted}\n`
    try {
      if (existsSync(path) && statSync(path).size + Buffer.byteLength(record) > maxBytes) {
        if (existsSync(backupPath)) unlinkSync(backupPath)
        renameSync(path, backupPath)
      }
      appendFileSync(path, record, { encoding: 'utf8', mode: 0o600 })
    } catch {
      // Diagnostics must never keep the desktop from starting or stopping.
    }
  }

  return { directory, path, write }
}
