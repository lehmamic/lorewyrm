using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using NodaTime;

namespace DmTool.Testing;

public static class ContentPackFactory
{
    public const string Sample = "dnd-2024-sample";

    public static ContentPack Pack(
        string version, string id = Sample, Instant? importedAt = null, PackOrigin origin = PackOrigin.ContentPack) =>
        new(
            ContentPackId.From(id),
            RuleSystemCatalog.DnD2024,
            version,
            "en",
            ["en"],
            [new ContentSource(CompendiumEntryFactory.Book, SourceKind.Book, CompendiumEntryFactory.Text("Sample"), "proprietary", null)],
            "hash",
            1,
            importedAt ?? WorldFactory.CreatedAt,
            origin: origin);
}
