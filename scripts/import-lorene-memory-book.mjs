/**
 * Imports Lorene Harrison Memory Book data into Hogan.ftree
 * Run: node scripts/import-lorene-memory-book.mjs
 */

import { readFile, writeFile } from 'fs/promises'
import { randomBytes } from 'crypto'

const FILE = 'resources/Hogan.ftree'

function id(prefix = 'p') {
  return `${prefix}_${randomBytes(6).toString('hex')}`
}

const doc = JSON.parse(await readFile(FILE, 'utf-8'))
const P = doc.persons
const R = doc.relationships

// Convenience: existing key IDs
const lorene   = 'p_hMe1VGor'  // Lorene Jeanette Litscher Harrison
const royceHSr = 'p_S4whf5AP'  // Royce Harrison Sr. (husband)
const johnL    = 'p_bXo94AYL'  // John Christian Litscher (father)
const maeL     = 'p_BIf6-sMP'  // Mae Katherine Tooley Litscher (mother)
const janice   = 'p_wX4tpPes'  // Janice Marie Harrison Fairman
const mitch    = 'p_jCcInyFr'  // Mitch Fairman
const susie    = 'p_1BMcOUr8'  // Susie Ann Fairman
const gary     = 'p_ImIRJe8I'  // Gary David Fairman
const renee    = 'p_6LSclXtw'  // Renee Marie Fairman Hogan
const randy    = 'p_CcJ278DT'  // Randy Fairman
const jenny    = 'p_6b9Qe3qc'  // Jenny Fairman → Jennifer Renee Cerar
const ryanC    = 'p_5o1-MYPI'  // Ryan Cesar → Ryan Mitchell Cerar

// ── Fix existing records ───────────────────────────────────────────────────

// Lorene: fix maiden name spelling + add occupation
P[lorene].maidenName = 'Litscher'
P[lorene].birthPlace = 'West of Sauk City, Sauk County, Wisconsin'
P[lorene].occupation = 'Homemaker, Factory Worker, Deli Manager'
P[lorene].notes = (P[lorene].notes || '') +
  '\n\nOccupation details: Worked 12½ years at Industrial Coils Inc. (supervisor), then 16 years at Pierson\'s Super Market Delicatessen as deli & bakery manager. Retired at age 66 on Sept 17, 1986.'

// Lorene ↔ Royce marriage date
const loreneRoyceRel = Object.values(R).find(r => r.type === 'spouse' &&
  ((r.person1Id === lorene && r.person2Id === royceHSr) ||
   (r.person1Id === royceHSr && r.person2Id === lorene)))
if (loreneRoyceRel) {
  loreneRoyceRel.marriageDate = { year: 1938, month: 1, day: 15 }
  loreneRoyceRel.marriagePlace = 'Sauk County, Wisconsin'
}

// Fix Jenny Fairman → Jennifer Renee Cerar
P[jenny].firstName = 'Jennifer'
P[jenny].middleName = 'Renee'
P[jenny].lastName = 'Cerar'
P[jenny].maidenName = 'Fairman'
P[jenny].birthDate = { year: 1984, month: 2, day: 9 }

// Fix Ryan Cesar → Ryan Mitchell Cerar
P[ryanC].middleName = 'Mitchell'
P[ryanC].lastName = 'Cerar'
P[ryanC].maidenName = 'Fairman'
P[ryanC].birthDate = { year: 1986, month: 9, day: 15 }
delete P[ryanC].maidenName  // Ryan is male, remove maidenName

// ── Lorene's siblings ──────────────────────────────────────────────────────

const leroy = id()
P[leroy] = {
  id: leroy, firstName: 'LeRoy', middleName: 'Earl', lastName: 'Litscher',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1922, month: 1, day: 15 },
  nationality: 'American'
}

const robertL = id()
P[robertL] = {
  id: robertL, firstName: 'Robert', middleName: 'Howard', lastName: 'Litscher',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1924, month: 4, day: 20 },
  nationality: 'American'
}

const evelyn = id()
P[evelyn] = {
  id: evelyn, firstName: 'Evelyn', middleName: 'Rose', lastName: 'Trager',
  maidenName: 'Litscher', gender: 'female', vitalStatus: 'unknown',
  birthDate: { year: 1927, month: 2, day: 14 },
  nationality: 'American'
}

const johnH = id()
P[johnH] = {
  id: johnH, firstName: 'John', middleName: 'Henry', lastName: 'Litscher',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1928, month: 3, day: 31 },
  nationality: 'American'
}

const elaine = id()
P[elaine] = {
  id: elaine, firstName: 'Elaine', middleName: 'Kate', lastName: 'Pierce',
  maidenName: 'Litscher', gender: 'female', vitalStatus: 'unknown',
  birthDate: { year: 1930, month: 3, day: 2 },
  nationality: 'American'
}

const shirley = id()
P[shirley] = {
  id: shirley, firstName: 'Shirley', middleName: 'Mae', lastName: 'Litscher',
  gender: 'female', vitalStatus: 'deceased',
  notes: 'Stillborn — "never lived" per Lorene\'s memory book.',
  nationality: 'American'
}

// Parent → sibling relationships
for (const child of [leroy, robertL, evelyn, johnH, elaine, shirley]) {
  const r1 = id('r'); R[r1] = { id: r1, type: 'parentChild', person1Id: johnL, person2Id: child, parentChildType: 'biological' }
  const r2 = id('r'); R[r2] = { id: r2, type: 'parentChild', person1Id: maeL,  person2Id: child, parentChildType: 'biological' }
}

// ── Lorene & Royce's children (besides Janice who exists) ─────────────────

const robertH = id()
P[robertH] = {
  id: robertH, firstName: 'Robert', middleName: 'Lester', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1938, month: 5, day: 10 },
  birthPlace: 'Sauk County, Wisconsin', nationality: 'American'
}

const jamesH = id()
P[jamesH] = {
  id: jamesH, firstName: 'James', middleName: 'Royce', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1946, month: 12, day: 31 },
  nationality: 'American'
}

const donH = id()
P[donH] = {
  id: donH, firstName: 'Don', middleName: 'LaVerne', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1954, month: 9, day: 29 },
  nationality: 'American'
}

const royceJr = id()
P[royceJr] = {
  id: royceJr, firstName: 'Royce', middleName: 'Allen', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1958, month: 6, day: 18 },
  nationality: 'American'
}

for (const child of [robertH, jamesH, donH, royceJr]) {
  const r1 = id('r'); R[r1] = { id: r1, type: 'parentChild', person1Id: lorene,   person2Id: child, parentChildType: 'biological' }
  const r2 = id('r'); R[r2] = { id: r2, type: 'parentChild', person1Id: royceHSr, person2Id: child, parentChildType: 'biological' }
}

// ── Robert Lester Harrison's family ────────────────────────────────────────

const diane = id()
P[diane] = {
  id: diane, firstName: 'Diane', lastName: 'Harrison',
  maidenName: 'Segebrecht', gender: 'female', vitalStatus: 'deceased',
  birthDate: { year: 1944, month: 3, day: 12 },
  deathDate: { year: 1974, month: 7, day: 1 }
}
const dianeRobert = id('r')
R[dianeRobert] = { id: dianeRobert, type: 'spouse', person1Id: robertH, person2Id: diane }

const teresa = id()
P[teresa] = {
  id: teresa, firstName: 'Teresa', lastName: 'Kleinschmidt',
  maidenName: 'Harrison', gender: 'female', vitalStatus: 'unknown'
}
const r_t1 = id('r'); R[r_t1] = { id: r_t1, type: 'parentChild', person1Id: robertH, person2Id: teresa, parentChildType: 'biological' }
const r_t2 = id('r'); R[r_t2] = { id: r_t2, type: 'parentChild', person1Id: diane,   person2Id: teresa, parentChildType: 'biological' }

const jeff = id()
P[jeff] = { id: jeff, firstName: 'Jeff', lastName: 'Kleinschmidt', gender: 'male', vitalStatus: 'unknown' }
const jeffTeresa = id('r')
R[jeffTeresa] = { id: jeffTeresa, type: 'spouse', person1Id: jeff, person2Id: teresa, marriageDate: { year: 1981, month: 7, day: 25 } }

const sara = id()
P[sara] = {
  id: sara, firstName: 'Sara', middleName: 'Ann', lastName: 'Kleinschmidt',
  gender: 'female', vitalStatus: 'living', birthDate: { year: 1985, month: 7, day: 25 }
}
const r_s1 = id('r'); R[r_s1] = { id: r_s1, type: 'parentChild', person1Id: jeff,   person2Id: sara, parentChildType: 'biological' }
const r_s2 = id('r'); R[r_s2] = { id: r_s2, type: 'parentChild', person1Id: teresa, person2Id: sara, parentChildType: 'biological' }

const paul = id()
P[paul] = {
  id: paul, firstName: 'Paul', middleName: 'Carl', lastName: 'Kleinschmidt',
  gender: 'male', vitalStatus: 'living', birthDate: { year: 1988, month: 1, day: 7 }
}
const r_p1 = id('r'); R[r_p1] = { id: r_p1, type: 'parentChild', person1Id: jeff,   person2Id: paul, parentChildType: 'biological' }
const r_p2 = id('r'); R[r_p2] = { id: r_p2, type: 'parentChild', person1Id: teresa, person2Id: paul, parentChildType: 'biological' }

const lisaRae = id()
P[lisaRae] = {
  id: lisaRae, firstName: 'Lisa', middleName: 'Rae', lastName: 'Jacobson',
  maidenName: 'Harrison', gender: 'female', vitalStatus: 'unknown'
}
const r_lr1 = id('r'); R[r_lr1] = { id: r_lr1, type: 'parentChild', person1Id: robertH, person2Id: lisaRae, parentChildType: 'biological' }
const r_lr2 = id('r'); R[r_lr2] = { id: r_lr2, type: 'parentChild', person1Id: diane,   person2Id: lisaRae, parentChildType: 'biological' }

const brian = id()
P[brian] = { id: brian, firstName: 'Brian', lastName: 'Jacobson', gender: 'male', vitalStatus: 'unknown' }
const brianLisa = id('r')
R[brianLisa] = { id: brianLisa, type: 'spouse', person1Id: brian, person2Id: lisaRae, marriageDate: { year: 1984, month: 6, day: 30 } }

const douglas = id()
P[douglas] = {
  id: douglas, firstName: 'Douglas', lastName: 'Jacobson',
  gender: 'male', vitalStatus: 'living', birthDate: { year: 1985, month: 6, day: 30 }
}
const r_d1 = id('r'); R[r_d1] = { id: r_d1, type: 'parentChild', person1Id: brian,   person2Id: douglas, parentChildType: 'biological' }
const r_d2 = id('r'); R[r_d2] = { id: r_d2, type: 'parentChild', person1Id: lisaRae, person2Id: douglas, parentChildType: 'biological' }

const christopher = id()
P[christopher] = {
  id: christopher, firstName: 'Christopher', lastName: 'Jacobson',
  gender: 'male', vitalStatus: 'living', birthDate: { year: 1987, month: 9, day: 7 }
}
const r_c1 = id('r'); R[r_c1] = { id: r_c1, type: 'parentChild', person1Id: brian,   person2Id: christopher, parentChildType: 'biological' }
const r_c2 = id('r'); R[r_c2] = { id: r_c2, type: 'parentChild', person1Id: lisaRae, person2Id: christopher, parentChildType: 'biological' }

const robertRay = id()
P[robertRay] = {
  id: robertRay, firstName: 'Robert', middleName: 'Ray', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1974, month: 7, day: 16 }
}
const r_rr1 = id('r'); R[r_rr1] = { id: r_rr1, type: 'parentChild', person1Id: robertH, person2Id: robertRay, parentChildType: 'biological' }

// ── James Royce Harrison's family ──────────────────────────────────────────

const nita = id()
P[nita] = { id: nita, firstName: 'Nita', lastName: 'Harrison', maidenName: 'Trapp', gender: 'female', vitalStatus: 'unknown' }
const nimaJames = id('r')
R[nimaJames] = { id: nimaJames, type: 'spouse', person1Id: jamesH, person2Id: nita }

const taffy = id()
P[taffy] = {
  id: taffy, firstName: 'Taffy', middleName: 'Kay', lastName: 'Harrison',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1966, month: 2, day: 17 }
}
const r_tf1 = id('r'); R[r_tf1] = { id: r_tf1, type: 'parentChild', person1Id: jamesH, person2Id: taffy, parentChildType: 'biological' }
const r_tf2 = id('r'); R[r_tf2] = { id: r_tf2, type: 'parentChild', person1Id: nita,   person2Id: taffy, parentChildType: 'biological' }

// ── Don LaVerne Harrison's family ─────────────────────────────────────────

const debra = id()
P[debra] = { id: debra, firstName: 'Debra', lastName: 'Harrison', maidenName: 'Ryczek', gender: 'female', vitalStatus: 'unknown' }
const debraDon = id('r')
R[debraDon] = { id: debraDon, type: 'spouse', person1Id: donH, person2Id: debra }

const davidM = id()
P[davidM] = {
  id: davidM, firstName: 'David', middleName: 'Marshall', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1979, month: 6, day: 24 }
}
const r_dm1 = id('r'); R[r_dm1] = { id: r_dm1, type: 'parentChild', person1Id: donH,  person2Id: davidM, parentChildType: 'biological' }
const r_dm2 = id('r'); R[r_dm2] = { id: r_dm2, type: 'parentChild', person1Id: debra, person2Id: davidM, parentChildType: 'biological' }

// ── Royce Allen Harrison's family ─────────────────────────────────────────

const wendy = id()
P[wendy] = {
  id: wendy, firstName: 'Wendy', lastName: 'Harrison', maidenName: 'Cochran',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1957, month: 8, day: 27 }
}
const wendyRoyce = id('r')
R[wendyRoyce] = { id: wendyRoyce, type: 'spouse', person1Id: royceJr, person2Id: wendy }

// ── Marc Cerar — Susie's husband & parent of Jenny + Ryan ─────────────────

const marc = id()
P[marc] = {
  id: marc, firstName: 'Marc', lastName: 'Cerar',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1959, month: 4, day: 8 }
}
const marcSusie = id('r')
R[marcSusie] = { id: marcSusie, type: 'spouse', person1Id: marc, person2Id: susie }

// Marc as parent of Jenny and Ryan (Susie already linked to them as parent)
const r_mj = id('r'); R[r_mj] = { id: r_mj, type: 'parentChild', person1Id: marc, person2Id: jenny,  parentChildType: 'biological' }
const r_mr = id('r'); R[r_mr] = { id: r_mr, type: 'parentChild', person1Id: marc, person2Id: ryanC, parentChildType: 'biological' }

// ── Royce Harrison Sr.'s parents (mentioned in Special Memories) ───────────

const marshallH = id()
P[marshallH] = {
  id: marshallH, firstName: 'Marshall', lastName: 'Harrison',
  gender: 'male', vitalStatus: 'deceased',
  notes: 'Royce Harrison Sr.\'s father. "They became a big part of my life. I knew them from the time I was 15. I got married at 18." — Lorene. Celebrated 50th anniversary.'
}
const mildredH = id()
P[mildredH] = {
  id: mildredH, firstName: 'Mildred', lastName: 'Harrison',
  gender: 'female', vitalStatus: 'deceased',
  notes: 'Royce Harrison Sr.\'s mother. Golden anniversary celebrated with Lorene and family. "They would have been Wisconsin\'s your great-great-grandfolks." — Lorene to Jennifer.'
}
const marshallMildred = id('r')
R[marshallMildred] = { id: marshallMildred, type: 'spouse', person1Id: marshallH, person2Id: mildredH }
const r_mh1 = id('r'); R[r_mh1] = { id: r_mh1, type: 'parentChild', person1Id: marshallH, person2Id: royceHSr, parentChildType: 'biological' }
const r_mh2 = id('r'); R[r_mh2] = { id: r_mh2, type: 'parentChild', person1Id: mildredH, person2Id: royceHSr, parentChildType: 'biological' }

// ── Save ───────────────────────────────────────────────────────────────────

doc.meta.updatedAt = new Date().toISOString()
await writeFile(FILE, JSON.stringify(doc, null, 2), 'utf-8')
console.log('✅ Saved:', FILE)

const newPersonCount = Object.keys(P).length
const newRelCount = Object.keys(R).length
console.log(`   Persons: ${newPersonCount}  |  Relationships: ${newRelCount}`)
