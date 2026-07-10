import { nanoid } from 'nanoid'

export function generatePersonId(): string {
  return `p_${nanoid(8)}`
}

export function generateRelationshipId(): string {
  return `r_${nanoid(8)}`
}

export function generateEventId(): string {
  return `e_${nanoid(8)}`
}
