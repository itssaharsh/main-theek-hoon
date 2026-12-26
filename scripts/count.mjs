// What the marks say. node --env-file=.env.local scripts/count.mjs      needs BLOB_READ_WRITE_TOKEN
import { list } from '@vercel/blob'
import { sum } from '../lib/count.js'
const names = []; let cursor
do { const page = await list({ prefix: 'games/', cursor }); names.push(...page.blobs.map(b => b.pathname)); cursor = page.cursor } while (cursor)
console.table(sum(names))
