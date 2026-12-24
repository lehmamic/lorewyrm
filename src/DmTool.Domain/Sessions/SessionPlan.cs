using DmTool.Domain.Articles;
using DmTool.Domain.Compendium;
using DmTool.Domain.Worlds;

namespace DmTool.Domain.Sessions;

public sealed class SessionPlan
{
    public const int MaxExpectedScenes = 30;
    public const int MaxPrepTasks = 50;
    public const int PrepTaskMaxLength = 300;

    public static readonly SessionPlan Empty = new(null, [], [], null);

    public SessionPlan(
        ArticleId? startSceneId,
        IReadOnlyList<ArticleId> expectedSceneIds,
        IReadOnlyList<PrepTask> prepTasks,
        WorldId? guestWorldId)
    {
        StartSceneId = startSceneId;
        ExpectedSceneIds = expectedSceneIds;
        PrepTasks = prepTasks;
        GuestWorldId = guestWorldId;
    }

    public ArticleId? StartSceneId { get; }

    public IReadOnlyList<ArticleId> ExpectedSceneIds { get; }

    public IReadOnlyList<PrepTask> PrepTasks { get; }

    public WorldId? GuestWorldId { get; }

    internal SessionPlan WithEntryReferences(EntryReferenceMap map) =>
        new(
            StartSceneId,
            ExpectedSceneIds,
            [
                .. PrepTasks.Select(task => task with
                {
                    Text = map($"plan.prepTasks.{task.Id.Value:N}", EntryReferenceForm.Markdown, task.Text, PrepTaskMaxLength),
                }),
            ],
            GuestWorldId);

    internal SessionPlan WithScenes(ArticleId? startSceneId, IReadOnlyList<ArticleId> expectedSceneIds)
    {
        if (expectedSceneIds.Count > MaxExpectedScenes)
        {
            throw new DomainException($"A session has at most {MaxExpectedScenes} expected scenes.");
        }

        return expectedSceneIds.Distinct().Count() == expectedSceneIds.Count
            ? new SessionPlan(startSceneId, [.. expectedSceneIds], PrepTasks, GuestWorldId)
            : throw new DomainException("A scene is expected only once in a session.");
    }

    internal SessionPlan WithPrepTasks(IReadOnlyList<PrepTask> tasks)
    {
        if (tasks.Count > MaxPrepTasks)
        {
            throw new DomainException($"A session has at most {MaxPrepTasks} prep tasks.");
        }

        if (tasks.Select(task => task.Id).Distinct().Count() != tasks.Count)
        {
            throw new DomainException("Every prep task is listed once.");
        }

        return new SessionPlan(
            StartSceneId,
            ExpectedSceneIds,
            [.. tasks.Select(task => task with { Text = Text.Required(task.Text, PrepTaskMaxLength, "text of a prep task") })],
            GuestWorldId);
    }

    internal SessionPlan WithGuestWorld(WorldId? guestWorldId) =>
        new(StartSceneId, ExpectedSceneIds, PrepTasks, guestWorldId);
}
