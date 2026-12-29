using DmTool.Application.Compendium.Queries.ListSourceCredits;
using HotChocolate.CostAnalysis.Types;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<EntryCompletionModel>]
internal static partial class EntryCompletionExtensions
{
    [Cost(0)]
    [GraphQLDescription("The name, license and attribution of the source.")]
    public static async Task<SourceCreditModel?> GetCreditAsync(
        [Parent] EntryCompletionModel completion, ISourceCreditsDataLoader credits, CancellationToken cancellationToken) =>
        await credits.LoadAsync(
            new SourceCreditsKey(
                new SourceCreditKey(completion.SystemId, completion.PackId, completion.Source), completion.Locale),
            cancellationToken);
}
