using DmTool.Application.Invitations;
using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Invitations;

[GraphQLName("KnownPerson")]
public sealed record KnownPersonModel([property: ID("User")] UserId UserId, string DisplayName)
{
    public static KnownPersonModel From(KnownPersonResponse person) =>
        new(Domain.Users.UserId.From(person.UserId), person.DisplayName);
}
