using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntrySourceDocument(string Source, SourceKind Kind, int? Page)
{
    public static EntrySourceDocument From(EntrySource source) => new(source.Source, source.Kind, source.Page);

    public EntrySource ToSource() => new(Source, Kind, Page);
}
