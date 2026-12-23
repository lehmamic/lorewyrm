using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record ContentSourceDocument(
    string Id,
    SourceKind Kind,
    Dictionary<string, string> Name,
    string License,
    string? Attribution,
    string? Published = null)
{
    public static ContentSourceDocument From(ContentSource source) =>
        new(
            source.Id, source.Kind, LocalizedTexts.ToDocument(source.Name)!, source.License, source.Attribution,
            source.Published?.Value);

    public ContentSource ToSource() =>
        new(
            Id,
            Kind,
            LocalizedTexts.FromDocument(Name)!,
            License,
            Attribution,
            Published is null ? null : PublicationDate.From(Published));
}
