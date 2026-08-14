/** Pure navigation decisions for the untrusted loopback renderer. */

export type NavigationDecision = 'allow-host' | 'deny' | 'open-external'

/**
 * Classify a renderer navigation without performing an operating-system action.
 * @param raw - URL requested by the renderer.
 * @param hostOrigin - Exact loopback origin emitted by the supervised Host.
 * @returns The only permitted handling for the URL.
 */
export function classifyNavigation(raw: string, hostOrigin: string): NavigationDecision {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return 'deny'
  }
  if (url.origin === hostOrigin) return 'allow-host'
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '') return 'deny'
  return 'open-external'
}
