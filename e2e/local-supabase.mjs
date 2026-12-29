/**
 * A small stand-in for Supabase, for end-to-end tests without a cloud project.
 * It serves the few auth and REST calls this app makes, and runs every query on a real Postgres
 * with the real migration, as the `authenticated` role, so row-level security is really in force.
 * Tests only: tokens are not signed.
 */
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import pg from 'pg'

const PORT = Number(process.env.LOCAL_SUPABASE_PORT ?? 54321)
const DB = 'sideline_e2e'
const read = (path) => readFileSync(new URL(`../supabase/${path}`, import.meta.url), 'utf8')

const admin = new pg.Client({ database: 'postgres' })
await admin.connect()
await admin.query(`drop database if exists ${DB} with (force)`)
await admin.query(`create database ${DB}`)
await admin.end()

pg.types.setTypeParser(1082, (date) => date) // dates stay YYYY-MM-DD, as PostgREST returns them
pg.types.setTypeParser(20, Number)
const pool = new pg.Pool({ database: DB })
await pool.query(read('tests/bootstrap.sql'))
await pool.query(read('migrations/20261229000000_task_board.sql'))

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
function session(id) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const user = { id, aud: 'authenticated', role: 'authenticated', is_anonymous: true, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }
  const token = [b64({ alg: 'none', typ: 'JWT' }), b64({ sub: id, exp, role: 'authenticated' }), 'test'].join('.')
  return { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: id, user }
}
const subject = (req) => {
  try {
    return JSON.parse(Buffer.from(req.headers.authorization.split('.')[1], 'base64url')).sub
  } catch {
    return null
  }
}

const name = (id) => {
  if (!/^[a-z_]+$/.test(id)) throw new Error(`bad identifier ${id}`)
  return `"${id}"`
}

async function rest(req, url, body) {
  const table = name(url.pathname.split('/').pop())
  const values = []
  const bind = (v) => `$${values.push(v)}`
  const where = [...url.searchParams].filter(([, v]) => v.startsWith('eq.')).map(([k, v]) => `${name(k)} = ${bind(v.slice(3))}`)
  const filter = where.length ? ` where ${where.join(' and ')}` : ''
  const returning = req.headers.prefer?.includes('return=representation') ? ' returning *' : ''
  let sql
  if (req.method === 'GET') {
    const order = url.searchParams.get('order')?.split('.')
    sql = `select * from ${table}${filter}${order ? ` order by ${name(order[0])} ${order[1] === 'desc' ? 'desc' : 'asc'}` : ''}`
  } else if (req.method === 'POST') {
    const rows = [body].flat()
    const columns = Object.keys(rows[0])
    sql = `insert into ${table} (${columns.map(name)}) values ${rows.map((r) => `(${columns.map((c) => bind(r[c]))})`)}${returning}`
  } else if (req.method === 'PATCH') {
    const set = Object.entries(body).map(([k, v]) => `${name(k)} = ${bind(v)}`)
    sql = `update ${table} set ${set}${filter}${returning}`
  } else sql = `delete from ${table}${filter}`

  const client = await pool.connect()
  try {
    await client.query('begin')
    const uid = subject(req)
    await client.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ''])
    await client.query(`set local role ${uid ? 'authenticated' : 'anon'}`)
    const { rows } = await client.query(sql, values)
    await client.query('commit')
    return rows
  } catch (e) {
    await client.query('rollback')
    throw e
  } finally {
    client.release()
  }
}

createServer(async (req, res) => {
  const reply = (status, data) => {
    res.writeHead(status, {
      'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization',
      'access-control-allow-methods': 'GET, POST, PATCH, DELETE',
    })
    res.end(data === undefined ? undefined : JSON.stringify(data))
  }
  if (req.method === 'OPTIONS') return reply(200)
  const url = new URL(req.url, 'http://localhost')
  let text = ''
  for await (const chunk of req) text += chunk
  const body = text ? JSON.parse(text) : undefined
  try {
    if (url.pathname === '/auth/v1/signup') {
      const { rows } = await pool.query('insert into auth.users (id) values ($1) returning id', [randomUUID()])
      return reply(200, session(rows[0].id))
    }
    if (url.pathname === '/auth/v1/token') return reply(200, session(body.refresh_token))
    if (url.pathname.startsWith('/rest/v1/')) return reply(200, await rest(req, url, body))
    reply(url.pathname === '/' ? 200 : 404, {})
  } catch (e) {
    reply(400, { message: e.message, code: e.code })
  }
}).listen(PORT, () => console.log(`Local Supabase stand-in on ${PORT}`))
