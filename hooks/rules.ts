/**
 * The five rules of working with today's Claude Code models (steer less, auto mode, a deny list,
 * proof of done with review by risk, one master session with an advisor), checked against the
 * project's settings, instructions and tree, so the page shows which hold and how to fix the rest.
 */
import type { Tree } from '../types'

export type Risk = 'agent' | 'one' | 'two'
export const RISKS: Risk[] = ['agent', 'one', 'two']
export const RISK_LABEL: Record<Risk, string> = { agent: 'checks only', one: 'one person signs off', two: 'two people sign off' }

export type RuleRow = { id: string; cat: 1 | 2 | 3 | 4 | 5; title: string; ok: boolean | null; detail: string; fix?: string }

export type RuleInput = {
  /** Parsed settings files, most specific first (local, project, user). */
  settings: Record<string, unknown>[]
  /** Instruction files (CLAUDE.md, skills) with their text. */
  instructions: { path: string; text: string }[]
  advisor?: string
  riskFile: boolean
  tree: Tree
}

const SHOUT = /\b(IMPORTANT|NEVER|MANDATORY|ALWAYS|MUST|CRITICAL)\b|!!/

/** Lines that shout: a capitalised command word or a row of exclamation marks, outside code blocks. */
export function shoutingLines(text: string): string[] {
  const out: string[] = []
  let code = false
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) { code = !code; continue }
    if (!code && SHOUT.test(line)) out.push(line.trim())
  }
  return out
}

const pick = <T>(s: Record<string, unknown>[], f: (x: Record<string, unknown>) => T | undefined): T | undefined => {
  for (const x of s) { const v = f(x); if (v !== undefined) return v }
  return undefined
}

const OPEN = ['proposed', 'exploring', 'review', 'blocked']

export function checkRules(i: RuleInput): RuleRow[] {
  const perm = (x: Record<string, unknown>) => (x.permissions ?? {}) as { defaultMode?: string; deny?: string[] }
  const mode = pick(i.settings, x => perm(x).defaultMode)
  const deny = i.settings.flatMap(x => perm(x).deny ?? [])
  const effort = pick(i.settings, x => typeof x.effortLevel === 'string' ? x.effortLevel as string : undefined)
  const shouts = i.instructions.map(f => ({ path: f.path, lines: shoutingLines(f.text) })).filter(f => f.lines.length)
  const nShout = shouts.reduce((a, f) => a + f.lines.length, 0)
  const steps = i.tree.nodes.filter(n => n.lens === 'step' && OPEN.includes(n.status))
  const withDone = steps.filter(n => n.acceptance || n.verifyCmd || n.judge)
  const withRisk = steps.filter(n => n.risk)
  const reviewed = i.tree.nodes.filter(n => n.evidence?.length).length
  const pct = (a: number, b: number) => b ? `${a}/${b}` : 'no open step'
  return [
    { id: 'effort', cat: 1, title: 'Latest model on medium effort', ok: !effort || effort === 'medium' || effort === 'high' ? true : effort === 'max' ? false : null, detail: effort ? `effortLevel is ${effort}` : 'default effort (medium on most plans)', fix: 'Set my default effort to medium (effortLevel in my user settings) and tell me how to check it with /effort status.' },
    { id: 'shouting', cat: 1, title: 'Plain instructions, no shouting', ok: nShout === 0, detail: nShout ? `${nShout} shouting line(s) in ${shouts.map(f => f.path).join(', ')}` : `${i.instructions.length} instruction file(s) read plainly`, fix: 'Go through my CLAUDE.md and skills: for every line that shouts (IMPORTANT, NEVER, capitals, !!) or nags you to keep going, show me a plain one-line rewrite that keeps the rule, or a hook or deny rule if it can never bend. Change nothing until I say yes.' },
    { id: 'auto', cat: 2, title: 'Auto mode by default', ok: mode === 'auto', detail: mode ? `defaultMode is ${mode}` : 'no defaultMode set (auto is the default from 2.1.283)', fix: 'Set "permissions": {"defaultMode": "auto"} in my user settings (~/.claude/settings.json), show me the change first.' },
    { id: 'deny-env', cat: 3, title: 'Deny list blocks .env files', ok: deny.some(d => /Read\(.*\.env/.test(d)), detail: deny.length ? `${deny.length} deny rule(s)` : 'no deny rule', fix: 'Add deny rules so you can never read my .env files (Read(./.env), Read(./.env.*)) to this project\'s .claude/settings.json, then test it on a fake .env file.' },
    { id: 'reversible', cat: 3, title: 'Irreversible actions need my ok', ok: deny.some(d => /push.*(--force|-f)|rm -rf|deploy|publish|send/i.test(d)) ? true : null, detail: 'the reversibility test: if Claude gets it wrong once, can I take it back?', fix: 'Interview me to set up the right layers of trust for this project: ask a few questions at a time, sort each kind of action with one question (if you get it wrong once, can I take it back?), leave the reversible ones to auto mode, and propose deny rules for the others. Show me the full list before you change any settings.' },
    { id: 'done', cat: 4, title: 'Each step says what done looks like', ok: steps.length ? withDone.length === steps.length : null, detail: `${pct(withDone.length, steps.length)} open steps have a check (acceptance, judge or verifyCmd)`, fix: 'Give every open step of the tree a definition of done and a check that passes or fails (acceptance, judge or verifyCmd), and show me the output of each check when it runs.' },
    { id: 'reviewer', cat: 4, title: 'A separate reviewer checks the work', ok: reviewed > 0 ? true : null, detail: reviewed ? `${reviewed} node(s) carry the reviewer's evidence` : 'no reviewer table yet', fix: 'Whenever you need to check your work, hand it with its brief to the ambiflex-reviewer agent, not the session that wrote it.' },
    { id: 'risk', cat: 4, title: 'Review by risk', ok: i.riskFile && (!steps.length || withRisk.length === steps.length), detail: `${i.riskFile ? 'risk.md present' : 'no risk.md'}; ${pct(withRisk.length, steps.length)} open steps have a risk level`, fix: 'Sort the kinds of work in this project by risk into three groups (small changes that go out once checks pass; changes users or customers see, one person reviews; money or legal, two or more people) and save it to risk.md. Then give every open step of the tree its risk (agent, one or two).' },
    { id: 'master', cat: 5, title: 'One master session hands out the work', ok: i.tree.nodes.some(n => n.agent) ? true : null, detail: `${i.tree.nodes.filter(n => n.agent).length} node(s) worked by a subagent`, fix: 'Act as my master session for this tree: start one subagent per independent node (#id in its description), track what comes back, and send back anything not done.' },
    { id: 'advisor', cat: 5, title: 'A stronger model as advisor', ok: !!i.advisor, detail: i.advisor ? `advisor: ${i.advisor}` : 'no advisor set', fix: 'Turn on the advisor for every Claude Code session by default: set advisorModel to fable in my user settings file, then tell me how to check it is on and how to turn it off.' },
  ]
}

export const CATEGORIES: Record<number, string> = { 1: 'Steering', 2: 'Approving', 3: 'Disapproving', 4: 'Verifying', 5: 'Starting sessions' }
