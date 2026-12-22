# ADR-015: Scene transitions on the source scene

## Context

Scenes of a campaign form a graph: a scene leads to other scenes, each with a short condition. Transitions may cross
plots, and scenes without a plot or without transitions are valid. The graph is edited in the scene and in the plot, and
the import brings it along. Articles already have generic references (`field` plus target), but these hold one target per
field and no text.

## Decision

We will store transitions as an ordered list on the source scene, as part of the `Article` aggregate.

- A transition is a target and an optional condition of at most 300 characters. A scene has at most 50, one per target,
  none to itself, and only to scenes of the same campaign.
- "Comes from" and the graph are derived: `Campaign.sceneTransitions` returns all links of a campaign in one query.
- The list is always replaced as a whole, through `setSceneTransitions` (graph, import, MCP) or together with the other
  fields through `updateArticle`, where a missing list means "unchanged".
- Links to a deleted scene are hidden, not removed, so undoing the delete brings them back. A scene that changes its
  category loses its transitions.
- The graph lives behind its own entry point `@lorewyrm/design-system/flow-graph` and is loaded on demand. React Flow
  draws and pans, dagre computes the layout. Arrows and conditions follow the points dagre computed for them, so
  several branches from one scene do not cover each other.

## Status

Accepted

## Consequences

- Every change touches one document; no transaction and no separate collection is needed.
- Two people who edit the transitions of the same scene at the same time overwrite each other; the last one wins, as with
  the other fields of an article.
- States such as "clue found" do not fit into the text of a condition. They would need their own field later.
- Node positions are not stored. Moving nodes by hand would need a place for them per plot.
