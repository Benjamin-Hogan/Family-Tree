#!/usr/bin/env node
/**
 * Family Tree MCP Server
 *
 * Exposes .ftree files as MCP tools so Claude can read documents and
 * directly add/update people and relationships without manual copy-paste.
 *
 * Usage: node server.mjs [/path/to/file.ftree]
 *
 * Register in .claude/settings.local.json:
 *   "mcpServers": {
 *     "family-tree": {
 *       "command": "node",
 *       "args": ["scripts/mcp-server/server.mjs", "resources/Hogan.ftree"]
 *     }
 *   }
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { readFile, writeFile } from "fs/promises";
import { resolve } from "path";
import { randomBytes } from "crypto";

// ── In-memory state ──────────────────────────────────────────────────────────

let doc = null; // FamilyTreeDocument
let filePath = null; // absolute path of the loaded file

// ── ID helpers ───────────────────────────────────────────────────────────────

function genId(prefix) {
  return `${prefix}_${randomBytes(6).toString("hex")}`;
}

// ── File helpers ─────────────────────────────────────────────────────────────

async function loadFile(path) {
  const abs = resolve(path);
  const raw = await readFile(abs, "utf-8");
  doc = JSON.parse(raw);
  filePath = abs;
  return abs;
}

async function saveFile(path) {
  const target = path ? resolve(path) : filePath;
  if (!target) throw new Error("No file path — call load_tree first");
  doc.meta.updatedAt = new Date().toISOString();
  await writeFile(target, JSON.stringify(doc, null, 2), "utf-8");
  filePath = target;
  return target;
}

function requireDoc() {
  if (!doc) throw new Error("No tree loaded. Call load_tree first.");
}

// ── Name helpers ─────────────────────────────────────────────────────────────

function fullName(p) {
  return [p.prefix, p.firstName, p.middleName, p.lastName, p.suffix]
    .filter(Boolean)
    .join(" ");
}

function personSummary(p) {
  const born = p.birthDate?.year ?? "?";
  const died = p.deathDate?.year;
  const dates = died ? `${born}–${died}` : p.vitalStatus === "living" ? `b.${born}` : `${born}`;
  return {
    id: p.id,
    name: fullName(p),
    gender: p.gender,
    dates,
    occupation: p.occupation ?? null,
  };
}

// ── Tool definitions ─────────────────────────────────────────────────────────

const TOOLS = [
  {
    name: "load_tree",
    description:
      "Load a .ftree file into memory. Must be called first (or a path passed at startup). Returns a summary of the tree.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description: "Absolute or relative path to the .ftree file",
        },
      },
      required: ["file_path"],
    },
  },
  {
    name: "save_tree",
    description: "Save the current in-memory tree back to disk.",
    inputSchema: {
      type: "object",
      properties: {
        file_path: {
          type: "string",
          description:
            "Optional override path. Defaults to the file that was loaded.",
        },
      },
    },
  },
  {
    name: "get_tree_summary",
    description:
      "Return high-level statistics: person count, relationship count, list of surnames, generation range.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "list_persons",
    description:
      "List all people in the tree. Returns id, name, gender, birth/death years, occupation.",
    inputSchema: {
      type: "object",
      properties: {
        surname: {
          type: "string",
          description: "Filter to only people with this last name (case-insensitive)",
        },
      },
    },
  },
  {
    name: "find_person",
    description:
      "Search for a person by name (first, last, or full name). Returns all partial matches.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Name to search for" },
      },
      required: ["query"],
    },
  },
  {
    name: "get_person",
    description: "Get full details for a person by their ID.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Person ID (e.g. p_abc123)" },
      },
      required: ["id"],
    },
  },
  {
    name: "add_person",
    description:
      "Add a new person to the tree. Returns the new person's ID. Use find_person first to avoid duplicates.",
    inputSchema: {
      type: "object",
      properties: {
        firstName: { type: "string" },
        lastName: { type: "string" },
        middleName: { type: "string" },
        maidenName: { type: "string", description: "Birth surname (before marriage)" },
        prefix: { type: "string", description: "Dr., Rev., etc." },
        suffix: { type: "string", description: "Jr., Sr., III, etc." },
        nickname: { type: "string" },
        gender: {
          type: "string",
          enum: ["male", "female", "nonbinary", "unknown"],
        },
        vitalStatus: {
          type: "string",
          enum: ["living", "deceased", "unknown"],
        },
        birthYear: { type: "number" },
        birthMonth: { type: "number", description: "1-12" },
        birthDay: { type: "number" },
        birthPlace: { type: "string" },
        deathYear: { type: "number" },
        deathMonth: { type: "number" },
        deathDay: { type: "number" },
        deathPlace: { type: "string" },
        occupation: { type: "string" },
        nationality: { type: "string" },
        religion: { type: "string" },
        education: { type: "string" },
        notes: { type: "string" },
      },
      required: ["firstName", "lastName"],
    },
  },
  {
    name: "update_person",
    description:
      "Update fields on an existing person. Only the fields you provide are changed.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Person ID to update" },
        firstName: { type: "string" },
        lastName: { type: "string" },
        middleName: { type: "string" },
        maidenName: { type: "string" },
        prefix: { type: "string" },
        suffix: { type: "string" },
        nickname: { type: "string" },
        gender: { type: "string", enum: ["male", "female", "nonbinary", "unknown"] },
        vitalStatus: { type: "string", enum: ["living", "deceased", "unknown"] },
        birthYear: { type: "number" },
        birthMonth: { type: "number" },
        birthDay: { type: "number" },
        birthPlace: { type: "string" },
        deathYear: { type: "number" },
        deathMonth: { type: "number" },
        deathDay: { type: "number" },
        deathPlace: { type: "string" },
        occupation: { type: "string" },
        nationality: { type: "string" },
        religion: { type: "string" },
        education: { type: "string" },
        notes: { type: "string" },
      },
      required: ["id"],
    },
  },
  {
    name: "add_relationship",
    description:
      "Create a relationship between two people. For parentChild: person1 is the PARENT, person2 is the CHILD. For spouse: order does not matter.",
    inputSchema: {
      type: "object",
      properties: {
        type: {
          type: "string",
          enum: ["parentChild", "spouse"],
          description: "Relationship type",
        },
        person1Id: {
          type: "string",
          description: "Parent ID (parentChild) or first spouse ID",
        },
        person2Id: {
          type: "string",
          description: "Child ID (parentChild) or second spouse ID",
        },
        parentChildType: {
          type: "string",
          enum: ["biological", "adoptive", "step", "foster", "legal"],
          description: "Only for parentChild relationships",
        },
        marriageYear: { type: "number" },
        marriageMonth: { type: "number" },
        marriageDay: { type: "number" },
        marriagePlace: { type: "string" },
        divorced: { type: "boolean" },
        divorceYear: { type: "number" },
        notes: { type: "string" },
      },
      required: ["type", "person1Id", "person2Id"],
    },
  },
  {
    name: "get_relationships",
    description:
      "List relationships for a specific person (parents, children, spouses) or all relationships in the tree.",
    inputSchema: {
      type: "object",
      properties: {
        person_id: {
          type: "string",
          description: "Person ID to filter by. Omit to get all relationships.",
        },
      },
    },
  },
  {
    name: "delete_person",
    description:
      "Remove a person and all their relationships from the tree. Use with care.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Person ID to delete" },
      },
      required: ["id"],
    },
  },
];

// ── Tool handlers ─────────────────────────────────────────────────────────────

function buildDate(year, month, day) {
  if (!year) return undefined;
  const d = { year };
  if (month) d.month = month;
  if (day) d.day = day;
  return d;
}

async function handleTool(name, args) {
  switch (name) {
    // ── load_tree ────────────────────────────────────────────────────────────
    case "load_tree": {
      await loadFile(args.file_path);
      const persons = Object.values(doc.persons);
      const rels = Object.values(doc.relationships);
      return {
        loaded: filePath,
        title: doc.meta.title,
        persons: persons.length,
        relationships: rels.length,
        rootPersonId: doc.meta.rootPersonId ?? null,
      };
    }

    // ── save_tree ────────────────────────────────────────────────────────────
    case "save_tree": {
      requireDoc();
      const saved = await saveFile(args.file_path);
      return { saved };
    }

    // ── get_tree_summary ─────────────────────────────────────────────────────
    case "get_tree_summary": {
      requireDoc();
      const persons = Object.values(doc.persons);
      const rels = Object.values(doc.relationships);
      const surnames = [...new Set(persons.map((p) => p.lastName).filter(Boolean))].sort();
      const gens = persons.map((p) => p.generation).filter((g) => g != null);
      return {
        title: doc.meta.title,
        file: filePath,
        persons: persons.length,
        relationships: rels.length,
        parentChildRelationships: rels.filter((r) => r.type === "parentChild").length,
        spouseRelationships: rels.filter((r) => r.type === "spouse").length,
        surnames,
        generationRange: gens.length ? { min: Math.min(...gens), max: Math.max(...gens) } : null,
        livingCount: persons.filter((p) => p.vitalStatus === "living").length,
        deceasedCount: persons.filter((p) => p.vitalStatus === "deceased").length,
      };
    }

    // ── list_persons ─────────────────────────────────────────────────────────
    case "list_persons": {
      requireDoc();
      let persons = Object.values(doc.persons);
      if (args.surname) {
        const q = args.surname.toLowerCase();
        persons = persons.filter(
          (p) =>
            p.lastName?.toLowerCase() === q ||
            p.maidenName?.toLowerCase() === q
        );
      }
      return persons.map(personSummary);
    }

    // ── find_person ──────────────────────────────────────────────────────────
    case "find_person": {
      requireDoc();
      const q = args.query.toLowerCase();
      const matches = Object.values(doc.persons).filter((p) => {
        const name = fullName(p).toLowerCase();
        return (
          name.includes(q) ||
          p.firstName?.toLowerCase().includes(q) ||
          p.lastName?.toLowerCase().includes(q) ||
          p.nickname?.toLowerCase().includes(q)
        );
      });
      return matches.map(personSummary);
    }

    // ── get_person ───────────────────────────────────────────────────────────
    case "get_person": {
      requireDoc();
      const p = doc.persons[args.id];
      if (!p) throw new Error(`Person ${args.id} not found`);
      // Also attach relationship summary
      const rels = Object.values(doc.relationships);
      const parents = rels
        .filter((r) => r.type === "parentChild" && r.person2Id === p.id)
        .map((r) => ({ id: r.person1Id, name: fullName(doc.persons[r.person1Id] ?? {}), relId: r.id }));
      const children = rels
        .filter((r) => r.type === "parentChild" && r.person1Id === p.id)
        .map((r) => ({ id: r.person2Id, name: fullName(doc.persons[r.person2Id] ?? {}), relId: r.id }));
      const spouses = rels
        .filter((r) => r.type === "spouse" && (r.person1Id === p.id || r.person2Id === p.id))
        .map((r) => {
          const otherId = r.person1Id === p.id ? r.person2Id : r.person1Id;
          return { id: otherId, name: fullName(doc.persons[otherId] ?? {}), divorced: r.divorced ?? false, relId: r.id };
        });
      return { ...p, _parents: parents, _children: children, _spouses: spouses };
    }

    // ── add_person ───────────────────────────────────────────────────────────
    case "add_person": {
      requireDoc();
      const id = genId("p");
      const person = {
        id,
        firstName: args.firstName,
        lastName: args.lastName,
        gender: args.gender ?? "unknown",
        vitalStatus: args.vitalStatus ?? "unknown",
      };
      if (args.middleName) person.middleName = args.middleName;
      if (args.maidenName) person.maidenName = args.maidenName;
      if (args.prefix) person.prefix = args.prefix;
      if (args.suffix) person.suffix = args.suffix;
      if (args.nickname) person.nickname = args.nickname;
      if (args.birthYear) person.birthDate = buildDate(args.birthYear, args.birthMonth, args.birthDay);
      if (args.birthPlace) person.birthPlace = args.birthPlace;
      if (args.deathYear) person.deathDate = buildDate(args.deathYear, args.deathMonth, args.deathDay);
      if (args.deathPlace) person.deathPlace = args.deathPlace;
      if (args.occupation) person.occupation = args.occupation;
      if (args.nationality) person.nationality = args.nationality;
      if (args.religion) person.religion = args.religion;
      if (args.education) person.education = args.education;
      if (args.notes) person.notes = args.notes;
      doc.persons[id] = person;
      return { id, person };
    }

    // ── update_person ────────────────────────────────────────────────────────
    case "update_person": {
      requireDoc();
      const p = doc.persons[args.id];
      if (!p) throw new Error(`Person ${args.id} not found`);
      const fields = ["firstName","lastName","middleName","maidenName","prefix","suffix",
        "nickname","gender","vitalStatus","birthPlace","deathPlace","occupation",
        "nationality","religion","education","notes"];
      for (const f of fields) {
        if (args[f] !== undefined) p[f] = args[f];
      }
      // Date fields
      if (args.birthYear !== undefined) p.birthDate = buildDate(args.birthYear, args.birthMonth, args.birthDay);
      if (args.deathYear !== undefined) p.deathDate = buildDate(args.deathYear, args.deathMonth, args.deathDay);
      doc.persons[args.id] = p;
      return { id: args.id, person: p };
    }

    // ── add_relationship ─────────────────────────────────────────────────────
    case "add_relationship": {
      requireDoc();
      if (!doc.persons[args.person1Id]) throw new Error(`Person ${args.person1Id} not found`);
      if (!doc.persons[args.person2Id]) throw new Error(`Person ${args.person2Id} not found`);
      const id = genId("r");
      const rel = {
        id,
        type: args.type,
        person1Id: args.person1Id,
        person2Id: args.person2Id,
      };
      if (args.type === "parentChild") {
        rel.parentChildType = args.parentChildType ?? "biological";
      }
      if (args.type === "spouse") {
        if (args.marriageYear) rel.marriageDate = buildDate(args.marriageYear, args.marriageMonth, args.marriageDay);
        if (args.marriagePlace) rel.marriagePlace = args.marriagePlace;
        if (args.divorced != null) rel.divorced = args.divorced;
        if (args.divorceYear) rel.divorceDate = buildDate(args.divorceYear);
      }
      if (args.notes) rel.notes = args.notes;
      doc.relationships[id] = rel;
      const p1 = fullName(doc.persons[args.person1Id]);
      const p2 = fullName(doc.persons[args.person2Id]);
      const desc = args.type === "parentChild" ? `${p1} → parent of → ${p2}` : `${p1} ↔ spouse ↔ ${p2}`;
      return { id, relationship: rel, description: desc };
    }

    // ── get_relationships ────────────────────────────────────────────────────
    case "get_relationships": {
      requireDoc();
      let rels = Object.values(doc.relationships);
      if (args.person_id) {
        rels = rels.filter(
          (r) => r.person1Id === args.person_id || r.person2Id === args.person_id
        );
      }
      return rels.map((r) => ({
        id: r.id,
        type: r.type,
        person1: { id: r.person1Id, name: fullName(doc.persons[r.person1Id] ?? {}) },
        person2: { id: r.person2Id, name: fullName(doc.persons[r.person2Id] ?? {}) },
        ...(r.type === "parentChild" ? { parentChildType: r.parentChildType } : {}),
        ...(r.type === "spouse" ? { marriageDate: r.marriageDate, divorced: r.divorced ?? false } : {}),
        notes: r.notes ?? null,
      }));
    }

    // ── delete_person ────────────────────────────────────────────────────────
    case "delete_person": {
      requireDoc();
      if (!doc.persons[args.id]) throw new Error(`Person ${args.id} not found`);
      const name = fullName(doc.persons[args.id]);
      delete doc.persons[args.id];
      // Remove all relationships involving this person
      const removed = [];
      for (const [rid, r] of Object.entries(doc.relationships)) {
        if (r.person1Id === args.id || r.person2Id === args.id) {
          delete doc.relationships[rid];
          removed.push(rid);
        }
      }
      return { deleted: args.id, name, relationshipsRemoved: removed.length };
    }

    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

// ── Server setup ──────────────────────────────────────────────────────────────

const server = new Server(
  { name: "family-tree", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;
  try {
    const result = await handleTool(name, args ?? {});
    return {
      content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      content: [{ type: "text", text: `Error: ${err.message}` }],
      isError: true,
    };
  }
});

// ── Startup: optionally pre-load a file passed as argv ───────────────────────

const argPath = process.argv[2];
if (argPath) {
  try {
    await loadFile(argPath);
    process.stderr.write(`[ftree-mcp] Loaded: ${filePath}\n`);
  } catch (err) {
    process.stderr.write(`[ftree-mcp] Warning: could not load ${argPath}: ${err.message}\n`);
  }
}

const transport = new StdioServerTransport();
await server.connect(transport);
process.stderr.write("[ftree-mcp] Ready\n");
