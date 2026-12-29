using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

// Twin of fixed-owned.ts of the app: what entries and additions already give of a list
internal static class FixedOwned
{
    public static async Task<IReadOnlyList<OwnedOption>> OfAsync(CharacterWorkflowContext context, JsonElement choice)
    {
        var from = PluginTexts.Field(choice, "from");
        if (PluginTexts.String(choice, "type") != "pick"
            || PluginTexts.Field(choice, "options") is not null
            || PluginTexts.Field(from, "types") is null)
        {
            return [];
        }

        var filter = new PluginEntryFilter(
            PluginTexts.Strings(from, "types"),
            PluginTexts.Field(from, "tags") is null ? null : PluginTexts.Strings(from, "tags"),
            PluginTexts.Field(from, "anyTags") is null ? null : PluginTexts.Strings(from, "anyTags"),
            Ids: null,
            ExceptIds: null);
        var role = PluginTexts.String(choice, "grantAs");
        var owned = new List<OwnedOption>();
        foreach (var traced in await CharacterTrace.OfAsync(context.State(), context.FindAsync))
        {
            if (traced.Entry is not { } entry
                || !filter.Matches(traced.Id, PluginTexts.String(entry, "type")!, PluginTexts.Strings(entry, "tags")))
            {
                continue;
            }

            // A key with # is a choice, an entry without it gives the option for good
            var granted = traced.Sources.FirstOrDefault(source =>
                source.From.Contains(':', StringComparison.Ordinal)
                && !source.From.Contains('#', StringComparison.Ordinal)
                && source.Role == role);
            var root = granted is null ? null : await context.FindAsync(granted.Root);
            var origin = root is { } found
                ? PluginTexts.Of(found, "name", context.Locale)
                : traced.Sources.Any(source => source.From == CharacterTrace.Added && source.Role == role)
                    ? context.AdditionOrigin(traced.Id)
                    : null;
            if (origin is not null)
            {
                owned.Add(new OwnedOption(traced.Id, origin, null, false));
            }
        }

        return owned;
    }
}
