namespace DmTool.Server.GraphQL.Characters;

public sealed record DetailChangeInput(
    [property: GraphQLDescription("Id of a text field with a section in the creation workflow of the rule system.")] string FieldId,
    [property: GraphQLDescription("The new text. Without it, empty or only white space, the field is removed.")] string? Text);
