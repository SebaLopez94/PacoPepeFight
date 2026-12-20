import { store } from '../server/blob.js'
import { rooms } from '../server/rooms.js'
export default { fetch: rooms(store) }
