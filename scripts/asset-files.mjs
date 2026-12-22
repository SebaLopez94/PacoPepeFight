import { globSync } from 'node:fs'
import { basename } from 'node:path'

// Manifests and the browser identify built-in resources by filename, regardless of folder.
export function assetFiles(root, extension) {
  const files = new Map()
  for (const path of globSync('**/*' + extension, { cwd: root })) {
    const name = basename(path)
    if (files.has(name)) throw Error('Duplicate asset: ' + files.get(name) + ' and ' + path)
    files.set(name, path)
  }
  // Moving an image between folders must not change the order of bytes in cached bundles.
  return new Map([...files.keys()].sort().map((name) => [name, files.get(name)]))
}
