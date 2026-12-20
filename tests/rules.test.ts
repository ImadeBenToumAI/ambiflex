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
  expect(bare.some(x => x.id === 'advisor')).toBe(false)
  const set = checkRules({ settings: [{ permissions: { defaultMode: 'auto', deny: ['Read(./.env)'] } }], instructions: [{ path: 'CLAUDE.md', text: 'Use the brand colours.' }], advisor: 'fable', riskFile: true, tree: tree([{ id: 'n1', lens: 'step', status: 'proposed', title: 'A', parents: [], acceptance: 'tests pass', risk: 'one' }]) })
  for (const id of ['shouting', 'auto', 'deny-env', 'done', 'risk']) expect(by(set, id).ok).toBe(true)
  expect(set.every(x => x.fix)).toBe(true)
  for (const id of ['discoverable', 'auto-trust', 'sandbox', 'hooks', 'ci', 'cloud']) expect(by(set, id)).toBeTruthy()
  expect(by(bare, 'sandbox').ok).toBe(false)
  expect(by(bare, 'cloud').ok).toBe(false)
  const full = checkRules({ settings: [{ sandbox: { enabled: true }, autoMode: { environment: ['deploy repo acme/deploy'] }, permissions: { deny: ['Read(~/.ssh/**)'] }, hooks: { PostToolUse: [{}], Stop: [{}] } }], projectSettings: { permissions: { deny: ['Read(./.env)'] } }, workflows: [{ name: 'ci.yml', text: 'on: pull_request\n# claude autofix' }], gitignore: 'node_modules\n.env\n', instructions: [{ path: 'CLAUDE.md', text: 'Tech stack: React and Node.\nsrc/legacy stays: the mobile apps call it.' }], riskFile: true, tree: tree([]) })
  for (const id of ['auto-trust', 'sandbox', 'hooks', 'ci', 'cloud']) expect(by(full, id).ok).toBe(true)
  expect(by(full, 'security').ok).toBe(false)
  const sec = checkRules({ settings: [], workflows: [{ name: 'claude-security.yml', text: 'on:\n  pull_request:\njobs:\n  claude-security:\n    steps:\n      - uses: anthropics/claude-plugins-official/plugins/claude-security@d0d5142\n        with:\n          fail_on: high' }], instructions: [], riskFile: false, tree: tree([]) })
  expect(by(sec, 'security').ok).toBe(true)
  expect(by(checkRules({ settings: [], instructions: [], riskFile: false, tree: tree([]), hasUi: true }), 'design').ok).toBe(false)
  expect(by(checkRules({ settings: [], instructions: [], riskFile: false, tree: tree([]), hasUi: true, designMd: '# X\n## Context: Money' }), 'design').ok).toBe(true)
  expect(by(checkRules({ settings: [], instructions: [], riskFile: false, tree: tree([]) }), 'design').ok).toBe(null)
  expect(by(full, 'discoverable').ok).toBe(false)
})
