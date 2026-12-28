using System.Reflection;
using DmTool.Domain.Images;
using static DmTool.ArchitectureTests.SolutionArchitecture;

namespace DmTool.ArchitectureTests;

public sealed class UsedImageTests
{
    private static readonly string[] Known =
    [
        "Appearance.CoverImageId",
        "BookSection.Images",
        "BookSectionImage.ImageId",
        "Campaign.Appearance",
        "Character.Images",
        "CharacterImages.AvatarImageId",
        "CharacterImages.CoverImageId",
        "ContentPack.Sources",
        "ContentSource.Cover",
        "EntryImage.ImageId",
        "EntryLayer.Image",
        "EntryReading.Image",
        "World.Appearance",
    ];

    [Fact]
    public void EveryPlaceOfAnImageIsKnownToTheCleanup()
    {
        var properties = UseCases.OwnTypes(DomainAssembly)
            .SelectMany(type => type.GetProperties(
                BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.DeclaredOnly))
            .ToArray();
        var ids = properties.Where(property => Mentions(property.PropertyType, typeof(ImageId))).ToArray();
        var parts = ids.Select(property => property.DeclaringType!).Distinct().ToArray();
        string[] places =
        [
            .. ids.Concat(properties.Where(property => parts.Any(part => Mentions(property.PropertyType, part))))
                .Select(property => $"{property.DeclaringType!.Name}.{property.Name}")
                .Distinct()
                .Order(StringComparer.Ordinal),
        ];

        Assert.True(
            places.SequenceEqual(Known, StringComparer.Ordinal),
            "The cleanup deletes every image that MongoUsedImages does not find. Read a new place there, then change the list here. "
            + $"New: {string.Join(", ", places.Except(Known))}. Gone: {string.Join(", ", Known.Except(places))}.");
    }

    private static bool Mentions(Type type, Type wanted) =>
        type == wanted
        || (type.HasElementType && Mentions(type.GetElementType()!, wanted))
        || type.GetGenericArguments().Any(argument => Mentions(argument, wanted));
}
