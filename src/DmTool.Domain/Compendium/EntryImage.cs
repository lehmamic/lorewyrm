using DmTool.Domain.Images;

namespace DmTool.Domain.Compendium;

public sealed record EntryImage(ImageId ImageId, LocalizedText? Alt, string? Credit);
