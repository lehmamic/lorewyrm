namespace DmTool.Application.Cleanup;

public sealed record CleanupResponse(Guid? CleanupId, int Deleted, int Kept)
{
    internal static CleanupResponse Of(StartedCleanup cleanup, int deleted, int kept) =>
        new(deleted == 0 ? null : cleanup.Id.Value, deleted, kept);
}
