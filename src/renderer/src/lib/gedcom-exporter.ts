import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { Person, PartialDate } from '@shared/types/person'
import type { Relationship } from '@shared/types/relationship'
import { GEDCOM_VERSION } from '@shared/constants'

const MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const QUALIFIER_MAP: Record<string, string> = {
  abt: 'ABT',
  bef: 'BEF',
  aft: 'AFT',
  cal: 'CAL',
  est: 'EST'
}

function formatGedcomDate(date?: PartialDate): string | null {
  if (!date) return null
  if (date.raw) return date.raw.toUpperCase()

  const parts: string[] = []
  if (date.qualifier) parts.push(QUALIFIER_MAP[date.qualifier] ?? date.qualifier.toUpperCase())
  if (date.day) parts.push(String(date.day).padStart(2, '0'))
  if (date.month) parts.push(MONTH_ABBR[date.month - 1])
  if (date.year) parts.push(String(date.year))

  return parts.length > 0 ? parts.join(' ') : null
}

function gedcomLines(level: number, tag: string, value?: string): string[] {
  if (!value) return [`${level} ${tag}`]
  // Split long values at 255 chars using CONT
  const lines: string[] = []
  const firstLine = `${level} ${tag} ${value}`
  if (firstLine.length <= 255) {
    lines.push(firstLine)
  } else {
    lines.push(`${level} ${tag} ${value.slice(0, 255 - level - tag.length - 2)}`)
    let rest = value.slice(255 - level - tag.length - 2)
    while (rest.length > 0) {
      lines.push(`${level + 1} CONT ${rest.slice(0, 253)}`)
      rest = rest.slice(253)
    }
  }
  return lines
}

function personToGedcom(person: Person, personIndex: number): string[] {
  const lines: string[] = []
  const indi = `@I${personIndex}@`

  lines.push(`0 ${indi} INDI`)

  // Name
  const givenNames = [person.firstName, person.middleName].filter(Boolean).join(' ')
  const nameValue = `${givenNames} /${person.lastName}/`
  lines.push(`1 NAME ${nameValue}`)
  if (givenNames) lines.push(`2 GIVN ${givenNames}`)
  if (person.middleName) lines.push(`2 _MIDN ${person.middleName}`)
  if (person.lastName) lines.push(`2 SURN ${person.lastName}`)
  if (person.maidenName) lines.push(`2 _MARN ${person.maidenName}`)
  if (person.nickname) lines.push(`2 NICK ${person.nickname}`)
  if (person.prefix) lines.push(`2 NPFX ${person.prefix}`)
  if (person.suffix) lines.push(`2 NSFX ${person.suffix}`)

  // Sex
  const sexMap: Record<string, string> = { male: 'M', female: 'F', nonbinary: 'X', unknown: 'U' }
  lines.push(`1 SEX ${sexMap[person.gender] ?? 'U'}`)

  // Birth
  const birthDate = formatGedcomDate(person.birthDate)
  if (birthDate || person.birthPlace) {
    lines.push('1 BIRT')
    if (birthDate) lines.push(`2 DATE ${birthDate}`)
    if (person.birthPlace) lines.push(`2 PLAC ${person.birthPlace}`)
  }

  // Death
  if (person.vitalStatus === 'deceased') {
    const deathDate = formatGedcomDate(person.deathDate)
    lines.push('1 DEAT Y')
    if (deathDate) lines.push(`2 DATE ${deathDate}`)
    if (person.deathPlace) lines.push(`2 PLAC ${person.deathPlace}`)
  }

  // Occupation, nationality, religion
  if (person.occupation) lines.push(`1 OCCU ${person.occupation}`)
  if (person.nationality) lines.push(`1 NATI ${person.nationality}`)
  if (person.religion) lines.push(`1 RELI ${person.religion}`)

  // Notes
  if (person.notes) {
    lines.push(...gedcomLines(1, 'NOTE', person.notes))
  }

  return lines
}

/**
 * Build a GEDCOM 5.5.1 string from a FamilyTreeDocument.
 * Pure function — takes document, returns string.
 */
export function buildGedcom(document: FamilyTreeDocument): string {
  const lines: string[] = []
  const now = new Date()
  const dateStr = `${String(now.getDate()).padStart(2, '0')} ${MONTH_ABBR[now.getMonth()]} ${now.getFullYear()}`

  // HEAD
  lines.push('0 HEAD')
  lines.push('1 SOUR FamilyTreeApp')
  lines.push('2 VERS 1.0')
  lines.push('2 NAME Family Tree Desktop')
  lines.push('1 GEDC')
  lines.push(`2 VERS ${GEDCOM_VERSION}`)
  lines.push('2 FORM LINEAGE-LINKED')
  lines.push('1 CHAR UTF-8')
  lines.push(`1 DATE ${dateStr}`)
  if (document.meta.title) lines.push(`1 FILE ${document.meta.title}.ged`)

  // Build index maps: PersonId → GEDCOM @I<n>@ number
  const personGedcomIndex = new Map<string, number>()
  Object.keys(document.persons).forEach((id, i) => {
    personGedcomIndex.set(id, i + 1)
  })

  // Build family groups: each spouse pair becomes a FAM record
  // Key = "parentId1:parentId2" sorted, value = {husbandId, wifeId, childIds, relId}
  interface FamRecord {
    husb?: string
    wife?: string
    childIds: string[]
    marriageRel?: Relationship
    famIndex: number
  }
  const famMap = new Map<string, FamRecord>()
  let famCounter = 0

  // First pass: create FAM records from spouse relationships
  const spouseRels = Object.values(document.relationships).filter((r) => r.type === 'spouse')
  for (const rel of spouseRels) {
    const p1 = document.persons[rel.person1Id]
    const p2 = document.persons[rel.person2Id]
    if (!p1 || !p2) continue

    const key = [rel.person1Id, rel.person2Id].sort().join(':')
    if (!famMap.has(key)) {
      famCounter++
      const husb = p1.gender === 'female' ? rel.person2Id : rel.person1Id
      const wife = p1.gender === 'female' ? rel.person1Id : rel.person2Id
      famMap.set(key, { husb, wife, childIds: [], marriageRel: rel, famIndex: famCounter })
    }
  }

  // Single-parent families: parents with children but no spouse rel
  const parentChildRels = Object.values(document.relationships).filter((r) => r.type === 'parentChild')

  // Map each child → their family record
  const childToFam = new Map<string, string>() // childId → famKey

  for (const rel of parentChildRels) {
    const parentId = rel.person1Id
    const childId = rel.person2Id

    // Find existing FAM where this parent is husb or wife
    let famKey: string | undefined
    for (const [key, fam] of famMap) {
      if (fam.husb === parentId || fam.wife === parentId) {
        // Check if the child's other parent is in this family
        famKey = key
        break
      }
    }

    if (!famKey) {
      // Create single-parent family
      famCounter++
      const parent = document.persons[parentId]
      const key = `single:${parentId}`
      if (!famMap.has(key)) {
        famMap.set(key, {
          husb: parent?.gender !== 'female' ? parentId : undefined,
          wife: parent?.gender === 'female' ? parentId : undefined,
          childIds: [],
          famIndex: famCounter
        })
      }
      famKey = key
    }

    const fam = famMap.get(famKey)!
    if (!fam.childIds.includes(childId)) {
      fam.childIds.push(childId)
    }
    childToFam.set(childId, famKey)
  }

  // Map personId → list of FAM keys where they appear as spouse
  const personFams = new Map<string, string[]>()
  for (const [key, fam] of famMap) {
    if (fam.husb) {
      if (!personFams.has(fam.husb)) personFams.set(fam.husb, [])
      personFams.get(fam.husb)!.push(key)
    }
    if (fam.wife) {
      if (!personFams.has(fam.wife)) personFams.set(fam.wife, [])
      personFams.get(fam.wife)!.push(key)
    }
  }

  // Individual records
  for (const [personId, person] of Object.entries(document.persons)) {
    const idx = personGedcomIndex.get(personId)!
    const personLines = personToGedcom(person, idx)
    lines.push(...personLines)

    // FAMS links (families where this person is a spouse)
    const spouseFams = personFams.get(personId) ?? []
    for (const famKey of spouseFams) {
      const fam = famMap.get(famKey)!
      lines.push(`1 FAMS @F${fam.famIndex}@`)
    }

    // FAMC link (family where this person is a child)
    const famKey = childToFam.get(personId)
    if (famKey) {
      const fam = famMap.get(famKey)!
      const rel = parentChildRels.find(
        (r) => r.person2Id === personId && (r.person1Id === fam.husb || r.person1Id === fam.wife)
      )
      lines.push(`1 FAMC @F${fam.famIndex}@`)
      if (rel?.parentChildType && rel.parentChildType !== 'biological') {
        lines.push(`2 PEDI ${rel.parentChildType}`)
      }
    }
  }

  // FAM records
  for (const [, fam] of famMap) {
    lines.push(`0 @F${fam.famIndex}@ FAM`)
    if (fam.husb) {
      const idx = personGedcomIndex.get(fam.husb)!
      lines.push(`1 HUSB @I${idx}@`)
    }
    if (fam.wife) {
      const idx = personGedcomIndex.get(fam.wife)!
      lines.push(`1 WIFE @I${idx}@`)
    }
    for (const childId of fam.childIds) {
      const idx = personGedcomIndex.get(childId)!
      lines.push(`1 CHIL @I${idx}@`)
    }
    if (fam.marriageRel) {
      const marriageDate = formatGedcomDate(fam.marriageRel.marriageDate)
      if (marriageDate || fam.marriageRel.marriagePlace) {
        lines.push('1 MARR')
        if (marriageDate) lines.push(`2 DATE ${marriageDate}`)
        if (fam.marriageRel.marriagePlace) lines.push(`2 PLAC ${fam.marriageRel.marriagePlace}`)
      }
      if (fam.marriageRel.divorced) {
        const divorceDate = formatGedcomDate(fam.marriageRel.divorceDate)
        lines.push('1 DIV Y')
        if (divorceDate) lines.push(`2 DATE ${divorceDate}`)
      }
    }
  }

  // Trailer
  lines.push('0 TRLR')

  return lines.join('\n')
}
