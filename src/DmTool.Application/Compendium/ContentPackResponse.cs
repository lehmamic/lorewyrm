using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Application.Compendium;

public sealed record ContentPackSourceResponse(string BookId, string Name);

public sealed record ContentPackResponse(
    string Id,
    string RuleSystemName,
    string Version,
    IReadOnlyList<string> SourceNames,
    int EntryCount,
    bool IsFromPlugin,
    Instant? RetiredAt,
    IReadOnlyList<CompendiumTypeResponse> Types,
    Instant? CleanedUpAt,
    string SystemId,
    IReadOnlyList<string> Languages,
    Instant ImportedAt,
    IReadOnlyList<ContentPackSourceResponse> Sources)
{
    internal static ContentPackResponse From(ContentPack pack, InstalledRuleSystems systems, string locale, IReadOnlyList<CompendiumTypeResponse> types) =>
        new(
            pack.Id.Value,
            systems.NameIn(pack.SystemId, locale),
            pack.Version,
            [.. pack.Sources.Select(source => source.Name.Resolve(locale, pack.OriginalLanguage).Text)],
            pack.EntryCount,
            pack.Origin == PackOrigin.Plugin,
            pack.Retirement is { IsRetired: true } retirement ? retirement.RetiredAt : null,
            types,
            pack.Retirement?.CleanedUpAt,
            pack.SystemId.Value,
            pack.Languages,
            pack.ImportedAt,
            [
                .. pack.Sources.Select(source => new ContentPackSourceResponse(
                    BookId.Of(pack.SystemId, source.Id).Value, source.Name.Resolve(locale, pack.OriginalLanguage).Text)),
            ]);
}
