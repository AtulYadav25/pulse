# My experience with Code0

## How I work, and how Code0 fit in

As a cautious developer, I always follow **spec- and plan-driven development** with my coding
agent: first a spec, then a plan, then small tasks, and only then code.

Code0 is feature-rich, and it improved this same approach for me. I spent less effort guiding the
agent to do my work the way I want it done.

## What helped

- **Specs and plans.** Code0 planned from the spec and broke each step down into tasks on its own.
  That was impressive. It waited for my approval before it started building.
- **The git tree.** When I built a risky feature that could break something, I needed to look at
  my previous commits on different branches. Code0's git tree UI made that easy.
- **Bug finding.** Its agent found a real bug in my code before I pushed it (see
  [the tasks](code0-tasks.md)).

## What I did not find useful

**The functions and tree graph views.** They remind me of the Redux Chrome extension, which shows
how data flows. Here, it shows the same kind of flow, but for files and where they are imported.
It might help to understand a new codebase, but in my opinion that is not how I would learn a new
codebase.

## What I missed

- **Voice input (the one I wanted most).** There is no mic button to speak my prompt instead of
  typing it. I use this all the time in Claude Code, so in Code0 I had to type everything.
- **A context meter.** Claude Code shows a small circle under the chat with how full my context
  is. It tells me when to compact and how to proceed. Code0 does not have one.
- **Unsent messages get wiped.** If I write a chat message and switch to the Functions or Tasks
  section before sending it, the message is deleted. That really hurts.
- **No clickable file references.** The agent gives file paths only, so I have to search for the
  file and open it myself. Claude Code gives a link that opens the right file.
- **It runs my services on its own** at times, without me asking.
- **It commits before I approve.** Many times Code0 committed changes before I confirmed them,
  even when I told it not to commit until I approve. I had to interrupt it and revert the commit
  every time.

## Human in the loop

Even though most of the code was written with AI, I still reviewed every change myself: I read
the code, ran the tests, and tested the app by hand. AI speeds up the work, but a human in the
loop still matters.
