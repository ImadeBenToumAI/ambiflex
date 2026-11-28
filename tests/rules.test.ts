import { expect, test } from 'claude-code/testing'
import { checkRules, shoutingLines } from '../hooks/rules'

const tree = (nodes: object[]): never => ({ version: 1, goal: 'G', nodes: nodes as never, auto: { on: false, turns: 0, maxTurns: 40 }, cost: {} as never })

test('shouting lines are found outside code blocks only', () => {
  expect(shoutingLines('Use plain words.\nIMPORTANT: never skip\n```\nNEVER here\n```\nDone!!')).toEqual(['IMPORTANT: never skip', 'Done!!'])
})

test('the five rules read settings, instructions and the tree', () => {
  const bare = checkRules({ settings: [], instructions: [{ path: 'CLAUDE.md', text: 'ALWAYS do X' }], riskFile: false, tree: tree([{ id: 'n1', lens: 'step', status: 'proposed', title: 'A', parents: [] }]) })
  const by = (r: typeof bare, id: string) => r.find(x => x.id === id)!
  expect(by(bare, 'shouting').ok).toBe(false)
  expect(by(bare, 'auto').ok).toBe(false)
  expect(by(bare, 'deny-env').ok).toBe(false)
  expect(by(bare, 'done').ok).toBe(false)
  expect(by(bare, 'advisor').ok).toBe(false)
  const set = checkRules({ settings: [{ permissions: { defaultMode: 'auto', deny: ['Read(./.env)'] } }], instructions: [{ path: 'CLAUDE.md', text: 'Use the brand colours.' }], advisor: 'fable', riskFile: true, tree: tree([{ id: 'n1', lens: 'step', status: 'proposed', title: 'A', parents: [], acceptance: 'tests pass', risk: 'one' }]) })
  for (const id of ['shouting', 'auto', 'deny-env', 'done', 'risk', 'advisor']) expect(by(set, id).ok).toBe(true)
  expect(set.every(x => x.fix)).toBe(true)
})
