# ADR-025: Let agents steer the app only through its commands

## Status

Accepted

## Context

At the table the agent should show things instead of describing them: open a stat block, go to the next turn, draft a text in the editor.
The app already has a registry of everything a person can do in the command bar. Some of these commands write data, and for that the agent
already has the data MCP with its permission checks. An app that moves on its own must give way to the person at once.

## Decision

We will let agents steer the app only through the command registry. Every command declares its effect, and an agent may run only commands
that show something or move the position in a running session.

## Consequences

- A new command is available to people and agents at once, without a tool of its own.
- A text that tries to instruct the agent can move the interface but not change data. "Next turn" is the one exception and can be undone.
- A command that declares the wrong effect opens a gap. The effect is mandatory, and a test lists it for the core commands.
- Any click or key press of the person outside the agent panel takes the control back.
