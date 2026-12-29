using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.ChangeSessionPath;
using DmTool.Application.Sessions.Commands.MarkSessionPlayed;
using DmTool.Application.Sessions.Commands.ReopenPlayedSession;
using DmTool.Domain.Articles;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Sessions;
using DmTool.Testing;
using Microsoft.Extensions.Logging.Abstractions;
using NodaTime;

namespace DmTool.Application.Tests.Sessions;

public sealed class PlayedSceneTests
{
    private readonly HandlerContext _context = new();
    private readonly Campaign _campaign;

    public PlayedSceneTests()
    {
        var world = _context.Has(WorldFactory.Own(_context.SignedIn));
        _campaign = _context.Has(CampaignFactory.Start(world, _context.SignedIn));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private SessionEditor Editor =>
        new(
            _context.Sessions,
            new SessionAccess(_context.Campaigns),
            new SessionResponses(
                _context.Users,
                _context.Articles,
                _context.Worlds,
                _context.OpponentNames,
                _context.Readers,
                _context.CurrentUser,
                _context.Policy),
            new SessionNotifier(
                new InMemoryNotificationRepository(),
                _context.CurrentUser,
                _context.Clock,
                NullLogger<SessionNotifier>.Instance),
            new PlayedScenes(_context.Articles, _context.Sessions),
            _context.CurrentUser,
            _context.Clock);

    [Fact]
    public async Task APlayedSessionMarksTheScenesOfItsPathAndReopeningTakesExactlyThoseBack()
    {
        var (tavern, crypt, elsewhere) = (Scene("Tavern"), Scene("Crypt"), Scene("Elsewhere"));
        var session = await SessionAsync(tavern, tavern, crypt);
        crypt.Delete(_context.Clock.GetCurrentInstant());
        var deletedAt = crypt.UpdatedAt;

        await PlayAsync(session);

        var playedAt = _context.Sessions.Stored(session).PlayedAt;
        Assert.NotNull(playedAt);
        Assert.Equal((playedAt, playedAt, null), (PlayedAt(tavern), PlayedAt(crypt), PlayedAt(elsewhere)));
        Assert.Equal((null, deletedAt), (tavern.UpdatedAt, crypt.UpdatedAt));

        await ReopenAsync(session);

        Assert.Equal((null, null), (PlayedAt(tavern), PlayedAt(crypt)));
        Assert.Null(tavern.UpdatedAt);
    }

    [Fact]
    public async Task AMarkByHandStaysWhenTheSessionIsReopened()
    {
        var tavern = Scene("Tavern");
        var before = _context.Clock.GetCurrentInstant();
        tavern.MarkPlayed(before);
        _context.Clock.Advance(Duration.FromHours(1));
        var session = await SessionAsync(tavern);

        await PlayAsync(session);
        await ReopenAsync(session);

        Assert.Equal(before, PlayedAt(tavern));
    }

    [Fact]
    public async Task ASharedSceneFallsBackToTheOtherSession()
    {
        var tavern = Scene("Tavern");
        var first = await SessionAsync(tavern);
        var second = await SessionAsync(tavern);
        await PlayAsync(first);
        var firstAt = PlayedAt(tavern);
        _context.Clock.Advance(Duration.FromDays(7));
        await PlayAsync(second);
        var secondAt = _context.Sessions.Stored(second).PlayedAt;
        Assert.Equal(firstAt, PlayedAt(tavern));

        await ReopenAsync(first);
        Assert.Equal(secondAt, PlayedAt(tavern));

        await ReopenAsync(second);
        Assert.Null(PlayedAt(tavern));
    }

    [Fact]
    public async Task AChangedPathOfAPlayedSessionMovesTheMarks()
    {
        var (kept, removed, added) = (Scene("Kept"), Scene("Removed"), Scene("Added"));
        var session = await SessionAsync(kept, removed);
        await PlayAsync(session);
        var playedAt = _context.Sessions.Stored(session).PlayedAt;
        kept.MarkUnplayed();
        _context.Clock.Advance(Duration.FromHours(1));
        var path = _context.Sessions.Stored(session).Run.Value.Path;

        await PathAsync(session, new PathStepData(path[0].Id, kept.Id, null), new PathStepData(null, added.Id, null));

        Assert.Equal((null, null, playedAt), (PlayedAt(kept), PlayedAt(removed), PlayedAt(added)));
        Assert.Equal((null, null), (removed.UpdatedAt, added.UpdatedAt));
    }

    [Fact]
    public async Task TheStartSceneCountsUntilAnotherSceneIsEntered()
    {
        var (gate, tavern) = (Scene("Gate"), Scene("Tavern"));
        var session = await SessionAsync();
        _context.Sessions.Seed(StartingIn(_context.Sessions.Stored(session), gate));

        await PlayAsync(session);
        Assert.Equal(_context.Sessions.Stored(session).PlayedAt, PlayedAt(gate));

        await PathAsync(session, new PathStepData(null, tavern.Id, null));
        Assert.Equal((null, _context.Sessions.Stored(session).PlayedAt), (PlayedAt(gate), PlayedAt(tavern)));

        await ReopenAsync(session);
        Assert.Null(PlayedAt(tavern));
    }

    [Fact]
    public async Task ThePathOfASessionThatIsNotPlayedMarksNothing()
    {
        var tavern = Scene("Tavern");

        await SessionAsync(tavern);

        Assert.Null(PlayedAt(tavern));
    }

    [Fact]
    public async Task ARequestAbortedOnceTheSessionIsSavedStillTakesTheMarksBack()
    {
        var tavern = Scene("Tavern");
        var session = await SessionAsync(tavern);
        await PlayAsync(session);
        using var request = new CancellationTokenSource();
        _context.Sessions.AfterUpdate = request.Cancel;

        await new ReopenPlayedSessionCommandHandler(Editor, _context.Policy)
            .Handle(new ReopenPlayedSessionCommand(session), request.Token);

        Assert.True(request.IsCancellationRequested);
        Assert.Null(PlayedAt(tavern));
    }

    [Fact]
    public async Task ACompetingChangeOfTheSceneIsRetried()
    {
        var tavern = Scene("Tavern");
        var session = await SessionAsync(tavern);
        _context.Articles.CompetingChange = article => article.MarkUnplayed();

        await PlayAsync(session);

        Assert.Null(_context.Articles.CompetingChange);
        Assert.Equal(_context.Sessions.Stored(session).PlayedAt, PlayedAt(tavern));
    }

    private static Instant? PlayedAt(Article article) => article.Played.Value.PlayedAt;

    private Article Scene(string name) =>
        _context.Articles.Seed(ArticleFactory.InCampaign(_campaign, name, ArticleCategory.Scene));

    private static Session StartingIn(Session session, Article scene)
    {
        session.ChangeScenes(scene.Id, [], WorldFactory.CreatedAt);
        return session;
    }

    private async Task<SessionId> SessionAsync(params Article[] path)
    {
        var date = new LocalDateTime(2026, 12, 4, 19, 0);
        var session = _context.Sessions.Seed(Session.Create(_campaign.Id, "Session", date, WorldFactory.CreatedAt));
        await PathAsync(session.Id, [.. path.Select(scene => new PathStepData(null, scene.Id, null))]);

        return session.Id;
    }

    private async Task PathAsync(SessionId id, params PathStepData[] steps) =>
        await new ChangeSessionPathCommandHandler(Editor, _context.Sessions, _context.Articles, _context.Policy)
            .Handle(new ChangeSessionPathCommand(id, steps), Token);

    private async Task PlayAsync(SessionId id) =>
        await new MarkSessionPlayedCommandHandler(Editor, _context.Policy)
            .Handle(new MarkSessionPlayedCommand(id), Token);

    private async Task ReopenAsync(SessionId id) =>
        await new ReopenPlayedSessionCommandHandler(Editor, _context.Policy)
            .Handle(new ReopenPlayedSessionCommand(id), Token);
}
