namespace DmTool.Server.GraphQL.Characters;

public sealed record ChoiceChangeInput(
    [property: GraphQLDescription("Key of the choice in the choices of the character, such as create#watchword.")] string Key,
    [property: GraphQLDescription("JSON, ChoiceSelection of the plugin API. Without it, the choice is removed.")] string? Selection);
