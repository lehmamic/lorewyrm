using DmTool.Application.Compendium;

namespace DmTool.Application.Tests.Compendium;

public sealed class ContentPackWriteLockTests
{
    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task OnlyTheCodeThatTookTheLockHoldsIt()
    {
        var writeLock = new ContentPackWriteLock();
        var taken = new TaskCompletionSource();
        var finish = new TaskCompletionSource();
        var writer = WriteAsync();
        await taken.Task;

        Assert.False(writeLock.IsHeldByCaller);
        finish.SetResult();
        await writer;
        Assert.False(writeLock.IsHeldByCaller);

        async Task WriteAsync()
        {
            using (await writeLock.AcquireAsync(Token))
            {
                Assert.True(writeLock.IsHeldByCaller);
                taken.SetResult();
                await finish.Task;
                Assert.True(await IsHeldInsideAsync());
            }

            Assert.False(writeLock.IsHeldByCaller);
        }

        async Task<bool> IsHeldInsideAsync()
        {
            await Task.Yield();
            return writeLock.IsHeldByCaller;
        }
    }
}
