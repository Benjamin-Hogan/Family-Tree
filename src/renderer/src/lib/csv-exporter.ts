import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { Person } from '@shared/types/person'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Wrap a cell value in quotes and escape any internal quotes */
function cell(value: string | number | undefined | null): string {
  if (value === undefined || value === null || value === '') return ''
  const str = String(value).replace(/"/g, '""')
  // Always quote — safest for Excel/Sheets compatibility
  return `"${str}"`
}

function formatDate(day?: number, month?: number, year?: number): string {
  const parts: string[] = []
  if (year) parts.push(String(year))
  if (month) parts.push(String(month).padStart(2, '0'))
  if (day) parts.push(String(day).padStart(2, '0'))
  return parts.join('-') // YYYY-MM-DD where known
}

function fullName(p: Person | undefined): string {
  if (!p) return ''
  return [p.prefix, p.firstName, p.middleName, p.lastName, p.suffix].filter(Boolean).join(' ')
}

// ─── Main export ──────────────────────────────────────────────────────────────

/**
 * Exports the family tree as two CSV sheets concatenated together,
 * separated by a blank line and a section header.
 * Compatible with Excel, Google Sheets, and Numbers.
 *
 * Sheet 1 — People  (one row per person, denormalized with parent/spouse columns)
 * Sheet 2 — Relationships  (one row per relationship, for relational analysis)
 */
export function buildCsv(doc: FamilyTreeDocument): { people: string; relationships: string } {
  const persons = Object.values(doc.persons)
  const relationships = Object.values(doc.relationships)

  // Build lookup maps for quick relationship access
  const parentsByChild = new Map<string, Person[]>()   // childId → [parents]
  const spousesByPerson = new Map<string, Person[]>()  // personId → [spouses]
  const childrenByParent = new Map<string, Person[]>() // parentId → [children]

  for (const rel of relationships) {
    if (rel.type === 'parentChild') {
      const child = doc.persons[rel.person2Id]
      const parent = doc.persons[rel.person1Id]
      if (child && parent) {
        if (!parentsByChild.has(rel.person2Id)) parentsByChild.set(rel.person2Id, [])
        parentsByChild.get(rel.person2Id)!.push(parent)
        if (!childrenByParent.has(rel.person1Id)) childrenByParent.set(rel.person1Id, [])
        childrenByParent.get(rel.person1Id)!.push(child)
      }
    } else if (rel.type === 'spouse') {
      const p1 = doc.persons[rel.person1Id]
      const p2 = doc.persons[rel.person2Id]
      if (p1 && p2) {
        if (!spousesByPerson.has(rel.person1Id)) spousesByPerson.set(rel.person1Id, [])
        spousesByPerson.get(rel.person1Id)!.push(p2)
        if (!spousesByPerson.has(rel.person2Id)) spousesByPerson.set(rel.person2Id, [])
        spousesByPerson.get(rel.person2Id)!.push(p1)
      }
    }
  }

  // ── Sheet 1: People ─────────────────────────────────────────────────────────
  const peopleHeaders = [
    'ID',
    'Prefix',
    'First Name',
    'Middle Name',
    'Last Name',
    'Suffix',
    'Maiden Name',
    'Nickname',
    'Gender',
    'Vital Status',
    'Birth Day',
    'Birth Month',
    'Birth Year',
    'Birth Date (formatted)',
    'Birth Place',
    'Death Day',
    'Death Month',
    'Death Year',
    'Death Date (formatted)',
    'Death Place',
    'Occupation',
    'Nationality',
    'Religion',
    'Education',
    'Generation',
    'Father',
    'Mother',
    'Spouse(s)',
    'Children',
    'Notes'
  ].map((h) => cell(h)).join(',')

  const peopleRows = persons
    .sort((a, b) => {
      // Sort by generation first, then last name, then first name
      const genA = a.generation ?? 0
      const genB = b.generation ?? 0
      if (genA !== genB) return genA - genB
      return (a.lastName ?? '').localeCompare(b.lastName ?? '') ||
             (a.firstName ?? '').localeCompare(b.firstName ?? '')
    })
    .map((p) => {
      const parents = parentsByChild.get(p.id) ?? []
      // Assign by gender where known, then fill the remaining column(s) from
      // whoever is left — never repeating the same parent in both columns.
      const father = parents.find((par) => par.gender === 'male')
      const mother = parents.find((par) => par.gender === 'female')
      const leftovers = parents.filter((par) => par !== father && par !== mother)
      const parentA = father ?? leftovers.shift()
      const parentB = mother ?? leftovers.shift()

      const spouses = spousesByPerson.get(p.id) ?? []
      const children = childrenByParent.get(p.id) ?? []

      return [
        cell(p.id),
        cell(p.prefix),
        cell(p.firstName),
        cell(p.middleName),
        cell(p.lastName),
        cell(p.suffix),
        cell(p.maidenName),
        cell(p.nickname),
        cell(p.gender),
        cell(p.vitalStatus),
        cell(p.birthDate?.day),
        cell(p.birthDate?.month),
        cell(p.birthDate?.year),
        cell(formatDate(p.birthDate?.day, p.birthDate?.month, p.birthDate?.year)),
        cell(p.birthPlace),
        cell(p.deathDate?.day),
        cell(p.deathDate?.month),
        cell(p.deathDate?.year),
        cell(formatDate(p.deathDate?.day, p.deathDate?.month, p.deathDate?.year)),
        cell(p.deathPlace),
        cell(p.occupation),
        cell(p.nationality),
        cell(p.religion),
        cell(p.education),
        cell(p.generation),
        cell(fullName(parentA)),
        cell(fullName(parentB)),
        cell(spouses.map(fullName).join(' | ')),
        cell(children.map(fullName).join(' | ')),
        cell(p.notes)
      ].join(',')
    })

  const peopleSheet = [peopleHeaders, ...peopleRows].join('\r\n')

  // ── Sheet 2: Relationships ───────────────────────────────────────────────────
  const relHeaders = [
    'ID',
    'Type',
    'Person 1 ID',
    'Person 1 Name',
    'Person 2 ID',
    'Person 2 Name',
    'Relationship Nature',
    'Marriage Day',
    'Marriage Month',
    'Marriage Year',
    'Marriage Date (formatted)',
    'Marriage Place',
    'Divorced',
    'Divorce Year',
    'Notes'
  ].map((h) => cell(h)).join(',')

  const relRows = relationships.map((rel) => {
    const p1 = doc.persons[rel.person1Id]
    const p2 = doc.persons[rel.person2Id]
    const label = rel.type === 'parentChild' ? 'Parent → Child' : 'Spouse / Partner'

    return [
      cell(rel.id),
      cell(label),
      cell(rel.person1Id),
      cell(fullName(p1)),
      cell(rel.person2Id),
      cell(fullName(p2)),
      cell(rel.type === 'parentChild' ? (rel.parentChildType ?? 'biological') : ''),
      cell(rel.type === 'spouse' ? rel.marriageDate?.day : ''),
      cell(rel.type === 'spouse' ? rel.marriageDate?.month : ''),
      cell(rel.type === 'spouse' ? rel.marriageDate?.year : ''),
      cell(rel.type === 'spouse'
        ? formatDate(rel.marriageDate?.day, rel.marriageDate?.month, rel.marriageDate?.year)
        : ''),
      cell(rel.type === 'spouse' ? rel.marriagePlace : ''),
      cell(rel.type === 'spouse' ? (rel.divorced ? 'Yes' : 'No') : ''),
      cell(rel.type === 'spouse' && rel.divorced ? rel.divorceDate?.year : ''),
      cell(rel.notes)
    ].join(',')
  })

  const relSheet = [relHeaders, ...relRows].join('\r\n')

  return { people: peopleSheet, relationships: relSheet }
}

/**
 * Combines both sheets into one .csv file readable by Excel/Sheets.
 * Uses a blank line + header comment to separate them.
 */
export function buildCombinedCsv(doc: FamilyTreeDocument): string {
  const { people, relationships } = buildCsv(doc)
  const title = doc.meta.title ?? 'Family Tree'
  const date = new Date().toLocaleDateString()

  return [
    `"${title} — People","Exported ${date}"`,
    '',
    people,
    '',
    '',
    `"${title} — Relationships"`,
    '',
    relationships
  ].join('\r\n')
}
