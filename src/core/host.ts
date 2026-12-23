// Options written into the page by the site that serves the game. Without them the
// player uses the root of its own domain, exactly as the original does.
export type HostOptions = { base?: string; seat?: boolean }

const tag = /<script id="host" type="application\/json">[^<]*<\/script>/

export function parseHost(value: unknown): Required<HostOptions> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid host options')
  const { base = '', seat = false, ...rest } = value as Record<string, unknown>
  if (typeof base !== 'string' || !/^(?:\/[A-Za-z0-9_-]+)*$/.test(base)) throw Error('Invalid host base')
  if (typeof seat !== 'boolean' || Object.keys(rest).length) throw Error('Invalid host options')
  return { base, seat }
}

// Servers call this on dist/play/index.html instead of rewriting the game code.
export function hostPage(html: string, options: HostOptions) {
  const value = JSON.stringify(parseHost(options))
  if (!tag.test(html)) throw Error('This player has no host options')
  return html.replace(tag, () => '<script id="host" type="application/json">' + value + '</script>')
}

const node = globalThis.document?.getElementById('host')
export const host = parseHost(JSON.parse(node?.textContent?.trim() || '{}'))
export const hostPath = (path: string) => host.base + path
