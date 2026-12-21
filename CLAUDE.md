# CLAUDE.md

Meeting room booking interface built with React and TypeScript.

The user makes the decisions. Claude proposes options and implements what was agreed.

## Workflow

- Work in stages. For each stage:
  1. Propose a short plan.
  2. Wait for the user's approval.
  3. Implement it.
  4. Run type check, lint and tests.
  5. Show the user the results.
- Do not commit or start the next stage until the user approves the current one.
- Make one commit per approved stage, using Conventional Commits.
- Never push or deploy without the user's explicit approval.

## Decisions

- Do not add dependencies without the user's approval.
- Ask when a requirement is ambiguous instead of guessing.

## AI chat history

- The AI chat history is a required deliverable. When the user asks, generate
  `docs/ai-chat.md` from this session's log: every user prompt verbatim and all of
  Claude's text replies, in order, with local date and time.
- Leave out tool calls, secrets and personal data.
- Do not rewrite, shorten or skip messages.

## Language

- Code, comments and commit messages: English.
- UI text and README: Russian.
