# Tasks where I used Code0

I used Code0 mostly for **planning** and **bug finding**. I reviewed every result myself before
accepting it.

## 1. Project setup from a plan

At the start, the repository had only the project brief. I asked Code0 to read the brief and set
up the project. It did not start editing right away: it turned my request into a plan with tasks
(scaffold workspaces, `.gitignore`, ESLint and Prettier; then install, verify and make the first
commit) and waited for my approval. After building, it ran the install, lint, format and test
commands and reported the real output.

**Result:** the monorepo skeleton, commit `d78c8f9`.

## 2. Planning the backend in tasks

I planned my backend first. Code0 created a to-do list of tasks from the plan and marked each one
as completed when it was done. I used it to move in chunks: complete one task, review it, then
move on to the next.

This meant I had to guide the agent less, and each review was small and easy.

## 3. Bug finding

I used the Code0 agent to look for bugs while I was working on an open source contribution. It
found a medium-severity bug, which I fixed before I pushed the PR.

## 4. Risky changes with the git tree

The evaluator was the riskiest part of Pulse: it opens and resolves incidents and sends alerts,
so a mistake could create duplicate incidents or spam alerts. I built it on its own branch
(`evaluation-logic`), in small commits: the pure rule check, then the Incident model with a unique
index for open incidents, then the evaluator tick, then webhook alerts.

Code0's git tree view helped me compare that branch with my earlier commits on `main`, so I could
see what changed at each step before merging it.
