using DmTool.Application.Users;

namespace DmTool.Server.GraphQL.Users;

[GraphQLName("User")]
public sealed record UserModel(
    [property: GraphQLType<NonNullType<IdType>>] string Id,
    string? DisplayName,
    string? Email,
    bool IsAdministrator)
{
    public static UserModel From(UserResponse user) => new(user.Id.ToString(), user.DisplayName, user.Email, user.IsAdministrator);
}
