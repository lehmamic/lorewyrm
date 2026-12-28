using HotChocolate.CostAnalysis.Types;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<CompendiumEntryModel>]
internal static partial class CompendiumEntryRelationExtensions
{
    [Cost(0)]
    [GraphQLDescription(
        "What the entry belongs to, and then what belongs to it, as the entry views of the rule plugin declare it. "
        + "Entries of closed books are left out. Empty for a locked entry.")]
    public static async Task<IReadOnlyList<EntryRelationModel>> GetRelationsAsync(
        [Parent] CompendiumEntryModel entry, IEntryRelationsDataLoader relations, CancellationToken cancellationToken) =>
        entry.Restricted
            ? []
            : await relations.LoadAsync(
                new EntryRelationsKey(entry.Id, entry.Locale, entry.CampaignId, entry.Scope, entry.PreferredSource),
                cancellationToken) ?? [];
}
