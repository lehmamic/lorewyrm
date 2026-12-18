using DmTool.Domain.Compendium;
using DmTool.Domain.Images;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal sealed record BookSectionImageDocument(string File, Guid ImageId)
{
    public static BookSectionImageDocument From(BookSectionImage image) => new(image.File, image.ImageId.Value);

    public BookSectionImage ToImage() => new(File, Domain.Images.ImageId.From(ImageId));
}
