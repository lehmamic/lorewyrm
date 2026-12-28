using DmTool.Domain.Images;

namespace DmTool.Domain.Compendium;

public sealed record ContentSource(
    string Id,
    SourceKind Kind,
    LocalizedText Name,
    string License,
    string? Attribution,
    PublicationDate? Published = null,
    ImageId? Cover = null);
