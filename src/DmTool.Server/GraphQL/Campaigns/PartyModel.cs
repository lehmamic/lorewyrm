using DmTool.Application.Campaigns;

namespace DmTool.Server.GraphQL.Campaigns;

[GraphQLName("Party")]
public sealed record PartyModel(string? Name, IReadOnlyList<string> PlannedPlayers)
{
    public static PartyModel From(PartyResponse party) => new(party.Name, party.PlannedPlayers);
}
