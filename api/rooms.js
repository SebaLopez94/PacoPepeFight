import { put, get, del } from '@vercel/blob'
import { rooms } from '../server/rooms.js'

const path = (id) =>
  'rooms/' + (process.env.VERCEL_ENV === 'production' ? 'live/' : 'preview/') + id + '.json'
const store = {
  async read(id) {
    const blob = await get(path(id), { access: 'private', useCache: false })
    if (!blob) return null
    return { room: await new Response(blob.stream).json(), etag: blob.blob.etag }
  },
  write(id, room, etag) {
    return put(path(id), JSON.stringify(room), {
      access: 'private',
      addRandomSuffix: false,
      contentType: 'application/json',
      ttlDays: 1,
      ...(etag ? { ifMatch: etag, allowOverwrite: true } : {}),
    })
  },
  remove: (id) => del(path(id)),
}
export default { fetch: rooms(store) }
