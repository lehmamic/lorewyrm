using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Application.Cleanup;
using DmTool.Application.Cleanup.Queries.GetOrphanedImages;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using Microsoft.Extensions.Logging;
using NodaTime;
using NSubstitute;

namespace DmTool.Application.Tests.Cleanup;

public sealed class DeleteOrphanedImagesTests
{
    private readonly CleanupScenario _scenario = new();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private HandlerContext Context => _scenario.Context;

    [Fact]
    public async Task DeletesOnlyImagesThatNothingUsesAndLogsThem()
    {
        var orphan = await Upload(Duration.FromDays(2));
        var used = await Upload(Duration.FromDays(2));
        _scenario.Used.Add(used);

        Assert.Equal(new OrphanedImagesResponse(1, 3), await _scenario.CountImagesAsync());
        var cleanup = await _scenario.DeleteImagesAsync();

        Assert.Equal((1, 0), (cleanup.Deleted, cleanup.Kept));
        Assert.Equal(Context.Clock.Now + JournaledCleanup.Retention, Assert.Single(_scenario.Images.Deleted).Value);
        Assert.False(await _scenario.Images.ExistsAsync(orphan, Token));
        Assert.True(await _scenario.Images.ExistsAsync(used, Token));
        Assert.Equal(
            (LogLevel.Information,
                $"The image {orphan.Value} was deleted by {Context.SignedIn.Value} in the cleanup {cleanup.CleanupId}."),
            Assert.Single(_scenario.ImageLog.Entries));

        await _scenario.UndoAsync(cleanup.CleanupId);
        Assert.True(await _scenario.Images.ExistsAsync(orphan, Token));
    }

    [Fact]
    public async Task AFreshUploadOfAPersonIsNotYetAnOrphanButAnImageOfAPackIs()
    {
        await Upload(Duration.FromHours(23));
        var ofPack = await Upload(Duration.Zero, isOfPack: true);

        await _scenario.DeleteImagesAsync();

        Assert.Equal([ofPack], _scenario.Images.Deleted.Keys);
    }

    [Fact]
    public async Task AnImageThatSomebodyPicksDuringTheDeletionIsKept()
    {
        var picked = await Upload(Duration.FromDays(2));
        var orphan = await Upload(Duration.FromDays(2));
        _scenario.Images.AfterDelete = () => _scenario.Used.Add(picked);

        var cleanup = await _scenario.DeleteImagesAsync();

        Assert.Equal((1, 1), (cleanup.Deleted, cleanup.Kept));
        Assert.True(await _scenario.Images.ExistsAsync(picked, Token));
        Assert.False(await _scenario.Images.ExistsAsync(orphan, Token));
        Assert.Single(_scenario.ImageLog.Entries);
    }

    [Fact]
    public async Task AUsedImageThatABrokenOffDeletionLeftMarkedComesBack()
    {
        var picked = await Upload(Duration.FromDays(2));
        await _scenario.Images.DeleteAsync([picked], Context.Clock.Now, Token);
        _scenario.Used.Add(picked);

        await _scenario.DeleteImagesAsync();

        Assert.True(await _scenario.Images.ExistsAsync(picked, Token));
    }

    [Fact]
    public async Task NothingToDeleteLeavesNoTrace()
    {
        Assert.Equal(new CleanupResponse(null, 0, 0), await _scenario.DeleteImagesAsync());
        Assert.Empty(Context.CleanupJournal.Items);
    }

    [Fact]
    public async Task OnlyAdministratorsCountAndDeleteImages()
    {
        await Upload(Duration.FromDays(2));
        Context.CurrentUser.IsAdministrator.Returns(false);

        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.CountImagesAsync());
        await Assert.ThrowsAsync<AccessDeniedException>(() => _scenario.DeleteImagesAsync());
        Assert.Empty(_scenario.Images.Deleted);
    }

    private async Task<ImageId> Upload(Duration age, bool isOfPack = false)
    {
        var image = new StoredImage(
            ImageId.New(), "image/png", [1, 2, 3], isOfPack ? null : UserId.New(), Context.Clock.Now - age);
        await _scenario.Images.SaveAsync(image, Token);
        return image.Id;
    }
}
