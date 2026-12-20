import { createServer } from 'node:http'
import { store } from '../server/blob.js'
import { attachRelay } from '../server/relay.js'

const server = createServer((_, res) => res.writeHead(426).end())
attachRelay(server, store)
export default server
