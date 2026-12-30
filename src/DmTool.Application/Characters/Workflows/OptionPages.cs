using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

internal static class OptionPages
{
    private static readonly OptionView Open = new(null, false, null, null);

    public static OptionCandidate OfEntry(CharacterWorkflowContext context, JsonElement entry, bool isChosen, OptionView? view = null)
    {
        var id = entry.GetProperty("id").GetString()!;
        return new OptionCandidate(
            id,
            PluginTexts.Of(entry, "name", context.Locale) ?? id,
            PluginTexts.All(entry, "name"),
            isChosen,
            view ?? Open,
            entry);
    }

    public static async Task<WorkflowOptionPageResponse> CreateAsync(
        CharacterWorkflowContext context, IReadOnlyList<OptionCandidate> candidates, OptionPaging paging)
    {
        var matching = string.IsNullOrWhiteSpace(paging.Search)
            ? candidates
            : [.. candidates.Where(candidate => candidate.Names.Prepend(candidate.Name)
                .Any(name => name.Contains(paging.Search.Trim(), StringComparison.OrdinalIgnoreCase)))];
        var shown = matching.Skip(paging.Offset).Take(paging.Limit).ToList();
        var descriptions = await context.DescribeAsync(
            [.. shown.Where(candidate => candidate.Entry is not null && candidate.Option is null).Select(candidate => candidate.Id)]);

        var items = new List<WorkflowOptionResponse>(shown.Count);
        foreach (var candidate in shown)
        {
            items.Add(new WorkflowOptionResponse(
                candidate.Id,
                candidate.Name,
                PluginTexts.String(PluginTexts.Field(descriptions, candidate.Id), "subtitle"),
                candidate.View.Description ?? await TextOfAsync(context, candidate),
                candidate.IsChosen,
                candidate.View.IsAvailable,
                candidate.View.Reason,
                candidate.View.IsRecommended,
                candidate.View.Confirm,
                candidate.IsEquipped,
                candidate.Roll,
                candidate.Prices,
                candidate.View.IsRepeatable,
                candidate.View.IsRepeatable ? candidate.View.RepeatReason : null));
        }

        return new WorkflowOptionPageResponse(
            items, matching.Count, paging.Offset, paging.Offset + items.Count < matching.Count);
    }

    private static async Task<string?> TextOfAsync(CharacterWorkflowContext context, OptionCandidate candidate)
    {
        var own = candidate.Option is { } option ? ShortText.Of(option, context.Locale) : null;
        var described = own ?? (candidate.Entry is { } entry ? ShortText.Of(entry, context.Locale) : null);
        var gives = new List<string>();
        foreach (var grant in PluginTexts.Items(candidate.Option, "grants"))
        {
            switch (PluginTexts.String(grant, "type"))
            {
                case "entry":
                    var name = await context.NameOfAsync(PluginTexts.String(grant, "entry")!);
                    gives.Add(PluginTexts.Number(grant, "quantity") is > 1 and var quantity ? $"{name} x{quantity}" : name);
                    break;
                case "currency":
                    gives.Add($"{PluginTexts.Number(grant, "amount")} {PluginTexts.String(grant, "currency")}");
                    break;
            }
        }

        return gives.Count == 0
            ? described
            : string.Join(" ", new[] { described, $"Gives: {string.Join(", ", gives)}." }.Where(text => text is not null));
    }
}
