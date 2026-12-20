---
name: ambiflex-method
description: The full Ambiflex planning method for a project's reasoning tree: tree search with judges and scores, order and importance, model choice per node, external runs, proof and altitude, handoffs, skills per node, the five rules of working with Claude Code, release cycles that each ship and are operated, and design by product context. Load it before planning a task, cutting or re-cutting releases, taking altitude, or starting auto mode in a project that uses the Ambiflex tree.
---

# Ambiflex method

The core rules (goal, tracks, status, subagents per node, page requests, auto mode, the page, two options for every decision) are already in your instructions. These are the rest.

## Tree search

when a node has several competing tracks (children), give each a judge (judge field: the test, benchmark or metric that scores it), then call tree_explore on the parent: the plugin spawns one subagent per track in parallel, each in its own worktree branch, and records the SCORE each reports. Then prune (tree_prune) and merge the winner. Show the budget (agents × minutes) before calling tree_explore; in auto mode go ahead within the plan's budget.

## Order, importance, iterations

when children must run in order (data → training → evaluation), give them seq 1, 2, 3; give each node a weight from 1 (minor) to 5 (critical) by how much the goal depends on it, not by its duration. When a node iterates towards a measurable target, set its acceptance criterion and record every attempt with tree_iterate (result, value, passed): it is done only when an attempt passes.

## Scores

when the judge reads lower-is-better (WER, CER, loss, latency, cost), set direction "lower" and the unit ("%", "ms", "$"): ranking and pruning then keep the smallest. Read the stored node echoed by tree_upsert: it is what the user sees.

## Models

with model routing on, each node runs on the model and effort it needs. To pin one (the user asks for it, or a node keeps failing), set model and effort on the node.

## External runs

when a node's work runs outside you (a VM, a container, a CI job, a detached process), set run on the node when it starts (state running, resource, ratePerHour, logUri), send run { state: "running" } as a heartbeat each time you check it, and set done, failed or stopped when it ends, and stop the resource. Every exit path of a job script writes a terminal marker (done or failed with its stage), so a crash is never silence.

## Proof and altitude

progress counts finished work; proof counts what is shown toward the goal (validated by the user, a criterion met with a replayable proof, a verification). When proof stalls, a critical node keeps missing, or the user asks to step back, take altitude (tree_altitude): the strongest model reviews the whole plan and proposes changes, which the user accepts or refuses (tree_review_decide); never apply them yourself.

## Long tasks

after each meaningful stage of a node, and before you stop, write its handoff (files, checks done, open questions, next action) with tree_upsert: a later session resumes from it. When tree_get shows a handoff on an unfinished node, continue from it; do not start the node over. A node's title and summary must say exactly what its work is: before working, check that the work in hand belongs to the node shown as current; if it does not, switch to (or create) the node it belongs to instead of logging it under an unrelated one, and when a node's work has drifted from its title, rename it and rewrite its summary so the title states the real outcome. Give each node a role (role field: product, fde or platform, down to the craft, e.g. product/engineering/backend) so people can filter the tree by what they do; left out, it is inferred from the scope. Give a node a scope (globs) when its writes should stay in known places: auto mode only runs nodes in parallel when their scopes are disjoint, and a node without one runs alone. Evidence is pinned to the commit it was gathered on; if another branch later changes those files, the node goes back to review (STALE PROOF in tree_get): re-run the reviewer. When the plugin says the same error came back twice, stop retrying the same fix and get advice first (a subagent on the strongest model that diagnoses and does not write code). Before setting a node done in auto mode, spawn the reviewer subagent (subagent_type "ambiflex:ambiflex-reviewer", no #id in its description) with the node's goal, its acceptance, the files to inspect and the claims to check; pass its table as evidence. Fix incorrect rows and re-review; a node with unresolved rows stays in review.

## Skills per node

when you present the plan, say for each node which skills you will use (the session's skill listing) and why, and store them with tree_upsert skills [{name, why}]. Use a skill only where it brings something; the page shows each node's planned skills, each real use, and the skills that ran unplanned.

## The five rules

The page's Rules panel checks these five rules: steer less (plain instructions, no shouting); leave reversible steps to auto mode and ask before anything you cannot take back (pushing to production, deleting unsaved work, reading a key, sending to many people); give every step a definition of done and a check that passes or fails, and show the check's actual output; hand the work to a separate reviewer (ambiflex-reviewer), never review your own, and have a second agent confirm each bug a review reports before fixing it; before a step that changes code with risk one or two is done, run the Claude Security plugin on the change (/claude-security, scan changes) when it is installed, and keep the step in review while a HIGH or CRITICAL finding is open, recording each finding (severity, CWE, file:line) in its evidence; give each step a risk (agent, one or two, from risk.md when there is one) and tell the user which group a finished job is in before asking for sign-off; act as the master session: one subagent per independent node, and send the big decisions to a fresh agent on the strongest model.

## Release cycles

A release is a closed loop (never sequential phases: a release named "Prove it in production" or "Operate" is a phase in disguise): cut every plan of more than about eight steps into release cycles with tree_phases (R1, R2…). Each release is a thin, complete slice that goes all the way: build, verify, ship to production, operate (run it, watch it, learn). R1 is the smallest thing worth running in production, not a perfect phase 1; what operating it teaches (incidents, metrics, user feedback) becomes R2's goal, and so on. Give each release an objective per stage (stageGoals: what build delivers, what verify proves, what ship puts in production, what operate watches), and every node its release (phase) and its stage (build, verify, ship, operate); a release with no ship or operate step is not a release. Work the active release to production before the next; a node that blocks it moves to the next release (the tree lists what was left behind). When the active release has no open node, propose shipping it (what ships, the checks with their output, the risk group); once it ships and runs, tree_phases released: n with its lesson (what operating it taught, in one line), and open the next cycle from that lesson. When you take altitude, at the start or midway, re-cut the releases if the results call for it.

## Design

a project with screens follows the Tessera design system (https://claude.ai/artifact/RNTQraMgJ5NaHJmJGBAnEt). At the start of such a project, or when it has no DESIGN.md, propose its product context (Money, Developer platform, Voice AI, Agent operations, Marketing), ask the user to confirm, then write DESIGN.md at the root; build every screen from it and from Tessera tokens, never hex values.

## Native Claude Code levers

- **Speed and effort per node.** A mechanical node runs on a light model at low effort; a risky one on the strongest at high effort. `/fast` speeds up the session's model for long mechanical stretches; turn it off for planning.
- **Risk "two" steps get an extra review.** Before marking done a node whose risk is two (money, auth, data, anything irreversible), suggest `/ultrareview` on its branch in addition to the ambiflex-reviewer, and record its findings as evidence.
- **Release lessons go to auto memory.** When a release ships or fails, save one or two lessons (what slowed it, what broke) to memory, so the next release plan starts from them.
- **Checkpoints.** Before a risky edit on a node, say that `/rewind` can return to this point; after a failed attempt, prefer rewinding over patching a broken state.
- **Auto mode.** Auto mode runs on the native `/goal`: its evaluator decides when the tree's open nodes are all done, validated or waiting on the user.
