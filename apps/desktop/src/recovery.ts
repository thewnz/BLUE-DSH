/** Relaunch arguments for bounded automatic Host crash recovery. */

const RECOVERY_ARGUMENT_PREFIX = '--dsh-recovery-attempt='

/**
 * Remove internal recovery counters from an Electron relaunch argument list.
 * @param args - Electron arguments excluding the executable.
 * @returns A new argument list safe for an ordinary manual restart.
 */
export function clearRecoveryArguments(args: readonly string[]): string[] {
  return args.filter(arg => !arg.startsWith(RECOVERY_ARGUMENT_PREFIX))
}

/**
 * Increment the internal crash-recovery counter until the retry budget is exhausted.
 * @param args - Electron arguments excluding the executable.
 * @param maxAttempts - Maximum automatic relaunch count.
 * @returns Relaunch arguments, or undefined when manual intervention is required.
 */
export function nextRecoveryArguments(
  args: readonly string[],
  maxAttempts: number,
): string[] | undefined {
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error('desktop recovery maxAttempts must be a positive safe integer')
  }
  const raw = args.find(arg => arg.startsWith(RECOVERY_ARGUMENT_PREFIX))
    ?.slice(RECOVERY_ARGUMENT_PREFIX.length)
  const current = raw !== undefined && /^\d+$/u.test(raw) ? Number(raw) : 0
  if (!Number.isSafeInteger(current) || current >= maxAttempts) return undefined
  return [...clearRecoveryArguments(args), `${RECOVERY_ARGUMENT_PREFIX}${String(current + 1)}`]
}
