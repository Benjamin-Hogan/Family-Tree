import type { FamilyTreeDocument } from '@shared/types/family-tree'
import type { Person, PartialDate } from '@shared/types/person'
import { createNewDocument } from '@shared/types/family-tree'
import { generatePersonId, generateRelationshipId } from './id-gen'

interface GedcomLine {
  level: number
  xref?: string // @I1@
  tag: string
  value: string
}

function parseLine(line: string): GedcomLine | null {
  const match = line.match(/^(\d+)\s+(@\S+@)?\s*(\w+)(.*)$/)
  if (!match) return null
  return {
    level: parseInt(match[1]),
    xref: match[2]?.replace(/@/g, ''),
    tag: match[3],
    value: match[4]?.trim() ?? ''
  }
}

function parseGedcomDate(dateStr: string): PartialDate | undefined {
  if (!dateStr) return undefined
  const QUALIFIER_MAP: Record<string, PartialDate['qualifier']> = {
    ABT: 'abt',
    BEF: 'bef',
    AFT: 'aft',
    CAL: 'cal',
    EST: 'est'
  }
  const MONTHS: Record<string, number> = {
    JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
    JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12
  }

  const parts = dateStr.trim().toUpperCase().split(/\s+/)
  const result: PartialDate = { raw: dateStr }
  let idx = 0

  // Check for qualifier
  if (QUALIFIER_MAP[parts[idx]]) {
    result.qualifier = QUALIFIER_MAP[parts[idx]]
    idx++
  }

  // Try DD MMM YYYY or MMM YYYY or YYYY
  if (idx < parts.length && /^\d{1,2}$/.test(parts[idx])) {
    result.day = parseInt(parts[idx])
    idx++
  }
  if (idx < parts.length && MONTHS[parts[idx]]) {
    result.month = MONTHS[parts[idx]]
    idx++
  }
  if (idx < parts.length && /^\d{3,4}$/.test(parts[idx])) {
    result.year = parseInt(parts[idx])
  }

  return result
}

/**
 * Parse a GEDCOM 5.5.1 string into a FamilyTreeDocument.
 */
export function parseGedcom(gedcomText: string, title = 'Imported Tree'): FamilyTreeDocument {
  const doc = createNewDocument(title)
  const lines = gedcomText
    .split(/\r?\n/)
    .map(parseLine)
    .filter(Boolean) as GedcomLine[]

  // Pass 1: Build INDI and FAM records from raw lines
  interface IndiRecord {
    gedId: string
    lines: GedcomLine[]
  }
  interface FamRecord {
    gedId: string
    husb?: string
    wife?: string
    children: string[]
    lines: GedcomLine[]
  }

  const indis: IndiRecord[] = []
  const fams: FamRecord[] = []
  let currentIndi: IndiRecord | null = null
  let currentFam: FamRecord | null = null

  for (const line of lines) {
    if (line.level === 0) {
      if (currentIndi) indis.push(currentIndi)
      if (currentFam) fams.push(currentFam)
      currentIndi = null
      currentFam = null

      if (line.xref && line.tag === 'INDI') {
        currentIndi = { gedId: line.xref, lines: [] }
      } else if (line.xref && line.tag === 'FAM') {
        currentFam = { gedId: line.xref, husb: undefined, wife: undefined, children: [], lines: [] }
      }
    } else {
      if (currentIndi) currentIndi.lines.push(line)
      if (currentFam) {
        currentFam.lines.push(line)
        if (line.level === 1) {
          const ref = line.value.replace(/@/g, '')
          if (line.tag === 'HUSB') currentFam.husb = ref
          else if (line.tag === 'WIFE') currentFam.wife = ref
          else if (line.tag === 'CHIL') currentFam.children.push(ref)
        }
      }
    }
  }
  if (currentIndi) indis.push(currentIndi)
  if (currentFam) fams.push(currentFam)

  // Pass 2: Convert INDI records → Person objects
  const gedIdToPersonId = new Map<string, string>()

  for (const indi of indis) {
    const personId = generatePersonId()
    gedIdToPersonId.set(indi.gedId, personId)

    const person: Person = {
      id: personId,
      firstName: '',
      lastName: '',
      gender: 'unknown',
      vitalStatus: 'unknown'
    }

    let inBirt = false
    let inDeat = false
    let noteLines: string[] = []

    for (const line of indi.lines) {
      if (line.level === 1) {
        inBirt = line.tag === 'BIRT'
        inDeat = line.tag === 'DEAT'

        switch (line.tag) {
          case 'NAME': {
            // Extract given and surname from "Given /Surname/"
            const nameMatch = line.value.match(/^(.*?)\s*\/(.+?)\/\s*(.*)$/)
            if (nameMatch) {
              person.firstName = nameMatch[1].trim()
              person.lastName = nameMatch[2].trim()
              if (nameMatch[3]) person.suffix = nameMatch[3].trim()
            } else {
              person.firstName = line.value.split(' ')[0] ?? ''
              person.lastName = line.value.split(' ').slice(1).join(' ')
            }
            break
          }
          case 'SEX':
            person.gender =
              line.value === 'M'
                ? 'male'
                : line.value === 'F'
                  ? 'female'
                  : 'unknown'
            break
          case 'DEAT':
            if (line.value === 'Y') person.vitalStatus = 'deceased'
            break
          case 'OCCU':
            person.occupation = line.value
            break
          case 'NATI':
            person.nationality = line.value
            break
          case 'RELI':
            person.religion = line.value
            break
          case 'NOTE':
            noteLines = [line.value]
            break
        }
      } else if (line.level === 2) {
        if (inBirt) {
          if (line.tag === 'DATE') person.birthDate = parseGedcomDate(line.value)
          if (line.tag === 'PLAC') person.birthPlace = line.value
        }
        if (inDeat) {
          if (line.tag === 'DATE') person.deathDate = parseGedcomDate(line.value)
          if (line.tag === 'PLAC') person.deathPlace = line.value
          person.vitalStatus = 'deceased'
        }
        if (line.tag === 'GIVN') person.firstName = line.value
        if (line.tag === 'SURN') person.lastName = line.value
        if (line.tag === 'NICK') person.nickname = line.value
        if (line.tag === 'NPFX') person.prefix = line.value
        if (line.tag === 'NSFX') person.suffix = line.value
        if (line.tag === 'CONT' || line.tag === 'CONC') noteLines.push(line.value)
      }
    }

    if (noteLines.length > 0) person.notes = noteLines.join('\n')
    doc.persons[personId] = person
  }

  // Set root person as first individual
  const firstPersonId = gedIdToPersonId.values().next().value
  if (firstPersonId) doc.meta.rootPersonId = firstPersonId

  // Pass 3: Convert FAM records → Relationships
  for (const fam of fams) {
    const husbId = fam.husb ? gedIdToPersonId.get(fam.husb) : undefined
    const wifeId = fam.wife ? gedIdToPersonId.get(fam.wife) : undefined

    // Spouse relationship
    if (husbId && wifeId) {
      let marriageDate: PartialDate | undefined
      let marriagePlace: string | undefined
      let divorced = false
      let divorceDate: PartialDate | undefined
      let inMarr = false

      for (const line of fam.lines) {
        if (line.level === 1) {
          inMarr = line.tag === 'MARR'
          if (line.tag === 'DIV') divorced = true
        } else if (line.level === 2) {
          if (inMarr) {
            if (line.tag === 'DATE') marriageDate = parseGedcomDate(line.value)
            if (line.tag === 'PLAC') marriagePlace = line.value
          }
          if (line.tag === 'DATE' && divorced) divorceDate = parseGedcomDate(line.value)
        }
      }

      const relId = generateRelationshipId()
      doc.relationships[relId] = {
        id: relId,
        type: 'spouse',
        person1Id: husbId,
        person2Id: wifeId,
        marriageDate,
        marriagePlace,
        divorced,
        divorceDate
      }
    }

    // Parent-child relationships
    const parents = [husbId, wifeId].filter(Boolean) as string[]
    for (const childGedId of fam.children) {
      const childId = gedIdToPersonId.get(childGedId)
      if (!childId) continue

      // Use first parent as the primary link (or both if available)
      for (const parentId of parents.slice(0, 1)) {
        const relId = generateRelationshipId()
        doc.relationships[relId] = {
          id: relId,
          type: 'parentChild',
          person1Id: parentId,
          person2Id: childId,
          parentChildType: 'biological'
        }
      }

      // Second parent gets a separate relationship
      if (parents.length > 1) {
        const relId = generateRelationshipId()
        doc.relationships[relId] = {
          id: relId,
          type: 'parentChild',
          person1Id: parents[1],
          person2Id: childId,
          parentChildType: 'biological'
        }
      }
    }
  }

  return doc
}
