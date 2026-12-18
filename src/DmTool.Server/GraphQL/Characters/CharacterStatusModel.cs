namespace DmTool.Server.GraphQL.Characters;

[GraphQLName("CharacterStatus")]
public enum CharacterStatusModel
{
    Draft,

    [GraphQLDeprecated("Replaced by ACTIVE, never returned.")]
    Ready,
    Active,
    Dead,
    Retired,
}
