using DmTool.Domain.Statblocks;

namespace DmTool.Server.GraphQL.RulePlugins;

[GraphQLDescription("An opponent: exactly one of entryId (compendium) and statblockId (own stat block).")]
public sealed record EncounterOpponentInput(
    string? EntryId,
    [property: ID("Statblock")] StatblockId? StatblockId,
    [property: DefaultValue(1)] int Quantity = 1);
