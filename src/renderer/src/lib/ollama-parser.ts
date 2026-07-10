const OLLAMA_BASE_URL = 'http://localhost:11434'

// ─── Types ────────────────────────────────────────────────────────────────────

export interface OllamaModel {
  name: string
  size: number
  modified_at: string
}

export interface ParsedPerson {
  firstName: string
  middleName?: string
  lastName: string
  maidenName?: string
  birthDay?: number
  birthMonth?: number
  birthYear?: number
  deathDay?: number
  deathMonth?: number
  deathYear?: number
  gender: 'male' | 'female' | 'unknown'
  notes?: string
  // Assigned during preview import
  tempId?: string
}

export interface ParsedRelationship {
  type: 'parentChild' | 'spouse'
  person1Name: string // matches against parsed persons
  person2Name: string
  marriageYear?: number
}

export interface ParsedLineage {
  persons: ParsedPerson[]
  relationships: ParsedRelationship[]
  warnings?: string[]
}

// ─── API calls ────────────────────────────────────────────────────────────────

export async function getOllamaModels(): Promise<OllamaModel[]> {
  const res = await fetch(`${OLLAMA_BASE_URL}/api/tags`, { signal: AbortSignal.timeout(5000) })
  if (!res.ok) throw new Error(`Ollama returned ${res.status}`)
  const data = await res.json()
  return (data.models ?? []) as OllamaModel[]
}

export async function isOllamaRunning(): Promise<boolean> {
  try {
    await getOllamaModels()
    return true
  } catch {
    return false
  }
}

const SYSTEM_PROMPT = `You are a family tree data extractor. Parse the provided lineage text and return ONLY a valid JSON object matching the schema below. No explanation, no markdown, no extra text — just the JSON.

Schema:
{
  "persons": [
    {
      "firstName": "string",
      "middleName": "string or omit if none",
      "lastName": "string",
      "maidenName": "string or omit — birth surname if shown in parentheses after name",
      "birthDay": number or omit,
      "birthMonth": number or omit,
      "birthYear": number or omit,
      "deathDay": number or omit,
      "deathMonth": number or omit,
      "deathYear": number or omit,
      "gender": "male" or "female" or "unknown",
      "notes": "string or omit"
    }
  ],
  "relationships": [
    {
      "type": "parentChild" or "spouse",
      "person1Name": "full name string matching a person in the persons array (spouse = either partner; parentChild = parent)",
      "person2Name": "full name string matching a person in the persons array (spouse = other partner; parentChild = child)",
      "marriageYear": number or omit
    }
  ]
}

Parsing rules:
- Extract EVERY named individual, even those with incomplete information.
- Names in parentheses after a surname are maiden/birth names. E.g. "Hogan (Fairman, Bailey)" → maidenName = "Fairman". Multiple names = use the first one as maidenName.
- Dates are in (MM/DD/YYYY) format. IMPORTANT: MM = month number (1–12), DD = day number (1–31), YYYY = year. Example: (08/19/2003) → birthMonth=8, birthDay=19, birthYear=2003. Never put the day value in birthMonth or the month value in birthDay.
- Two people on the same line separated by " - " are spouses.
- Children appear indented/listed under their parents, after a "Children:" label.
- Infer gender from first names where clear (Ray, Susan, Renee → female; Raymond, Mitchell, Benjamin → male).
- If a person appears only as a name with no date, still include them.
- person1Name and person2Name must exactly match the firstName + middleName + lastName of a person in the persons array.
- For parentChild relationships: person1Name = parent, person2Name = child.`

export async function parseLineageText(
  text: string,
  model: string,
  onProgress?: (message: string) => void
): Promise<ParsedLineage> {
  onProgress?.('Sending to Ollama…')

  const res = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt: `${SYSTEM_PROMPT}\n\nLineage text to parse:\n\n${text}`,
      stream: false,
      format: 'json',
      options: {
        temperature: 0.1,
        num_predict: -1,   // Unlimited — never truncate the response
        num_ctx: 16384     // Large context window for big family trees
      }
    }),
    signal: AbortSignal.timeout(300_000) // 5 min timeout for large trees
  })

  if (!res.ok) {
    const err = await res.text().catch(() => res.statusText)
    throw new Error(`Ollama error (${res.status}): ${err}`)
  }

  onProgress?.('Parsing response…')
  const data = await res.json()
  const responseText: string = data.response ?? ''

  // Strip markdown code fences that sometimes slip through
  let cleaned = responseText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()

  // Attempt to repair truncated JSON (incomplete due to unexpected stream end)
  cleaned = repairTruncatedJson(cleaned)

  let raw: unknown
  try {
    raw = JSON.parse(cleaned)
  } catch (parseErr) {
    throw new Error(
      `Could not parse Ollama response as JSON.\n\n` +
      `This usually means the response was cut off. Try:\n` +
      `  • A model with a larger context window (e.g. llama3.1:8b, gemma3:12b)\n` +
      `  • Pasting a smaller section of text at a time\n\n` +
      `Raw response preview:\n${responseText.slice(0, 800)}`
    )
  }

  // Normalise — the model might return the array directly, a single person,
  // or the expected {persons, relationships} wrapper
  const parsed = normaliseResponse(raw)

  // Clean up and validate each person
  parsed.persons = parsed.persons.map((p) => ({
    ...p,
    gender: (['male', 'female', 'unknown'].includes(p.gender) ? p.gender : 'unknown') as
      | 'male'
      | 'female'
      | 'unknown'
  }))
  parsed.relationships = parsed.relationships ?? []

  if (parsed.persons.length === 0) {
    throw new Error(
      'No people were found in the text. Make sure the text includes names and try again.'
    )
  }

  return parsed
}

/**
 * Try to recover from JSON that was cut off mid-stream.
 * Closes any unclosed arrays/objects so JSON.parse has a chance.
 */
function repairTruncatedJson(raw: string): string {
  if (!raw) return '{}'

  // Remove trailing comma before closing (common truncation artifact)
  let s = raw.replace(/,\s*$/, '')

  // Count unclosed brackets/braces
  const stack: string[] = []
  let inString = false
  let escape = false

  for (const ch of s) {
    if (escape) { escape = false; continue }
    if (ch === '\\' && inString) { escape = true; continue }
    if (ch === '"') { inString = !inString; continue }
    if (inString) continue
    if (ch === '{' || ch === '[') stack.push(ch === '{' ? '}' : ']')
    else if ((ch === '}' || ch === ']') && stack.length) stack.pop()
  }

  // Close any string that was open when truncation happened
  if (inString) s += '"'

  // Remove trailing partial key-value (e.g. ,"notes": → remove it)
  s = s.replace(/,\s*"\w+":\s*$/, '')

  // Append any missing closing brackets in reverse order
  return s + stack.reverse().join('')
}

/**
 * Normalise the raw value into a ParsedLineage regardless of what shape
 * the model decided to return.
 */
function normaliseResponse(raw: unknown): ParsedLineage {
  // Already the right shape
  if (
    raw !== null &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    'persons' in raw
  ) {
    return raw as ParsedLineage
  }

  // Model returned an array of persons directly
  if (Array.isArray(raw)) {
    return { persons: raw as ParsedPerson[], relationships: [] }
  }

  // Model returned a single person object
  if (raw !== null && typeof raw === 'object' && 'firstName' in raw) {
    return { persons: [raw as ParsedPerson], relationships: [] }
  }

  // Model returned something with a different top-level key (e.g. "people")
  if (raw !== null && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>
    const persons =
      (obj.people as ParsedPerson[] | undefined) ??
      (obj.individuals as ParsedPerson[] | undefined) ??
      (obj.family as ParsedPerson[] | undefined) ??
      []
    const relationships =
      (obj.relationships as ParsedRelationship[] | undefined) ??
      (obj.relations as ParsedRelationship[] | undefined) ??
      []
    return { persons, relationships }
  }

  return { persons: [], relationships: [] }
}

/** Build a human-readable name from a ParsedPerson */
export function parsedPersonFullName(p: ParsedPerson): string {
  return [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ')
}
