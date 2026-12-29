namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("ContentPackSource")]
public sealed record ContentPackSourceModel(
    [property: GraphQLType<NonNullType<IdType>>] string BookId,
    string Name);
