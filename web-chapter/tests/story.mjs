import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { memories, scenes, conclusion, positions, countries } from '../src/story.ts'

// Fingerprints computed from the editorial arrays at Football 9be956d.
const fingerprint = data => createHash('sha256').update(JSON.stringify(data)).digest('hex')

test('Les 5 souvenirs, les 17 choix et les 24 répliques gardent leur formulation et leur ordre', () => {
  assert.deepEqual(memories.map(m => m.visualKey), ['salon','cour','city','chambre','porte'])
  assert.deepEqual(memories.map(m => m.answers.length), [3,3,3,4,4])
  assert.deepEqual(scenes.map(s => s.lines.length), [12,12])
  assert.equal(fingerprint(memories), '4b1e89dd3df6bbac9b1f6ae36c24da97435baf4739798b93bcc572b9ab055c67')
  assert.equal(fingerprint(scenes), 'f02ae613343610a7d587d927b69839abb4a4c8d32a561d310b562e09eea36aa2')
  assert.equal(positions.length, 10)
  assert.equal(countries.length, 18)
})

test('Les 5 fichiers JPEG existent et se terminent correctement', () => {
  for (const { visualKey } of memories) {
    const data = readFileSync(new URL('../public/memories/' + visualKey + '.jpg', import.meta.url))
    assert.equal(data.readUInt16BE(0), 0xffd8)
    assert.equal(data.readUInt16BE(data.length - 2), 0xffd9)
  }
})

test('Les 3 réactions dépendent du score, du jeu du héros et de son dernier souvenir', () => {
  const openings = [[2,1], [1,1], [1,2]].map(([a,b]) => conclusion(a,b,0,0)[0].text)
  assert.equal(new Set(openings).size, 3)
  const reactions = [[0,0], [0,1], [0,4], [1,1], [2,0]].map(([goals,passes]) => conclusion(2,1,goals,passes)[1].text)
  assert.equal(new Set(reactions).size, 5)
  const replies = memories[4].answers.map(({id}) => conclusion(2,1,0,0,[id])[2].text)
  assert.equal(new Set(replies).size, 4)
})
