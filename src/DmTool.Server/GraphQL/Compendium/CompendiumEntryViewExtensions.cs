using HotChocolate.CostAnalysis.Types;

namespace DmTool.Server.GraphQL.Compendium;

[ExtendObjectType<CompendiumEntryModel>]
internal static partial class CompendiumEntryViewExtensions
{
    [Cost(0)]
    [GraphQLDescription(
        "How to show the data of the entry (JSON, EntryView of the plugin API), from the rule plugin of the campaign the entry was read in, "
        + "else from the latest plugin of the system. Null for a locked entry and for a type without a view.")]
    public static async Task<string?> GetViewAsync(
        [Parent] CompendiumEntryModel entry, IEntryViewsDataLoader views, CancellationToken cancellationToken) =>
        entry.Restricted
            ? null
            : (await views.LoadAsync(new EntryViewsKey(entry.SystemId, entry.CampaignId), cancellationToken))
                ?.ByType.GetValueOrDefault(entry.Type);

    [Cost(0)]
    [GraphQLDescription(
        "What the rule plugin calls the type of the entry (JSON, EntryTypeDefinition of the plugin API), from the rule plugin of the "
        + "campaign the entry was read in, else from the latest plugin of the system. Also for a locked entry. Null when the plugin does "
        + "not name the type.")]
    public static async Task<string?> GetTypeDefinitionAsync(
        [Parent] CompendiumEntryModel entry, IEntryViewsDataLoader views, CancellationToken cancellationToken) =>
        (await views.LoadAsync(new EntryViewsKey(entry.SystemId, entry.CampaignId), cancellationToken))
            ?.TypeDefinitions.GetValueOrDefault(entry.Type);

    [Cost(0)]
    [GraphQLDescription(
        "The theme for showing the entry (JSON, Theme of the plugin API), from the rule plugin of the campaign the entry was read in, "
        + "else from the latest plugin of the system. Null for a locked entry and for a plugin without a theme.")]
    public static async Task<string?> GetThemeAsync(
        [Parent] CompendiumEntryModel entry, IEntryViewsDataLoader views, CancellationToken cancellationToken) =>
        entry.Restricted
            ? null
            : (await views.LoadAsync(new EntryViewsKey(entry.SystemId, entry.CampaignId), cancellationToken))?.Theme;
}
