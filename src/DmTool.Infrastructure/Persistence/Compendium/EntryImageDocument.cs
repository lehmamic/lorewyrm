using DmTool.Domain.Compendium;
using DmTool.Domain.Images;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record EntryImageDocument(Guid ImageId, Dictionary<string, string>? Alt, string? Credit)
{
    public static EntryImageDocument From(EntryImage image) =>
        new(image.ImageId.Value, LocalizedTexts.ToDocument(image.Alt), image.Credit);

    public EntryImage ToImage() => new(Domain.Images.ImageId.From(ImageId), LocalizedTexts.FromDocument(Alt), Credit);
}
