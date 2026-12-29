import { readJSON, writeJSON } from './safeStorage.js'

const GROUP_KEY = 'dnd-player-group'
// Written by versions with a fixed group. Only read, until the first change
// to the group stores it under GROUP_KEY.
const LEGACY_KEY = 'dnd-player-profiles'

// Players have no HP in this app: the DM tracks damage at the table, the
// tracker only shows death saves and who has fallen. Monsters and allies do
// carry HP — see InitiativeTracker.
const PLAYER_DEFAULTS = [
  { id: 'athania',    name: 'Athania' },
  { id: 'delat',      name: 'Delat' },
  { id: 'tharion',    name: 'Tharion' },
  { id: 'vhahlhohkh', name: 'Vahlok' },
  { id: 'flagur',     name: 'Flagur' },
  // Keep the original id so saved profiles and combats still match.
  { id: 'spieler6',   name: 'ynos' },
]

// Default names that turned out to be misspelled, plus the old placeholder. A
// legacy profile still carrying one was never a deliberate rename.
const RETIRED_DEFAULT_NAMES = new Set(['Vhahlhohkh', 'Neuer Spieler'])

// Trimmed members with a usable id and name, each id once.
function validMembers(list) {
  const byId = new Map()
  for (const entry of Array.isArray(list) ? list : []) {
    const name = typeof entry?.name === 'string' ? entry.name.trim() : ''
    if (typeof entry?.id === 'string' && entry.id && name && !byId.has(entry.id)) {
      byId.set(entry.id, { id: entry.id, name })
    }
  }
  return [...byId.values()]
}

// A stored group decides who exists. Without one the defaults do, and a
// legacy profile only overrides their names.
export function loadPlayerGroup() {
  const group = validMembers(readJSON(GROUP_KEY, null))
  if (group.length > 0) return group
  const legacy = validMembers(readJSON(LEGACY_KEY, null))
    .filter(p => !RETIRED_DEFAULT_NAMES.has(p.name))
  return PLAYER_DEFAULTS.map(def => ({
    ...def,
    name: legacy.find(p => p.id === def.id)?.name ?? def.name,
  }))
}

// Returns what was stored, so state and storage cannot drift apart.
export function savePlayerGroup(players) {
  const group = validMembers(players)
  writeJSON(GROUP_KEY, group)
  return group
}
