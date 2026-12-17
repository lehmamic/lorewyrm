using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed record ParsedContentPack(
    ContentPack Pack,
    IReadOnlyList<CompendiumEntry> Entries,
    IReadOnlyDictionary<Domain.Images.ImageId, StoredImage> Images);
