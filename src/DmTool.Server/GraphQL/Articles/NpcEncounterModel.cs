using DmTool.Application.Encounters;
using DmTool.Domain.Encounters;

namespace DmTool.Server.GraphQL.Articles;

[GraphQLName("NpcEncounter")]
public sealed record NpcEncounterModel([property: ID("Encounter")] EncounterId EncounterId, string Title)
{
    public static NpcEncounterModel From(EncounterLinkResponse encounter) =>
        new(Domain.Encounters.EncounterId.From(encounter.Id), encounter.Name);
}
