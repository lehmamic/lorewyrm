using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal sealed class KnownRulesContent(string? version, Instant since)
{
    public string? Version { get; } = version;

    public Instant Since { get; } = since;

    public RecentTasks<CompendiumEntryId, CompendiumEntry?> Entries { get; } = new(1500);

    public RecentTasks<object, object?> Values { get; } = new(200);

    // The names of all entries that one set of books opens take several megabytes
    public RecentTasks<object, object?> LargeValues { get; } = new(16);
}
