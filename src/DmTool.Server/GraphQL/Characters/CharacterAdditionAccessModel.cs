namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterAdditionAccess")]
public enum CharacterAdditionAccessModel
{
    [GraphQLDescription("The viewer changes no addition.")]
    None,

    [GraphQLDescription("The viewer adds the kinds with ownerMayAdd and removes what the game master did not add.")]
    OwnEntries,

    [GraphQLDescription("The viewer adds every kind and removes every addition.")]
    All,
}
