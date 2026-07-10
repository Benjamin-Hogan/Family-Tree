export type PersonId = string // "p_abc123"

export type Gender = 'male' | 'female' | 'nonbinary' | 'unknown'

export type VitalStatus = 'living' | 'deceased' | 'unknown'

export type DateQualifier = 'abt' | 'bef' | 'aft' | 'cal' | 'est'

export interface PartialDate {
  year?: number
  month?: number // 1-12
  day?: number
  qualifier?: DateQualifier
  raw?: string // Original display string when unstructured
}

export type LifeEventType =
  | 'birth'
  | 'death'
  | 'marriage'
  | 'divorce'
  | 'baptism'
  | 'burial'
  | 'immigration'
  | 'emigration'
  | 'graduation'
  | 'military'
  | 'custom'

export interface LifeEvent {
  id: string
  type: LifeEventType
  date?: PartialDate
  place?: string
  notes?: string
  customLabel?: string // Only for type === 'custom'
}

export interface Attachment {
  id: string
  filename: string // stored filename on disk, under userData/attachments/<personId>/
  originalName: string // name to show the user
  mimeType: string
  size: number // bytes
  addedAt: string // ISO date
}

export interface Person {
  id: PersonId
  // Name
  firstName: string
  middleName?: string // Middle name or names
  lastName: string
  maidenName?: string // Birth surname before marriage name change
  prefix?: string // Dr., Rev., etc.
  suffix?: string // Jr., III, etc.
  nickname?: string
  // Vitals
  gender: Gender
  vitalStatus: VitalStatus
  birthDate?: PartialDate
  birthPlace?: string
  deathDate?: PartialDate
  deathPlace?: string
  // Additional biographical info
  occupation?: string
  nationality?: string
  religion?: string
  education?: string
  notes?: string
  // Photos and documents attached to this person
  attachments?: Attachment[]
  profilePhotoId?: string // Attachment.id shown as the tree/detail photo — falls back to the first image attachment
  // Life events (beyond basic birth/death)
  lifeEvents?: LifeEvent[]
  // Computed at load time via BFS from root person — NOT persisted
  generation?: number
}
