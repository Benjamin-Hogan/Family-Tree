/**
 * Local HTTP REST API — runs inside the Electron main process on localhost:3847.
 *
 * Lets any external program (scripts, Claude, automation tools) read and write
 * the family tree while the app is running.
 *
 * All write operations update the file on disk AND push a reload notification
 * to the renderer so the UI stays in sync.
 *
 * Base URL: http://localhost:3847/api
 *
 * Endpoints:
 *   GET    /api/health
 *   GET    /api/document
 *   GET    /api/persons
 *   GET    /api/persons/:id
 *   POST   /api/persons
 *   PATCH  /api/persons/:id
 *   DELETE /api/persons/:id
 *   GET    /api/relationships
 *   GET    /api/relationships/:id
 *   POST   /api/relationships
 *   PATCH  /api/relationships/:id
 *   DELETE /api/relationships/:id
 */

import { createServer, type IncomingMessage, type ServerResponse } from 'http'
import { readFile, writeFile } from 'fs/promises'
import { randomBytes } from 'crypto'
import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { Person } from '@shared/types/person'
import type { Relationship } from '@shared/types/relationship'

export const API_PORT = 3847

// Set by index.ts so writes can reload the renderer
type PushFn = (doc: FamilyTreeDocument, path: string) => Promise<void>
let pushToRenderer: PushFn | null = null
let getCurrentFilePath: (() => string | null) | null = null

export function configureApiServer(opts: {
  pushFn: PushFn
  getFilePath: () => string | null
}): void {
  pushToRenderer = opts.pushFn
  getCurrentFilePath = opts.getFilePath
}

// ── ID generation ─────────────────────────────────────────────────────────────

function genId(prefix: string): string {
  return `${prefix}_${randomBytes(6).toString('hex')}`
}

// ── File helpers ──────────────────────────────────────────────────────────────

async function readDoc(): Promise<{ doc: FamilyTreeDocument; path: string } | null> {
  const path = getCurrentFilePath?.()
  if (!path) return null
  const raw = await readFile(path, 'utf-8')
  return { doc: JSON.parse(raw) as FamilyTreeDocument, path }
}

async function writeDoc(doc: FamilyTreeDocument, path: string): Promise<void> {
  doc.meta.updatedAt = new Date().toISOString()
  await writeFile(path, JSON.stringify(doc, null, 2), 'utf-8')
  // Notify the running Electron renderer so the UI updates
  if (pushToRenderer) await pushToRenderer(doc, path)
}

// ── Request body parser ───────────────────────────────────────────────────────

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => { body += chunk })
    req.on('end', () => {
      try { resolve(body ? JSON.parse(body) : {}) }
      catch { reject(new Error('Invalid JSON body')) }
    })
    req.on('error', reject)
  })
}

// ── Response helpers ──────────────────────────────────────────────────────────

function json(res: ServerResponse, status: number, data: unknown): void {
  const body = JSON.stringify(data, null, 2)
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  })
  res.end(body)
}

function err(res: ServerResponse, status: number, message: string): void {
  json(res, status, { error: message })
}

// ── Route handler ─────────────────────────────────────────────────────────────

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/', `http://localhost:${API_PORT}`)
  const method = req.method?.toUpperCase() ?? 'GET'
  const parts = url.pathname.split('/').filter(Boolean) // ['api', 'persons', ':id']

  // CORS preflight
  if (method === 'OPTIONS') { json(res, 204, {}); return }

  // Only handle /api/...
  if (parts[0] !== 'api') { err(res, 404, 'Not found'); return }

  const resource = parts[1] // 'health' | 'document' | 'persons' | 'relationships'
  const id = parts[2]       // optional :id segment

  try {
    // ── GET /api/health ─────────────────────────────────────────────────────
    if (method === 'GET' && resource === 'health') {
      const path = getCurrentFilePath?.() ?? null
      if (!path) { json(res, 200, { status: 'ok', document: null }); return }
      const result = await readDoc()
      const doc = result?.doc
      json(res, 200, {
        status: 'ok',
        document: path,
        persons: doc ? Object.keys(doc.persons).length : 0,
        relationships: doc ? Object.keys(doc.relationships).length : 0,
        port: API_PORT,
      })
      return
    }

    // ── GET /api/document ───────────────────────────────────────────────────
    if (method === 'GET' && resource === 'document') {
      const result = await readDoc()
      if (!result) { err(res, 404, 'No document open'); return }
      json(res, 200, result.doc)
      return
    }

    // ── Persons ─────────────────────────────────────────────────────────────
    if (resource === 'persons') {
      const result = await readDoc()
      if (!result) { err(res, 404, 'No document open'); return }
      const { doc, path } = result

      if (method === 'GET' && !id) {
        json(res, 200, Object.values(doc.persons))
        return
      }

      if (method === 'GET' && id) {
        const p = doc.persons[id]
        if (!p) { err(res, 404, `Person ${id} not found`); return }
        json(res, 200, p)
        return
      }

      if (method === 'POST') {
        const body = await readBody(req) as Partial<Person>
        if (!body.firstName || !body.lastName) {
          err(res, 400, 'firstName and lastName are required'); return
        }
        const newId = genId('p')
        const person: Person = {
          id: newId,
          firstName: body.firstName,
          lastName: body.lastName,
          gender: body.gender ?? 'unknown',
          vitalStatus: body.vitalStatus ?? 'unknown',
          ...(body.middleName && { middleName: body.middleName }),
          ...(body.maidenName && { maidenName: body.maidenName }),
          ...(body.prefix && { prefix: body.prefix }),
          ...(body.suffix && { suffix: body.suffix }),
          ...(body.nickname && { nickname: body.nickname }),
          ...(body.birthDate && { birthDate: body.birthDate }),
          ...(body.birthPlace && { birthPlace: body.birthPlace }),
          ...(body.deathDate && { deathDate: body.deathDate }),
          ...(body.deathPlace && { deathPlace: body.deathPlace }),
          ...(body.occupation && { occupation: body.occupation }),
          ...(body.nationality && { nationality: body.nationality }),
          ...(body.religion && { religion: body.religion }),
          ...(body.education && { education: body.education }),
          ...(body.notes && { notes: body.notes }),
        }
        doc.persons[newId] = person
        await writeDoc(doc, path)
        json(res, 201, person)
        return
      }

      if (method === 'PATCH' && id) {
        const p = doc.persons[id]
        if (!p) { err(res, 404, `Person ${id} not found`); return }
        const body = await readBody(req) as Partial<Person>
        const updated = { ...p, ...body, id } // id is immutable
        doc.persons[id] = updated
        await writeDoc(doc, path)
        json(res, 200, updated)
        return
      }

      if (method === 'DELETE' && id) {
        if (!doc.persons[id]) { err(res, 404, `Person ${id} not found`); return }
        delete doc.persons[id]
        // Remove all relationships involving this person
        let relsRemoved = 0
        for (const [rid, r] of Object.entries(doc.relationships)) {
          if (r.person1Id === id || r.person2Id === id) {
            delete doc.relationships[rid]
            relsRemoved++
          }
        }
        await writeDoc(doc, path)
        json(res, 200, { deleted: id, relationshipsRemoved: relsRemoved })
        return
      }
    }

    // ── Relationships ────────────────────────────────────────────────────────
    if (resource === 'relationships') {
      const result = await readDoc()
      if (!result) { err(res, 404, 'No document open'); return }
      const { doc, path } = result

      if (method === 'GET' && !id) {
        // Optional ?personId= filter
        const personId = url.searchParams.get('personId')
        const rels = Object.values(doc.relationships).filter(
          (r) => !personId || r.person1Id === personId || r.person2Id === personId
        )
        json(res, 200, rels)
        return
      }

      if (method === 'GET' && id) {
        const r = doc.relationships[id]
        if (!r) { err(res, 404, `Relationship ${id} not found`); return }
        json(res, 200, r)
        return
      }

      if (method === 'POST') {
        const body = await readBody(req) as Partial<Relationship>
        if (!body.type || !body.person1Id || !body.person2Id) {
          err(res, 400, 'type, person1Id, and person2Id are required'); return
        }
        if (!doc.persons[body.person1Id]) { err(res, 400, `Person ${body.person1Id} not found`); return }
        if (!doc.persons[body.person2Id]) { err(res, 400, `Person ${body.person2Id} not found`); return }
        const newId = genId('r')
        const rel: Relationship = {
          id: newId,
          type: body.type,
          person1Id: body.person1Id,
          person2Id: body.person2Id,
          ...(body.parentChildType && { parentChildType: body.parentChildType }),
          ...(body.marriageDate && { marriageDate: body.marriageDate }),
          ...(body.marriagePlace && { marriagePlace: body.marriagePlace }),
          ...(body.divorced != null && { divorced: body.divorced }),
          ...(body.divorceDate && { divorceDate: body.divorceDate }),
          ...(body.notes && { notes: body.notes }),
        }
        doc.relationships[newId] = rel
        await writeDoc(doc, path)
        json(res, 201, rel)
        return
      }

      if (method === 'PATCH' && id) {
        const r = doc.relationships[id]
        if (!r) { err(res, 404, `Relationship ${id} not found`); return }
        const body = await readBody(req) as Partial<Relationship>
        const updated = { ...r, ...body, id } // id is immutable
        doc.relationships[id] = updated
        await writeDoc(doc, path)
        json(res, 200, updated)
        return
      }

      if (method === 'DELETE' && id) {
        if (!doc.relationships[id]) { err(res, 404, `Relationship ${id} not found`); return }
        delete doc.relationships[id]
        await writeDoc(doc, path)
        json(res, 200, { deleted: id })
        return
      }
    }

    err(res, 404, 'Not found')
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    err(res, 500, message)
  }
}

// ── Start / stop ──────────────────────────────────────────────────────────────

export function startApiServer(): void {
  const server = createServer((req, res) => {
    handle(req, res).catch((e) => {
      console.error('[api-server] Unhandled error:', e)
    })
  })

  server.listen(API_PORT, '127.0.0.1', () => {
    console.log(`[api-server] Listening on http://127.0.0.1:${API_PORT}/api`)
  })

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[api-server] Port ${API_PORT} in use — API disabled`)
    } else {
      console.error('[api-server] Error:', err)
    }
  })
}
