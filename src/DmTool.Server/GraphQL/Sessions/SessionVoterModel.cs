using DmTool.Application.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionVoter")]
public sealed record SessionVoterModel([property: ID("User")] UserId UserId, string? DisplayName, bool IsViewer)
{
    public static SessionVoterModel From(SessionVoterResponse voter) =>
        new(Domain.Users.UserId.From(voter.UserId), voter.DisplayName, voter.IsViewer);
}
