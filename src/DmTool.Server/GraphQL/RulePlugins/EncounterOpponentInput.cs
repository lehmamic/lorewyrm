namespace DmTool.Server.GraphQL.RulePlugins;

public sealed record EncounterOpponentInput(string EntryId, [property: DefaultValue(1)] int Quantity = 1);
