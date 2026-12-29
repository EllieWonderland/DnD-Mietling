import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { loadPlayerGroup, savePlayerGroup } from './playerGroup.js'
import { storageRemove, writeJSON } from './safeStorage.js'

beforeEach(() => {
  storageRemove('dnd-player-group')
  storageRemove('dnd-player-profiles')
})

test('without a stored group the defaults apply, with legacy renames', () => {
  writeJSON('dnd-player-profiles', [
    { id: 'delat', name: ' Mira ' },
    { id: 'vhahlhohkh', name: 'Vhahlhohkh' },
    { id: 'gone', name: 'Weg' },
  ])
  assert.deepEqual(loadPlayerGroup().map(p => p.name),
    ['Athania', 'Mira', 'Tharion', 'Vahlok', 'Flagur', 'ynos'])
})

test('a saved group replaces the defaults, including removed and new members', () => {
  const saved = savePlayerGroup([{ id: 'delat', name: ' Mira ' }, { id: 'new1', name: 'Borin' }])
  assert.deepEqual(saved, [{ id: 'delat', name: 'Mira' }, { id: 'new1', name: 'Borin' }])
  assert.deepEqual(loadPlayerGroup(), saved)
})

test('broken entries are dropped and an unusable group falls back to the defaults', () => {
  writeJSON('dnd-player-group', [null, { id: 'a' }, { id: 'b', name: 'B' }, { id: 'b', name: 'C' }])
  assert.deepEqual(loadPlayerGroup(), [{ id: 'b', name: 'B' }])
  writeJSON('dnd-player-group', 'kaputt')
  assert.equal(loadPlayerGroup().length, 6)
})
