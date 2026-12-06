---
name: swarm
description: Swarm mode. Splits a task into independent pieces and runs one agent per piece at the same time, each on its own Ambiflex node, branch and write scope, then reviews and merges the results. Use when the user types /swarm, says "swarm", "mode swarm", "lance plusieurs agents", or asks for many things that can be done in parallel.
---

# Swarm

Run several agents at once on one goal. You are the coordinator: you split, launch, watch, check and merge. The agents do the work.

## 1. Split

- Read the tree (`tree_get`). If the task is new, set or confirm the goal first.
- Cut the task into pieces that do not depend on each other and do not write the same files. Each piece becomes one Ambiflex node (`tree_upsert`, lens `step`) with:
  - a title naming the outcome, an estimate, and its release and stage when the tree has releases;
  - `scope`: the paths it may write. Scopes of pieces in the same wave must not overlap; Ambiflex refuses writes outside a node's scope;
  - `acceptance`: the check that passes or fails (a test, a command, a screenshot);
  - `role` and, when useful, `skills` with why.
- Pieces that depend on another go in a later wave (`seq`), never in the same one.
- Default size: up to 5 agents per wave (the user can ask for more: `/swarm 8 …`). Fewer when pieces are large or share files.

## 2. Show the plan, then launch

- Show the waves in a short table: node, what it delivers, scope, check, estimate. State the budget (agents × estimated minutes). In auto mode or when the user already said go, launch without waiting; otherwise ask once.
- Launch every agent of a wave in ONE message with the Agent tool, one call per node. Each description starts with the node's `#id` ("#n12 Build the payout table"), so Ambiflex gives the agent its own worktree branch and shows it working on the page.
- Brief each agent completely: the goal behind the goal, its node's detail, scope, acceptance check and handoff if any; tell it to write the node's handoff after each stage, to stay inside its scope, and to end its report with `RESULT:` (one line) and `SCORE:` when the check gives a number.

## 3. Watch

- Do not do the agents' work yourself while they run. Answer the user, update the tree, prepare the next wave.
- An agent that reports blocked keeps its node blocked with `blockedOn`; another that fails its check twice goes back with the failure, or to the advisor when one is set.

## 4. Check and merge

- For every finished node, run the `ambiflex-reviewer` agent on its result (a separate agent, never the one that did the work), with the brief and the diff. Record its evidence table with `tree_upsert`.
- Merge the branches that passed (`tree_merge` and git), in dependency order; run the project's tests after each merge. A conflict goes back to the agent that owns the file.
- Mark nodes done only with their verification. Then launch the next wave.

## 5. Report

End with one table: node, result, check output, status, branch merged or not. Then the next step: the next wave, or the release ready to ship.

## Rules

- One agent per node, one node per agent.
- Never two agents of the same wave on overlapping scopes.
- Irreversible actions (deploy, publish, send, delete) stay with the user's approval, whatever the agents report.
- If the task cannot be split into at least two independent pieces, say so and do it as a single agent: a swarm of one is not a swarm.
