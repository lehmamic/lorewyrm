using DmTool.Application.Sessions.Logs;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Sessions;

[GraphQLName("SessionLogAuthor")]
public sealed record SessionLogAuthorModel([property: ID("User")] UserId UserId, string? DisplayName, bool IsViewer)
{
    public static SessionLogAuthorModel From(SessionLogAuthorResponse author) =>
        new(Domain.Users.UserId.From(author.UserId), author.DisplayName, author.IsViewer);
}
