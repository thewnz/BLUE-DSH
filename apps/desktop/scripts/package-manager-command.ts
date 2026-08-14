/** Cross-platform package-manager invocation for desktop build subprocesses. */

/** Executable and arguments for one trusted build command. */
export interface BuildCommand {
  readonly command: string
  readonly args: readonly string[]
}

/**
 * Resolve pnpm without asking Node to spawn a Windows command shim directly.
 * @param platform - Build host platform.
 * @param nodeExecutable - Current Node executable.
 * @param npmExecPath - Package-manager JavaScript entry supplied by pnpm.
 * @param args - pnpm arguments.
 * @returns A spawnable command with no shell interpretation.
 */
export function packageManagerCommand(
  platform: NodeJS.Platform,
  nodeExecutable: string,
  npmExecPath: string | undefined,
  args: readonly string[],
): BuildCommand {
  if (platform !== 'win32') return { command: 'pnpm', args }
  if (npmExecPath === undefined || npmExecPath === '') {
    throw new Error('Windows desktop packaging must run through pnpm so npm_execpath identifies its JavaScript entry')
  }
  return { command: nodeExecutable, args: [npmExecPath, ...args] }
}
