using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

internal static class OptionStatus
{
    public static OptionView Of(string id, OptionContext context)
    {
        var own = PluginTexts.Field(PluginTexts.Field(context.State, "options"), id);
        var isPicked = context.Picked.Contains(id);
        var statedList = context.IgnoresOwned ? null : PluginTexts.Field(context.State, "owned");
        var stated = statedList is { } list
            ? list.EnumerateArray()
                .Where(one => PluginTexts.String(one, "id") == id)
                .Select(one => new OwnedOption(
                    id,
                    PluginTexts.String(one, "origin"),
                    PluginTexts.String(one, "description"),
                    PluginTexts.Flag(one, "repeatable")))
                .FirstOrDefault()
            : null;
        var fixedOwn = statedList is null ? context.FixedOwned?.FirstOrDefault(one => one.Id == id) : null;
        var isTaken = stated is not null
            ? !stated.IsRepeatable
            : fixedOwn is not null && context.CanRetake?.Invoke(id) != true;
        var confirm = PluginTexts.Field(own, "confirm");

        // For a picked option it is what stands against another pick, the present one stays
        var blocked = isTaken ? Taken((stated ?? fixedOwn)!.Origin) : BrokenLimit(id, context);

        return new OptionView(
            isPicked ? null : blocked,
            PluginTexts.Flag(own, "recommended"),
            PluginTexts.String(own, "description") ?? stated?.Description,
            isPicked || confirm is null
                ? null
                : string.Join(" ", new[] { PluginTexts.String(confirm, "title"), PluginTexts.String(confirm, "description") }
                    .Where(text => text is not null)),
            context.AllowsRepeats && PluginTexts.Flag(own, "repeatable"),
            isPicked ? blocked : null);
    }

    private static string Taken(string? origin) =>
        origin is null ? "You already have this." : $"You already have this from {origin}.";

    private static string? BrokenLimit(string id, OptionContext context)
    {
        string[] next = [.. context.Picked.Where(other => context.Replaces?.Contains(other) != true), id];
        var broken = PluginTexts.Items(context.State, "limits")
            .Where(limit => PluginTexts.Strings(limit, "options").Contains(id) && IsBroken(limit, next, context.Kept))
            .OrderBy(limit => PluginTexts.Number(limit, "max") == 0 ? 0 : 1)
            .ToList();
        return broken.Count > 0 ? PluginTexts.String(broken[0], "reason") : null;
    }

    private static bool IsBroken(JsonElement limit, IReadOnlyList<string> picked, IReadOnlyList<string> kept)
    {
        var options = PluginTexts.Strings(limit, "options");
        var counted = picked.Where(options.Contains).ToList();
        return counted.Count > PluginTexts.Number(limit, "max")
               && !(PluginTexts.Flag(limit, "sparesKept") && IsWithin(counted, kept));
    }

    private static bool IsWithin(IReadOnlyList<string> ids, IReadOnlyList<string> pool)
    {
        var left = pool.ToList();
        return ids.All(left.Remove);
    }
}
