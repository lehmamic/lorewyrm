using DmTool.Application.Abstractions.Images;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Compendium.Commands.ImportContentPack;

internal sealed record ParsedContentPack(
    ContentPack Pack,
    IReadOnlyList<CompendiumEntry> Entries,
    IReadOnlyList<BookSection> Sections,
    IReadOnlyDictionary<Domain.Images.ImageId, StoredImage> Images,
    IReadOnlyList<string> HashesOfEveryDerivation);
