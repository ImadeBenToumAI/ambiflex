export type Lens = 'goal' | 'altitude' | 'depth' | 'range' | 'step'
export type Status = 'proposed' | 'exploring' | 'review' | 'blocked' | 'done' | 'validated' | 'merged' | 'abandoned' | 'moved'

export type TreeNode = {
  id: string
  title: string
  lens: Lens
  status: Status
  parents: string[]
  summary?: string
  detail?: string
  /** Estimated effort, e.g. "30min", "2h", "3d", "1w". */
  estimate?: string
  /** External judge that confirmed the result (test, command, metric). Required for `done`. */
  verification?: string
  agent?: string
  branch?: string
  /** The external judge this track declares (a test, benchmark or metric) and the score it reported. */
  judge?: string
  score?: number
  /** Step number among the children of the same first parent: 1, 2, 3… run in that order. */
  seq?: number
  /** Importance from 1 (minor) to 5 (critical), independent of the time estimate. Default 1. */
  weight?: number
  /** The acceptance criterion: what a measured result must reach for the node to be done. */
  acceptance?: string
  /** The finding in one line, shown under the title (the title names the node, the headline says what it found). */
  headline?: string
  /** How the judge's score reads: higher is better (default) or lower is better (WER, loss, latency, cost). */
  direction?: 'higher' | 'lower'
  /** The score's unit ("%", "ms", "$"). */
  unit?: string
  /** For a blocked node: what or whom it waits on. Blocked nodes leave the ETA. */
  blockedOn?: string
  /** Work running outside the agent (a VM, a container, a CI job, a detached process) for this node. */
  run?: NodeRun
  /** For a moved node: where it lives now (another tree, project or URL). Moved nodes leave progress. */
  movedTo?: string
  /** A shell command whose exit status re-proves the verification; tree_verify re-runs it. */
  verifyCmd?: string
  /** Outcome of the last tree_verify run of verifyCmd. */
  verifyOk?: boolean
  verifiedAt?: string
  /** A model and effort pinned for this node (model routing keeps them): an alias (haiku, sonnet, opus, fable) and low…max. */
  model?: string
  effort?: string
  /** What a light model judged this node to be, for routing: mechanical, standard or risky. */
  kind?: 'mechanical' | 'standard' | 'risky'
  /** The reviewer's table: each claim of the result, the source opened to check it, and its verdict. */
  evidence?: Evidence[]
  /** Where to resume: the files the work left, the checks done, the open questions and the next action. */
  handoff?: Handoff
  /** Paths (globs from the project root) this node's work may write; edits elsewhere are refused while it is worked. */
  scope?: string[]
  /** Who the work belongs to, as a role path from the project's taxonomy: "product/engineering/backend". */
  role?: string
  /** Skills the plan picked for this node (why) and each time one ran on it (uses). A use with no planned entry shows as unplanned. */
  skills?: NodeSkill[]
  /** The phase (1, 2, 3…) of the tree this node belongs to. */
  phase?: number
  /** When the node waits on the user: the two ways forward Claude proposes, each complete, one recommended. */
  choices?: { label: string; detail: string; recommended?: boolean }[]
  /** Where the node sits in its release's loop: build, verify, ship (to production) or operate (run it, watch it, learn). */
  stage?: 'build' | 'verify' | 'ship' | 'operate'
  /** Who signs the work off once its checks pass: agent (checks only), one person, or two (money, legal). */
  risk?: 'agent' | 'one' | 'two'
  /** The commit the evidence was gathered on; files in scope or handoff that change after it make the proof stale. */
  evidenceSha?: string
  /** Why the proof no longer matches the code (files changed since evidenceSha); empty once new evidence lands. */
  staleProof?: string
  /** Each attempt at reaching the acceptance criterion, oldest first. */
  iterations?: Iteration[]
  startedAt?: string
  finishedAt?: string
  createdAt: string
  updatedAt: string
}

export type NodeSkill = { name: string; why?: string; planned?: boolean; uses?: { at: string; agent?: string; args?: string }[] }
export type Evidence = { claim: string; source: string; verdict: 'confirmed' | 'incorrect' | 'unresolved'; note?: string }
export type Handoff = { files?: string[]; checks?: string[]; open?: string[]; next?: string; at?: string }

export type Iteration = { n: number; result: string; value?: number; passed: boolean; at: string }

export type Auto = {
  on: boolean
  startedAt?: string
  turns: number
  maxTurns: number
  /** Most independent nodes auto mode runs at once, one subagent each. */
  parallel?: number
}

export type Cost = {
  /** USD spent since auto mode (or the goal) started, from the session's own cost ledger. */
  spentUsd: number
  /** USD the whole session has cost so far. */
  sessionUsd: number
  /** USD per hour of work: measured from this session once it has run a few minutes, assumed before. */
  ratePerHour: number
  assumedRate: boolean
  /** Projected USD to finish what is left. */
  estimateUsd: number
  model: string
  /** The rate-limit windows the API last reported (five_hour, seven_day, …), as percent used. */
  rateLimits: { kind: string; percentUsed: number; resetsAt?: string }[]
}

/** A stage of the project with its own goal, released on its own: the tree progresses phase by phase. */
export type Phase = { n: number; title: string; goal?: string; release?: string; releasedAt?: string; /** What operating this release taught: the input of the next one. */ lesson?: string; /** The objective of each stage within this release. */ stageGoals?: { build?: string; verify?: string; ship?: string; operate?: string } }

export type Tree = { version: 1; goal: string; nodes: TreeNode[]; auto: Auto; cost: Cost; reviews?: Review[]; phases?: Phase[]; activePhase?: number }

/** One change a strategy review proposes; nothing applies until the user accepts it. */
export type Proposal = {
  id: string
  kind: 'add' | 'update' | 'abandon'
  /** The node it changes (update, abandon). */
  node?: string
  /** The node fields to write: title, lens, parents, weight, seq, acceptance, judge, summary… */
  fields: Record<string, unknown>
  why: string
  /** Proof points the change should add toward the goal, by the reviewer's estimate. */
  gain?: number
  decided?: 'accepted' | 'refused'
}

/** A step back over the whole tree: what the results say, and the changes that follow. */
export type Review = { id: string; at: string; by: string; diagnosis: string; proofBefore: number; proposals: Proposal[] }

/** What one running loop does right now: the main loop ("main") or a subagent, on the node it serves. */
export type LiveActivity = {
  node: string
  /** Who works: "Claude" for the main loop, the agent's description for a subagent. */
  who: string
  phase: 'starting' | 'thinking' | 'tool'
  /** The tool call under way ("Bash: npm test"), empty while the model thinks. */
  label: string
  branch?: string
  at: string
  /** A background task (a shell run in the background, a Monitor): works on after the turn ends, until its notification. */
  bg?: boolean
  /** When a background task started, and when its result should land (from "(~2h)" or "ETA 14:30" in its description). */
  startedAt?: string
  eta?: string
  /** The loop's task list (TaskCreate / TodoWrite), newest last. */
  tasks?: { id: string; subject: string; status: string }[]
}

/** One commit for the page's Git graph: hash, parent hashes, refs ("HEAD -> main", "origin/x", "tag: v1"), subject, author, ISO date. */
export type GitCommit = { h: string; p: string[]; refs: string[]; s: string; a: string; t: string }

export type BranchInfo = { commits: string[]; pr?: string }

export type Tab = 'tree' | 'git'

declare module 'claude-code' {
  interface PluginState {
    ambiflex: {
      tree: Tree
      selected: string
      expanded: boolean
      tab: Tab
      /** Graph view: '' default for the tree's size, 'all' every node, 'compact' finished leaves folded. */
      view: '' | 'all' | 'compact'
      git: string
      agents: string[]
      branches: Record<string, BranchInfo>
      /** Keyed by agent id, or "main" for the main loop. */
      live: Record<string, LiveActivity>
    }
  }
}

/** An external run: elapsed time × rate is what makes a forgotten or dead job visible. */
export type NodeRun = {
  resource: string
  kind?: string
  state: 'running' | 'done' | 'failed' | 'stopped'
  startedAt?: string
  endedAt?: string
  /** Cost per hour while it runs, in dollars. */
  ratePerHour?: number
  logUri?: string
  /** Last sign of life from the run (written by whatever watches it); silence over 15 minutes is flagged. */
  heartbeatAt?: string
}
