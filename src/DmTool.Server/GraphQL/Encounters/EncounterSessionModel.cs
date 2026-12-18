using DmTool.Application.Encounters;
using DmTool.Domain.Sessions;

namespace DmTool.Server.GraphQL.Encounters;

[GraphQLName("EncounterSession")]
public sealed record EncounterSessionModel([property: ID("Session")] SessionId SessionId, string Title)
{
    public static EncounterSessionModel From(EncounterLinkResponse session) =>
        new(Domain.Sessions.SessionId.From(session.Id), session.Name);
}
