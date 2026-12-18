using DmTool.Domain.Users;

namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterOwner")]
public sealed record CharacterOwnerModel([property: ID("User")] UserId UserId, string? DisplayName);
