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
  /** The project's own .claude/settings.json (committed with the repo), apart from the merged list. */
  projectSettings?: Record<string, unknown>
  /** Files in .github/workflows, and the text of .gitignore. */
  workflows?: { name: string; text: string }[]
  gitignore?: string
  /** The text of DESIGN.md at the project root, when there is one. */
  designMd?: string
  /** Whether the project has a user interface (front-end files, pages, components). */
  hasUi?: boolean
}

/** CLAUDE.md lines Claude could find in the repo itself: the stack, or where obvious things live. */
export function discoverableLines(text: string): string[] {
  const out: string[] = []
  let code = false
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) { code = !code; continue }
    if (code) continue
    if (/\b(tech stack|built with|we use|this project uses|written in)\b/i.test(line) || /^\s*[-*]\s*`?(src|app|lib|tests?|docs|components)\/`?\s*[:—-]/i.test(line)) out.push(line.trim())
  }
  return out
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
  const claudeMd = i.instructions.filter(f => /CLAUDE\.md$/.test(f.path))
  const disc = claudeMd.reduce((a, f) => a + discoverableLines(f.text).length, 0)
  const sandbox = pick(i.settings, x => { const b = x.sandbox as { enabled?: boolean } | undefined; return typeof b?.enabled === 'boolean' ? b.enabled : undefined })
  const hooks = i.settings.map(x => (x.hooks ?? {}) as Record<string, unknown>)
  const hookOn = (ev: string) => hooks.some(h => Array.isArray(h[ev]) && (h[ev] as unknown[]).length > 0)
  const wf = i.workflows ?? []
  const ci = wf.filter(w => /pull_request/.test(w.text))
  const autofix = wf.some(w => /claude/i.test(w.text) && /(workflow_run|check_suite|autofix)/i.test(w.text))
  const projDeny = ((i.projectSettings?.permissions ?? {}) as { deny?: string[] }).deny ?? []
  const auto = pick(i.settings, x => x.autoMode !== undefined ? x.autoMode : undefined)
  const secWf = wf.filter(w => /plugins\/claude-security/.test(w.text) && /pull_request/.test(w.text))
  const secBlocks = secWf.some(w => !/fail_on:\s*["']?never/.test(w.text))
  const secPlugin = i.settings.some(x => JSON.stringify(x.enabledPlugins ?? {}).includes('claude-security'))
  return [
    { id: 'effort', cat: 1, title: 'Latest model on medium effort', ok: !effort || effort === 'medium' || effort === 'high' ? true : effort === 'max' ? false : null, detail: effort ? `effortLevel is ${effort}` : 'default effort (medium on most plans)', fix: 'Set my default effort to medium (effortLevel in my user settings) and tell me how to check it with /effort status.' },
    { id: 'shouting', cat: 1, title: 'Plain instructions, no shouting', ok: nShout === 0, detail: nShout ? `${nShout} shouting line(s) in ${shouts.map(f => f.path).join(', ')}` : `${i.instructions.length} instruction file(s) read plainly`, fix: 'Go through my CLAUDE.md and skills: for every line that shouts (IMPORTANT, NEVER, capitals, !!) or nags you to keep going, show me a plain one-line rewrite that keeps the rule, or a hook or deny rule if it can never bend. Change nothing until I say yes.' },
    { id: 'discoverable', cat: 1, title: 'CLAUDE.md holds only what the repo cannot say', ok: claudeMd.length ? disc === 0 : null, detail: disc ? `${disc} line(s) describe the stack or obvious paths` : claudeMd.length ? 'no stack or path tour found' : 'no CLAUDE.md', fix: 'Audit my CLAUDE.md files (run /doctor prompt-audit if available): keep only what you cannot discover from the repo (hidden constraints, legacy that must stay, decisions), and propose cutting tech-stack descriptions and pointers to obvious folders. Show me each cut before making it.' },
    { id: 'design', cat: 1, title: 'DESIGN.md says how the product looks', ok: i.designMd ? /context|contexte/i.test(i.designMd) ? true : null : i.hasUi ? false : null, detail: i.designMd ? (/context|contexte/i.test(i.designMd) ? 'DESIGN.md names its product context' : 'DESIGN.md has no product context') : i.hasUi ? 'this project has screens but no DESIGN.md' : 'no user interface found', fix: 'Write a DESIGN.md at the root of this project from the Tessera design system (https://claude.ai/artifact/RNTQraMgJ5NaHJmJGBAnEt, read its README and its Product contexts section): propose the context that fits (Money, Developer platform, Voice AI, Agent operations or Marketing) and ask me to confirm it, then give its settings, the brand colour, the product rules and the 3 to 5 screens that define the product. Use only Tessera token names, never hex values.' },
    { id: 'auto', cat: 2, title: 'Auto mode by default', ok: mode === 'auto', detail: mode ? `defaultMode is ${mode}` : 'no defaultMode set (auto is the default from 2.1.283)', fix: 'Set "permissions": {"defaultMode": "auto"} in my user settings (~/.claude/settings.json), show me the change first.' },
    { id: 'deny-env', cat: 3, title: 'Deny list blocks .env files', ok: deny.some(d => /Read\(.*\.env/.test(d)), detail: deny.length ? `${deny.length} deny rule(s)` : 'no deny rule', fix: 'Add deny rules so you can never read my .env files (Read(./.env), Read(./.env.*)) to this project\'s .claude/settings.json, then test it on a fake .env file.' },
    { id: 'auto-trust', cat: 2, title: 'Auto mode knows your trusted places', ok: auto !== undefined ? true : null, detail: auto !== undefined ? 'autoMode settings describe trusted repos, buckets or domains' : 'no autoMode description: actions outside this repo get stopped', fix: 'Help me describe, in auto mode\'s plain-English settings, the repositories, buckets and domains I trust for this project (for example a separate deploy repo), so auto mode stops asking for them. Show me the settings before writing them.' },
    { id: 'sandbox', cat: 3, title: 'Sandbox on, SSH keys protected', ok: sandbox === true && deny.some(d => /\.ssh/.test(d)) ? true : sandbox === false ? false : sandbox === true ? null : false, detail: `${sandbox ? 'sandbox on' : 'sandbox off'}; ${deny.some(d => /\.ssh/.test(d)) ? 'SSH keys denied' : 'no rule for ~/.ssh'}`, fix: 'Turn on the shell sandbox (/sandbox) for my sessions so file rules hold for every command and its children, and add a deny rule for my SSH keys (Read(~/.ssh/**)). Show me the settings change first, then test that a test command cannot read a fake key.' },
    { id: 'reversible', cat: 3, title: 'Irreversible actions need my ok', ok: deny.some(d => /push.*(--force|-f)|rm -rf|deploy|publish|send/i.test(d)) ? true : null, detail: 'the reversibility test: if Claude gets it wrong once, can I take it back?', fix: 'Interview me to set up the right layers of trust for this project: ask a few questions at a time, sort each kind of action with one question (if you get it wrong once, can I take it back?), leave the reversible ones to auto mode, and propose deny rules for the others. Show me the full list before you change any settings.' },
    { id: 'done', cat: 4, title: 'Each step says what done looks like', ok: steps.length ? withDone.length === steps.length : null, detail: `${pct(withDone.length, steps.length)} open steps have a check (acceptance, judge or verifyCmd)`, fix: 'Give every open step of the tree a definition of done and a check that passes or fails (acceptance, judge or verifyCmd), and show me the output of each check when it runs.' },
    { id: 'hooks', cat: 4, title: 'Hooks run the checks that must run', ok: hookOn('PostToolUse') && (hookOn('Stop') || hookOn('TaskCompleted') || hookOn('SubagentStop')) ? true : hookOn('PostToolUse') || hookOn('Stop') ? null : false, detail: ['PostToolUse', 'TaskCompleted', 'Stop'].filter(hookOn).join(', ') || 'no hook', fix: 'Set up hooks for the checks that must run in this project: the linter after each file edit, the tests of the touched code when a task is marked complete, the full suite when the session finishes. A failing check exits with code 2 so the task cannot complete. Show me the hooks before adding them, then prove each one blocks on a failing test.' },
    { id: 'ci', cat: 4, title: 'CI gates every PR, Claude fixes its failures', ok: ci.length ? (autofix ? true : null) : false, detail: ci.length ? `${ci.length} workflow(s) on pull requests${autofix ? ', CI autofix on' : ', no CI autofix'}` : 'no workflow runs on pull requests', fix: 'Make CI the common gate for every PR of this project (a workflow on pull_request running the checks I care about), turn on CI autofix so you see and fix failed checks, and allow merge-when-ready only for the low-risk group of risk.md. Show me the workflow before committing it.' },
    { id: 'security', cat: 4, title: 'Claude Security reviews every PR before merge', ok: secWf.length ? (secBlocks ? true : null) : false, detail: secWf.length ? `claude-security runs on pull requests${secBlocks ? '' : ' but fail_on is never: it cannot block'}` : `no claude-security workflow on pull requests${secPlugin ? ' (the plugin is installed locally)' : ''}`, fix: 'Set up the Claude Security plugin as a GitHub Action for this repository: install the plugin (/plugin install claude-security@claude-plugins-official), add .github/workflows/claude-security.yml on pull_request with anthropics/claude-plugins-official/plugins/claude-security pinned to a full commit, model opus to keep the cost down, fail_on high, and a workspace-scoped ANTHROPIC_API_KEY secret with a spend limit (or workload identity federation). Tell me to make the claude-security job a required status check on main. Show me the workflow before committing it.' },
    { id: 'reviewer', cat: 4, title: 'A separate reviewer checks the work', ok: reviewed > 0 ? true : null, detail: reviewed ? `${reviewed} node(s) carry the reviewer's evidence` : 'no reviewer table yet', fix: 'Whenever you need to check your work, hand it with its brief to the ambiflex-reviewer agent, not the session that wrote it.' },
    { id: 'risk', cat: 4, title: 'Review by risk', ok: i.riskFile && (!steps.length || withRisk.length === steps.length), detail: `${i.riskFile ? 'risk.md present' : 'no risk.md'}; ${pct(withRisk.length, steps.length)} open steps have a risk level`, fix: 'Sort the kinds of work in this project by risk into three groups (small changes that go out once checks pass; changes users or customers see, one person reviews; money or legal, two or more people) and save it to risk.md. Then give every open step of the tree its risk (agent, one or two).' },
    { id: 'cloud', cat: 5, title: 'Ready for cloud sessions', ok: /(^|\n)\s*\.env/.test(i.gitignore ?? '') && projDeny.length > 0 ? true : false, detail: `${/(^|\n)\s*\.env/.test(i.gitignore ?? '') ? '.env ignored by git' : '.env not in .gitignore'}; ${projDeny.length ? `${projDeny.length} deny rule(s) committed` : 'no deny rule committed with the repo'}`, fix: 'Prepare this project for cloud sessions: keep secrets out of git (.env in .gitignore), commit the project deny rules in .claude/settings.json so each fresh checkout has them, and tell me which API keys to add as network secrets and which domains to allow in the cloud environment.' },
    { id: 'master', cat: 5, title: 'One master session hands out the work', ok: i.tree.nodes.some(n => n.agent) ? true : null, detail: `${i.tree.nodes.filter(n => n.agent).length} node(s) worked by a subagent`, fix: 'Act as my master session for this tree: start one subagent per independent node (#id in its description), track what comes back, and send back anything not done.' },
    { id: 'advisor', cat: 5, title: 'A stronger model as advisor', ok: !!i.advisor, detail: i.advisor ? `advisor: ${i.advisor}` : 'no advisor set', fix: 'Turn on the advisor for every Claude Code session by default: set advisorModel to fable in my user settings file, then tell me how to check it is on and how to turn it off.' },
  ]
}

export const CATEGORIES: Record<number, string> = { 1: 'Steering', 2: 'Approving', 3: 'Disapproving', 4: 'Verifying', 5: 'Starting sessions' }
