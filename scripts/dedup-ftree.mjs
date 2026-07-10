/**
 * Deduplicates persons in Hogan.ftree.
 * For each group of persons with the same firstName+middleName+lastName+birthYear,
 * keeps the first occurrence, redirects all relationships, then removes duplicates.
 * Also deduplicates relationships with the same type+person1+person2.
 */

import { readFile, writeFile } from 'fs/promises'

const FILE = 'resources/Hogan.ftree'
const doc = JSON.parse(await readFile(FILE, 'utf-8'))

const P = doc.persons
const R = doc.relationships

// ── Step 1: Group persons by identity key ─────────────────────────────────

function personKey(p) {
  const fname = (p.firstName || '').trim().toLowerCase()
  const mname = (p.middleName || '').trim().toLowerCase()
  const lname = (p.lastName || '').trim().toLowerCase()
  const byear = p.birthDate?.year ?? ''
  return `${fname}|${mname}|${lname}|${byear}`
}

// Map from identity key → [list of IDs in order encountered]
const groups = new Map()
for (const [id, person] of Object.entries(P)) {
  const key = personKey(person)
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(id)
}

// ── Step 2: For each duplicate group, decide which ID to keep ─────────────

// Build a redirect map: duplicateId → keptId
const redirect = new Map() // old ID → canonical ID

let dupPersonCount = 0
for (const [key, ids] of groups.entries()) {
  if (ids.length === 1) continue // no duplicates
  // Keep the first ID, redirect all others to it
  const [keep, ...extras] = ids
  console.log(`Dedup [${key}]: keeping ${keep}, removing ${extras.join(', ')}`)
  for (const extra of extras) {
    redirect.set(extra, keep)
    delete P[extra]
    dupPersonCount++
  }
}

console.log(`\nRemoved ${dupPersonCount} duplicate persons`)

// ── Step 3: Redirect relationships that reference removed IDs ─────────────

let relRedirected = 0
for (const [rid, rel] of Object.entries(R)) {
  const r1 = redirect.get(rel.person1Id)
  const r2 = redirect.get(rel.person2Id)
  if (r1) { R[rid].person1Id = r1; relRedirected++ }
  if (r2) { R[rid].person2Id = r2; relRedirected++ }
}
console.log(`Redirected ${relRedirected} relationship person references`)

// ── Step 4: Deduplicate relationships (same type + p1 + p2) ───────────────

const relKeys = new Map() // relKey → first rid
const toDeleteRels = []

for (const [rid, rel] of Object.entries(R)) {
  const key = `${rel.type}|${rel.person1Id}|${rel.person2Id}`
  const keyFlipped = `${rel.type}|${rel.person2Id}|${rel.person1Id}`
  // For spouse rels, order doesn't matter
  const normalKey = rel.type === 'spouse' && keyFlipped < key ? keyFlipped : key

  if (relKeys.has(normalKey)) {
    toDeleteRels.push(rid)
  } else {
    relKeys.set(normalKey, rid)
  }
}

for (const rid of toDeleteRels) {
  delete R[rid]
}
console.log(`Removed ${toDeleteRels.length} duplicate relationships`)

// ── Step 5: Remove self-referential relationships ─────────────────────────

let selfRefCount = 0
for (const [rid, rel] of Object.entries(R)) {
  if (rel.person1Id === rel.person2Id) {
    delete R[rid]
    selfRefCount++
  }
}
if (selfRefCount > 0) console.log(`Removed ${selfRefCount} self-referential relationships`)

// ── Step 6: Save ───────────────────────────────────────────────────────────

doc.meta.updatedAt = new Date().toISOString()
await writeFile(FILE, JSON.stringify(doc, null, 2), 'utf-8')

console.log(`\n✅ Saved: ${FILE}`)
console.log(`   Persons: ${Object.keys(P).length}  |  Relationships: ${Object.keys(R).length}`)
