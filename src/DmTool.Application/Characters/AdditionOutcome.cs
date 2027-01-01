namespace DmTool.Application.Characters;

// Twin of additionOutcome in additions.ts of the plugin API
internal sealed record AdditionOutcome(bool IsAdded, bool PaysCost, bool UsesItem);
