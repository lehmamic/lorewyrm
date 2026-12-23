namespace DmTool.Application.Compendium;

public sealed class ContentPackWriteLock
{
    private readonly SemaphoreSlim _oneAtATime = new(1, 1);

    internal async Task<IDisposable> AcquireAsync(CancellationToken cancellationToken)
    {
        await _oneAtATime.WaitAsync(cancellationToken);
        return new Held(_oneAtATime);
    }

    private sealed class Held(SemaphoreSlim semaphore) : IDisposable
    {
        public void Dispose() => semaphore.Release();
    }
}
