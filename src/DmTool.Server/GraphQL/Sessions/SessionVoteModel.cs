using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionVote")]
public sealed record SessionVoteModel([property: ID("User")] UserId UserId, DateVote Vote)
{
    public static SessionVoteModel From(SessionVoteResponse vote) =>
        new(Domain.Users.UserId.From(vote.UserId), vote.Vote);
}
