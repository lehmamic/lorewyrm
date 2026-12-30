namespace DmTool.Application.Compendium;

public sealed class ContentPackWriteLock
{
    private readonly SemaphoreSlim _oneAtATime = new(1, 1);
    private readonly AsyncLocal<Held?> _held = new();

    public bool IsHeldByCaller => _held.Value is { IsReleased: false };

    // Not async, because the caller would not see a value that an async method sets
    internal Task<IDisposable> AcquireAsync(CancellationToken cancellationToken)
    {
        var held = new Held(_oneAtATime);
        _held.Value = held;
        return held.WaitAsync(cancellationToken);
    }

    private sealed class Held(SemaphoreSlim semaphore) : IDisposable
    {
        public bool IsReleased { get; private set; }

        public async Task<IDisposable> WaitAsync(CancellationToken cancellationToken)
        {
            await semaphore.WaitAsync(cancellationToken);
            return this;
        }

        public void Dispose()
        {
            IsReleased = true;
            semaphore.Release();
        }
    }
}
