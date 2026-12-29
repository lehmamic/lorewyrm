using DmTool.Application.Compendium.Queries.ListSourceCredits;

namespace DmTool.Server.GraphQL.Compendium;

[GraphQLName("SourceCredit")]
public sealed record SourceCreditModel(
    string Name, string License, [property: GraphQLDescription("The attribution the license asks for, as Markdown.")] string? Attribution)
{
    public static SourceCreditModel From(SourceCreditResponse credit) => new(credit.Name, credit.License, credit.Attribution);
}
