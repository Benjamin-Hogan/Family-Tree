/**
 * Imports "The Wright Family" transcription into Hogan.ftree
 * Source: The_Wright_Family_Transcription.docx
 * Scott County, Kentucky — early 1800s through 1984
 *
 * Connection to existing tree:
 *   Merilu Wright (p_4yH1I8Ml) m. Robert Edward Hogan (p_Jkyo3TkV)
 *   → Raymond Everett Hogan (p_T1wCen4L), Darleen Hogan Armstrong (p_ifZtep-c)
 *
 * Run: node scripts/import-wright-family.mjs
 */

import { readFile, writeFile } from 'fs/promises'
import { randomBytes } from 'crypto'

const FILE = 'resources/Hogan.ftree'
const doc = JSON.parse(await readFile(FILE, 'utf-8'))
const P = doc.persons
const R = doc.relationships

function pid() { return `p_${randomBytes(6).toString('hex')}` }
function rid() { return `r_${randomBytes(6).toString('hex')}` }

function spouse(p1, p2, extra = {}) {
  const id = rid(); R[id] = { id, type: 'spouse', person1Id: p1, person2Id: p2, ...extra }; return id
}
function child(parent, childId) {
  const id = rid(); R[id] = { id, type: 'parentChild', person1Id: parent, person2Id: childId, parentChildType: 'biological' }
}
function adopted(parent, childId) {
  const id = rid(); R[id] = { id, type: 'parentChild', person1Id: parent, person2Id: childId, parentChildType: 'adopted' }
}

// ─── Existing IDs ────────────────────────────────────────────────────────────
const EVERETT   = 'p_Etz320r3'   // Everett Daniel Wright
const NORMA     = 'p_gjrTkq5O'   // Norma Jean (Betts) Wright
const CHARLES   = 'p_dWyR4aP-'   // Charles Wright → fix to Betts
const MERILU    = 'p_4yH1I8Ml'   // Merilu (Wright) Hogan
const ROBERT_H  = 'p_Jkyo3TkV'   // Robert Edward Hogan
const RAYMOND   = 'p_T1wCen4L'   // Raymond Everett Hogan
const DARLEEN   = 'p_ifZtep-c'   // Darleen Noel Armstrong (née Hogan)

// ─── Fix existing records ─────────────────────────────────────────────────────

// Everett Daniel Wright: birth year corrected to doc value, death year per doc
P[EVERETT].birthDate = { year: 1924, month: 3, day: 21 }
P[EVERETT].deathDate = { year: 1986 }  // "d. Spring 1986"

// Norma Jean Betts: add maiden name, fix birth year, add death date
P[NORMA].firstName   = 'Norma'
P[NORMA].middleName  = 'Jean'
P[NORMA].lastName    = 'Wright'
P[NORMA].maidenName  = 'Betts'
P[NORMA].birthDate   = { year: 1922, month: 6, day: 22 }
P[NORMA].deathDate   = { year: 1981, month: 9, day: 24 }

// Charles Allen Betts: correct last name, add middle name and birth date
P[CHARLES].firstName  = 'Charles'
P[CHARLES].middleName = 'Allen'
P[CHARLES].lastName   = 'Betts'
delete P[CHARLES].maidenName
P[CHARLES].birthDate  = { year: 1941, month: 8, day: 23 }

// Merilu Wright Hogan: add maiden name
P[MERILU].maidenName = 'Wright'

// Raymond Everett Hogan: fix typo in middleName
P[RAYMOND].middleName = 'Everett'
P[RAYMOND].birthDate  = { year: 1972, month: 9, day: 16 }

// Darleen: birth date — doc says Dec 23, existing says Dec 12; update to doc
P[DARLEEN].birthDate = { year: 1975, month: 12, day: 23 }

// ─── GENERATION I — Milton Thomas Wright Sr. ─────────────────────────────────
const GEN1_MILTON = pid()
P[GEN1_MILTON] = {
  id: GEN1_MILTON, firstName: 'Milton', middleName: 'Thomas', lastName: 'Wright',
  gender: 'male', vitalStatus: 'deceased',
  birthPlace: 'Scott County, Kentucky',
  notes: 'Generation I. Lived on Indian Creek in Coppage and Porter area of Scott County, Kentucky.'
}
const GEN1_MARGARET = pid()
P[GEN1_MARGARET] = {
  id: GEN1_MARGARET, firstName: 'Margaret', middleName: 'Jane', lastName: 'Vance',
  gender: 'female', vitalStatus: 'deceased',
  birthPlace: 'Scott County, Kentucky'
}
spouse(GEN1_MILTON, GEN1_MARGARET)

// Gen I children — siblings of Milton Thomas II (main line)
const JIM_WRIGHT = pid()
P[JIM_WRIGHT] = { id: JIM_WRIGHT, firstName: 'James', middleName: 'Ivan', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased', notes: 'Known as "Jim". m/1 Sue Wright, m/2 Sarah Elizabeth Curtis.' }
child(GEN1_MILTON, JIM_WRIGHT); child(GEN1_MARGARET, JIM_WRIGHT)

const SUE_WRIGHT = pid()
P[SUE_WRIGHT] = { id: SUE_WRIGHT, firstName: 'Sue', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased', notes: 'First wife of James Ivan Wright.' }
spouse(JIM_WRIGHT, SUE_WRIGHT, { notes: 'First marriage' })

const SARAH_CURTIS = pid()
P[SARAH_CURTIS] = { id: SARAH_CURTIS, firstName: 'Sarah', middleName: 'Elizabeth', lastName: 'Curtis', gender: 'female', vitalStatus: 'deceased', notes: 'Second wife of James Ivan Wright.' }
spouse(JIM_WRIGHT, SARAH_CURTIS, { notes: 'Second marriage' })

const WILLIAM_WRIGHT = pid()
P[WILLIAM_WRIGHT] = { id: WILLIAM_WRIGHT, firstName: 'William', middleName: 'H', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased', notes: 'Known as "Bill".' }
child(GEN1_MILTON, WILLIAM_WRIGHT); child(GEN1_MARGARET, WILLIAM_WRIGHT)
const MARIARAH = pid()
P[MARIARAH] = { id: MARIARAH, firstName: 'Mariarah', lastName: 'Howard', gender: 'female', vitalStatus: 'deceased' }
spouse(WILLIAM_WRIGHT, MARIARAH)

const LORENZO = pid()
P[LORENZO] = { id: LORENZO, firstName: 'Lorenzo', middleName: 'Dow', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased' }
child(GEN1_MILTON, LORENZO); child(GEN1_MARGARET, LORENZO)
const POLLY_KEITH = pid()
P[POLLY_KEITH] = { id: POLLY_KEITH, firstName: 'Polly', lastName: 'Keith', gender: 'female', vitalStatus: 'deceased', notes: 'First wife of Lorenzo Dow Wright.' }
spouse(LORENZO, POLLY_KEITH, { notes: 'First marriage' })
const LULIE_TUCKER = pid()
P[LULIE_TUCKER] = { id: LULIE_TUCKER, firstName: 'Lulie', lastName: 'Tucker', gender: 'female', vitalStatus: 'deceased', notes: 'Second wife of Lorenzo Dow Wright.' }
spouse(LORENZO, LULIE_TUCKER, { notes: 'Second marriage' })

const JOHN_DANDY = pid()
P[JOHN_DANDY] = { id: JOHN_DANDY, firstName: 'John', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased', notes: 'Known as "Dandy".' }
child(GEN1_MILTON, JOHN_DANDY); child(GEN1_MARGARET, JOHN_DANDY)
const LUCINDA = pid()
P[LUCINDA] = { id: LUCINDA, firstName: 'Lucinda', lastName: 'Patterson', gender: 'female', vitalStatus: 'deceased' }
spouse(JOHN_DANDY, LUCINDA)

const ARBELLA = pid()
P[ARBELLA] = { id: ARBELLA, firstName: 'Arbella', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased', notes: 'Known as "Bell". m/1 ? Blair, m/2 Jim Devers.' }
child(GEN1_MILTON, ARBELLA); child(GEN1_MARGARET, ARBELLA)
const JIM_DEVERS = pid()
P[JIM_DEVERS] = { id: JIM_DEVERS, firstName: 'Jim', lastName: 'Devers', gender: 'male', vitalStatus: 'deceased' }
spouse(ARBELLA, JIM_DEVERS, { notes: 'Second marriage' })

const KATHERINE = pid()
P[KATHERINE] = { id: KATHERINE, firstName: 'Katherine', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased', notes: 'Known as "Kate".' }
child(GEN1_MILTON, KATHERINE); child(GEN1_MARGARET, KATHERINE)
const BILL_DEVERS = pid()
P[BILL_DEVERS] = { id: BILL_DEVERS, firstName: 'Bill', lastName: 'Devers', gender: 'male', vitalStatus: 'deceased' }
spouse(KATHERINE, BILL_DEVERS)

const MOLLIE = pid()
P[MOLLIE] = { id: MOLLIE, firstName: 'Mollie', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased' }
child(GEN1_MILTON, MOLLIE); child(GEN1_MARGARET, MOLLIE)
const BUD_COVINGTON = pid()
P[BUD_COVINGTON] = { id: BUD_COVINGTON, firstName: 'Bud', lastName: 'Covington', gender: 'male', vitalStatus: 'deceased' }
spouse(MOLLIE, BUD_COVINGTON)

// ─── GENERATION II — Milton Thomas Wright II (main line) ─────────────────────
const GEN2_MILTON = pid()
P[GEN2_MILTON] = {
  id: GEN2_MILTON, firstName: 'Milton', middleName: 'Thomas', lastName: 'Wright',
  gender: 'male', vitalStatus: 'deceased',
  birthDate: { year: 1853, month: 10, day: 23 },
  deathDate: { year: 1924, month: 1, day: 5 },
  birthPlace: 'Scott County, Kentucky',
  notes: 'Generation II. Son of Milton Thomas & Margaret Jane Vance.'
}
const PERMELIA = pid()
P[PERMELIA] = {
  id: PERMELIA, firstName: 'Permelia', middleName: 'Frances', lastName: 'Robey',
  gender: 'female', vitalStatus: 'deceased',
  birthDate: { year: 1855, month: 12, day: 14 },
  deathDate: { year: 1943, month: 12, day: 31 }
}
spouse(GEN2_MILTON, PERMELIA)
child(GEN1_MILTON, GEN2_MILTON); child(GEN1_MARGARET, GEN2_MILTON)

// Gen II children of Milton Thomas II & Permelia
const ANNIE = pid()
P[ANNIE] = { id: ANNIE, firstName: 'Annie', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased', notes: 'Twin (with Fannie).' }
child(GEN2_MILTON, ANNIE); child(PERMELIA, ANNIE)
const GEORGE_WASH = pid()
P[GEORGE_WASH] = { id: GEORGE_WASH, firstName: 'George', lastName: 'Wash', gender: 'male', vitalStatus: 'deceased' }
spouse(ANNIE, GEORGE_WASH)

const FANNIE = pid()
P[FANNIE] = { id: FANNIE, firstName: 'Fannie', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased', notes: 'Twin (with Annie).' }
child(GEN2_MILTON, FANNIE); child(PERMELIA, FANNIE)
const RICHARD_CURTIS = pid()
P[RICHARD_CURTIS] = { id: RICHARD_CURTIS, firstName: 'Richard', middleName: 'Harvey', lastName: 'Curtis', gender: 'male', vitalStatus: 'deceased' }
spouse(FANNIE, RICHARD_CURTIS)

const THOMAS_WRIGHT = pid()
P[THOMAS_WRIGHT] = { id: THOMAS_WRIGHT, firstName: 'Thomas', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased' }
child(GEN2_MILTON, THOMAS_WRIGHT); child(PERMELIA, THOMAS_WRIGHT)
const ORA_DICKEY = pid()
P[ORA_DICKEY] = { id: ORA_DICKEY, firstName: 'Ora', middleName: 'May', lastName: 'Dickey', gender: 'female', vitalStatus: 'deceased' }
spouse(THOMAS_WRIGHT, ORA_DICKEY)

const MARGARET_W = pid()
P[MARGARET_W] = { id: MARGARET_W, firstName: 'Margaret', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased' }
child(GEN2_MILTON, MARGARET_W); child(PERMELIA, MARGARET_W)
const TOM_COVINGTON = pid()
P[TOM_COVINGTON] = { id: TOM_COVINGTON, firstName: 'Tom', lastName: 'Covington', gender: 'male', vitalStatus: 'deceased' }
spouse(MARGARET_W, TOM_COVINGTON)

const LETHA = pid()
P[LETHA] = { id: LETHA, firstName: 'Letha', middleName: 'Frances', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased' }
child(GEN2_MILTON, LETHA); child(PERMELIA, LETHA)
const LEE_WRIGHT = pid()
P[LEE_WRIGHT] = { id: LEE_WRIGHT, firstName: 'Lee', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased', notes: 'First husband of Letha Frances Wright.' }
spouse(LETHA, LEE_WRIGHT, { notes: 'First marriage' })
const DOW_WRIGHT = pid()
P[DOW_WRIGHT] = { id: DOW_WRIGHT, firstName: 'Dow', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased', notes: 'Second husband of Letha Frances Wright.' }
spouse(LETHA, DOW_WRIGHT, { notes: 'Second marriage' })

const LILLIE = pid()
P[LILLIE] = { id: LILLIE, firstName: 'Lillie', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased' }
child(GEN2_MILTON, LILLIE); child(PERMELIA, LILLIE)
const ORLIE_MICHAEL = pid()
P[ORLIE_MICHAEL] = { id: ORLIE_MICHAEL, firstName: 'Orlie', lastName: 'Michael', gender: 'male', vitalStatus: 'deceased' }
spouse(LILLIE, ORLIE_MICHAEL)

const BESSIE = pid()
P[BESSIE] = { id: BESSIE, firstName: 'Bessie', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased' }
child(GEN2_MILTON, BESSIE); child(PERMELIA, BESSIE)
const STILMAN = pid()
P[STILMAN] = { id: STILMAN, firstName: 'Stilman', lastName: 'Anderson', gender: 'male', vitalStatus: 'deceased' }
spouse(BESSIE, STILMAN)

const RAYMOND_WRIGHT = pid()
P[RAYMOND_WRIGHT] = { id: RAYMOND_WRIGHT, firstName: 'Raymond', lastName: 'Wright', gender: 'male', vitalStatus: 'deceased', notes: 'Son of Milton Thomas Wright II and Permelia Frances Robey.' }
child(GEN2_MILTON, RAYMOND_WRIGHT); child(PERMELIA, RAYMOND_WRIGHT)
const EDITH_SMITH = pid()
P[EDITH_SMITH] = { id: EDITH_SMITH, firstName: 'Edith', middleName: 'Louise', lastName: 'Smith', gender: 'female', vitalStatus: 'deceased' }
spouse(RAYMOND_WRIGHT, EDITH_SMITH)

// ─── GENERATION III — James Allison Wright ───────────────────────────────────
const JAMES_ALLISON = pid()
P[JAMES_ALLISON] = {
  id: JAMES_ALLISON, firstName: 'James', middleName: 'Allison', lastName: 'Wright',
  gender: 'male', vitalStatus: 'deceased',
  birthDate: { year: 1882, month: 9, day: 28 },
  deathDate: { year: 1968, month: 6, day: 6 }
}
const ANNA_WASSON = pid()
P[ANNA_WASSON] = {
  id: ANNA_WASSON, firstName: 'Anna', middleName: 'Lee', lastName: 'Wasson',
  gender: 'female', vitalStatus: 'deceased',
  birthDate: { year: 1888, month: 9, day: 13 },
  deathDate: { year: 1979, month: 8, day: 27 }
}
spouse(JAMES_ALLISON, ANNA_WASSON)
child(GEN2_MILTON, JAMES_ALLISON); child(PERMELIA, JAMES_ALLISON)

// ─── GENERATION IV — Children of James Allison & Anna Lee ────────────────────
const EULALA = pid()
P[EULALA] = {
  id: EULALA, firstName: 'Eulala', lastName: 'Wright', gender: 'female', vitalStatus: 'deceased',
  birthDate: { year: 1910, month: 11, day: 23 },
  deathDate: { year: 1910, month: 12, day: 10 },
  notes: 'Died in infancy.'
}
child(JAMES_ALLISON, EULALA); child(ANNA_WASSON, EULALA)

const RUTH_ANNE = pid()
P[RUTH_ANNE] = {
  id: RUTH_ANNE, firstName: 'Ruth', middleName: 'Anne', lastName: 'Wright',
  gender: 'female', vitalStatus: 'deceased',
  birthDate: { year: 1917, month: 3, day: 26 },
  deathDate: { year: 1993, month: 2, day: 1 }
}
child(JAMES_ALLISON, RUTH_ANNE); child(ANNA_WASSON, RUTH_ANNE)

// Everett already in tree — link to James Allison & Anna as parents
child(JAMES_ALLISON, EVERETT); child(ANNA_WASSON, EVERETT)

const DELBERT = pid()
P[DELBERT] = {
  id: DELBERT, firstName: 'Delbert', middleName: 'Paul', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1926, month: 3, day: 2 }
}
child(JAMES_ALLISON, DELBERT); child(ANNA_WASSON, DELBERT)

// ─── Ruth Anne's family ───────────────────────────────────────────────────────
const JOHN_COY = pid()
P[JOHN_COY] = {
  id: JOHN_COY, firstName: 'John', lastName: 'Coy',
  gender: 'male', vitalStatus: 'unknown',
  birthDate: { year: 1920, month: 9, day: 8 }
}
spouse(RUTH_ANNE, JOHN_COY)

const JENNIFER_COY = pid()
P[JENNIFER_COY] = {
  id: JENNIFER_COY, firstName: 'Jennifer', middleName: 'Anne', lastName: 'Coy',
  gender: 'female', vitalStatus: 'deceased',
  birthDate: { year: 1952, month: 3 }, deathDate: { year: 1952, month: 3 },
  notes: 'Born and died March 1952 — died in infancy.'
}
child(RUTH_ANNE, JENNIFER_COY); child(JOHN_COY, JENNIFER_COY)

const LYNN_COY = pid()
P[LYNN_COY] = {
  id: LYNN_COY, firstName: 'Lynn', lastName: 'Coy',
  gender: 'unknown', vitalStatus: 'deceased',
  birthDate: { year: 1953, month: 6 }, deathDate: { year: 1953, month: 6 },
  notes: 'Born and died June 1953 — died in infancy.'
}
child(RUTH_ANNE, LYNN_COY); child(JOHN_COY, LYNN_COY)

const PATRICIA = pid()
P[PATRICIA] = {
  id: PATRICIA, firstName: 'Patricia', middleName: 'Anne', lastName: 'Maynard',
  maidenName: 'Coy', gender: 'female', vitalStatus: 'unknown',
  birthDate: { year: 1952, month: 2, day: 27 },
  notes: 'Adopted by Ruth Anne Wright and John Coy.'
}
adopted(RUTH_ANNE, PATRICIA); adopted(JOHN_COY, PATRICIA)

const EDDIE_MCCOY = pid()
P[EDDIE_MCCOY] = {
  id: EDDIE_MCCOY, firstName: 'Eddie', lastName: 'McCoy',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1951, month: 2, day: 27 }
}
spouse(PATRICIA, EDDIE_MCCOY, { notes: 'First marriage' })

const GARY_MAYNARD = pid()
P[GARY_MAYNARD] = {
  id: GARY_MAYNARD, firstName: 'Gary', lastName: 'Maynard',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1946, month: 1, day: 7 }
}
spouse(PATRICIA, GARY_MAYNARD, { notes: 'Second marriage' })

const MICHAEL_MAYNARD = pid()
P[MICHAEL_MAYNARD] = {
  id: MICHAEL_MAYNARD, firstName: 'Michael', middleName: 'Lee', lastName: 'Maynard',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1978, month: 12, day: 4 }
}
child(PATRICIA, MICHAEL_MAYNARD); child(GARY_MAYNARD, MICHAEL_MAYNARD)

// ─── Everett's 2nd wife & children ───────────────────────────────────────────
const ROBERTA = pid()
P[ROBERTA] = {
  id: ROBERTA, firstName: 'Roberta', lastName: 'Wright', maidenName: 'Little',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1927, month: 6, day: 5 }
}
spouse(EVERETT, ROBERTA, { notes: 'Second marriage' })

// Charles Allen Betts & family (Charles already in tree, just add wife & kids)
const SHIRLIE = pid()
P[SHIRLIE] = {
  id: SHIRLIE, firstName: 'Shirlie', middleName: 'Jean', lastName: 'Betts',
  maidenName: 'St. John', gender: 'female', vitalStatus: 'unknown',
  birthDate: { year: 1943, month: 7, day: 17 }
}
spouse(CHARLES, SHIRLIE)

const JAN_BETTS = pid()
P[JAN_BETTS] = {
  id: JAN_BETTS, firstName: 'Jan', middleName: 'Catherine', lastName: 'Betts',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1963, month: 6, day: 28 }
}
child(CHARLES, JAN_BETTS); child(SHIRLIE, JAN_BETTS)

const JILL_BETTS = pid()
P[JILL_BETTS] = {
  id: JILL_BETTS, firstName: 'Jill', middleName: 'Ann', lastName: 'Betts',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1967, month: 2, day: 23 }
}
child(CHARLES, JILL_BETTS); child(SHIRLIE, JILL_BETTS)

const CHRIS_BETTS = pid()
P[CHRIS_BETTS] = {
  id: CHRIS_BETTS, firstName: 'Chris', middleName: 'Allen', lastName: 'Betts',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1966, month: 3, day: 9 }
}
child(CHARLES, CHRIS_BETTS); child(SHIRLIE, CHRIS_BETTS)

// Merilu already parent-linked; add maiden name (done above)
// Raymond & Darleen already in tree

// James Andrew Wright (Everett's 3rd child) & family
const JAMES_ANDREW = pid()
P[JAMES_ANDREW] = {
  id: JAMES_ANDREW, firstName: 'James', middleName: 'Andrew', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1956, month: 8, day: 6 }
}
child(EVERETT, JAMES_ANDREW); child(NORMA, JAMES_ANDREW)

const LYNN_CROMES = pid()
P[LYNN_CROMES] = {
  id: LYNN_CROMES, firstName: 'Lynn', middleName: 'Etta', lastName: 'Wright',
  maidenName: 'Cromes', gender: 'female', vitalStatus: 'unknown',
  birthDate: { year: 1956, month: 4, day: 16 }
}
spouse(JAMES_ANDREW, LYNN_CROMES)

const ERIC_WRIGHT = pid()
P[ERIC_WRIGHT] = {
  id: ERIC_WRIGHT, firstName: 'Eric', middleName: 'Stephan', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1976, month: 9, day: 4 }
}
child(JAMES_ANDREW, ERIC_WRIGHT); child(LYNN_CROMES, ERIC_WRIGHT)

const ANNIE_WRIGHT = pid()
P[ANNIE_WRIGHT] = {
  id: ANNIE_WRIGHT, firstName: 'Annie', middleName: 'Lee', lastName: 'Wright',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1979, month: 7, day: 3 }
}
child(JAMES_ANDREW, ANNIE_WRIGHT); child(LYNN_CROMES, ANNIE_WRIGHT)

// ─── Delbert Paul Wright's family ────────────────────────────────────────────
const LORRAINE = pid()
P[LORRAINE] = {
  id: LORRAINE, firstName: 'Lorraine', lastName: 'Payne',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1930, month: 9, day: 6 }
}
spouse(DELBERT, LORRAINE, { notes: 'First marriage' })

const HELEN_BROWN = pid()
P[HELEN_BROWN] = {
  id: HELEN_BROWN, firstName: 'Helen', middleName: 'Maxine', lastName: 'Brown',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1927, month: 9, day: 16 }
}
spouse(DELBERT, HELEN_BROWN, { notes: 'Second marriage' })

const TIMOTHY_PAUL = pid()
P[TIMOTHY_PAUL] = {
  id: TIMOTHY_PAUL, firstName: 'Timothy', middleName: 'Paul', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1949, month: 4, day: 26 }
}
child(DELBERT, TIMOTHY_PAUL); child(LORRAINE, TIMOTHY_PAUL)

const SANDRA_JARVIS = pid()
P[SANDRA_JARVIS] = {
  id: SANDRA_JARVIS, firstName: 'Sandra', lastName: 'Jarvis',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1952, month: 11, day: 13 }
}
spouse(TIMOTHY_PAUL, SANDRA_JARVIS, { notes: 'First marriage' })

const IRIS_OMALLEY = pid()
P[IRIS_OMALLEY] = {
  id: IRIS_OMALLEY, firstName: 'Iris', lastName: "O'Malley",
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1954, month: 9, day: 24 }
}
spouse(TIMOTHY_PAUL, IRIS_OMALLEY, { notes: 'Second marriage' })

const TIMOTHY_LEE = pid()
P[TIMOTHY_LEE] = {
  id: TIMOTHY_LEE, firstName: 'Timothy', middleName: 'Lee', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1971, month: 10, day: 7 },
  notes: 'Child of Timothy Paul Wright and Sandra Jarvis.'
}
child(TIMOTHY_PAUL, TIMOTHY_LEE); child(SANDRA_JARVIS, TIMOTHY_LEE)

const JAMIE_ALLEN = pid()
P[JAMIE_ALLEN] = {
  id: JAMIE_ALLEN, firstName: 'Jamie', middleName: 'Allen', lastName: 'Wright',
  gender: 'unknown', vitalStatus: 'unknown', birthDate: { year: 1976, month: 3, day: 12 },
  notes: 'Child of Timothy Paul Wright and Iris O\'Malley.'
}
child(TIMOTHY_PAUL, JAMIE_ALLEN); child(IRIS_OMALLEY, JAMIE_ALLEN)

const SUSAN_LEE = pid()
P[SUSAN_LEE] = {
  id: SUSAN_LEE, firstName: 'Susan', middleName: 'Lee', lastName: 'Wright',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1950, month: 8, day: 28 }
}
child(DELBERT, SUSAN_LEE); child(LORRAINE, SUSAN_LEE)

const RONALD_HOWARD = pid()
P[RONALD_HOWARD] = {
  id: RONALD_HOWARD, firstName: 'Ronald', lastName: 'Howard',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1951, month: 3, day: 14 }
}
spouse(SUSAN_LEE, RONALD_HOWARD, { notes: 'First marriage' })

const JOHN_WATKINS = pid()
P[JOHN_WATKINS] = {
  id: JOHN_WATKINS, firstName: 'John', lastName: 'Watkins',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1951, month: 7, day: 6 }
}
spouse(SUSAN_LEE, JOHN_WATKINS, { notes: 'Second marriage' })

const TAMARA = pid()
P[TAMARA] = {
  id: TAMARA, firstName: 'Tamara', middleName: 'Michele', lastName: 'Howard',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1970, month: 9, day: 27 },
  notes: 'Child of Susan Lee Wright and Ronald Howard.'
}
child(SUSAN_LEE, TAMARA); child(RONALD_HOWARD, TAMARA)

const AMY_LYN = pid()
P[AMY_LYN] = {
  id: AMY_LYN, firstName: 'Amy', middleName: 'Lyn', lastName: 'Watkins',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1970, month: 10, day: 24 },
  notes: 'Child of Susan Lee Wright and John Watkins.'
}
child(SUSAN_LEE, AMY_LYN); child(JOHN_WATKINS, AMY_LYN)

const STEVEN_WRIGHT = pid()
P[STEVEN_WRIGHT] = {
  id: STEVEN_WRIGHT, firstName: 'Steven', middleName: 'Daniel', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1953, month: 8, day: 4 }
}
child(DELBERT, STEVEN_WRIGHT); child(LORRAINE, STEVEN_WRIGHT)

const LENA_ATKINS = pid()
P[LENA_ATKINS] = {
  id: LENA_ATKINS, firstName: 'Lena', lastName: 'Atkins',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1955, month: 6, day: 24 }
}
spouse(STEVEN_WRIGHT, LENA_ATKINS)

const NISA_MARIE = pid()
P[NISA_MARIE] = {
  id: NISA_MARIE, firstName: 'Nisa', middleName: 'Marie', lastName: 'Wright',
  gender: 'female', vitalStatus: 'unknown', birthDate: { year: 1971, month: 9, day: 8 },
  notes: 'Child of Lena Atkins, adopted by Steven Daniel Wright.'
}
adopted(STEVEN_WRIGHT, NISA_MARIE)
child(LENA_ATKINS, NISA_MARIE)

const STEVEN_JR = pid()
P[STEVEN_JR] = {
  id: STEVEN_JR, firstName: 'Steven', middleName: 'Daniel', lastName: 'Wright',
  gender: 'male', vitalStatus: 'unknown', birthDate: { year: 1975, month: 2, day: 17 },
  notes: 'Steven Daniel Wright Jr.'
}
child(STEVEN_WRIGHT, STEVEN_JR); child(LENA_ATKINS, STEVEN_JR)

// ─── Save ─────────────────────────────────────────────────────────────────────
doc.meta.updatedAt = new Date().toISOString()
await writeFile(FILE, JSON.stringify(doc, null, 2), 'utf-8')

const pCount = Object.keys(P).length
const rCount = Object.keys(R).length
console.log(`✅ Saved: ${FILE}`)
console.log(`   Persons: ${pCount}  |  Relationships: ${rCount}`)
