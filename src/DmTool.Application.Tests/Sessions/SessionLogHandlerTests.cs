using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Commands.AddSessionLog;
using DmTool.Application.Sessions.Commands.DeleteSessionLog;
using DmTool.Application.Sessions.Commands.RestoreSessionLog;
using DmTool.Application.Sessions.Commands.SetSessionLogRelease;
using DmTool.Application.Sessions.Commands.SetSessionLogSecretRelease;
using DmTool.Application.Sessions.Commands.UpdateSessionLog;
using DmTool.Application.Sessions.Logs;
using DmTool.Application.Sessions.Queries.ListSessionLogs;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Application.Tests.Sessions;

public sealed class SessionLogHandlerTests
{
    private readonly HandlerContext _context = new();
    private readonly InMemorySessionRepository _sessions = new();
    private readonly InMemorySessionLogRepository _logs = new();
    private readonly UserId _host;
    private readonly UserId _coHost;
    private readonly UserId _player;
    private readonly UserId _otherPlayer;
    private readonly Campaign _campaign;
    private readonly Session _session;

    public SessionLogHandlerTests()
    {
        _host = _context.SignedIn;
        _coHost = _context.Has(new UserFaker().Generate()).Id;
        _player = _context.Has(new UserFaker().Generate()).Id;
        _otherPlayer = _context.Has(new UserFaker().Generate()).Id;
        _campaign = CampaignFactory.Start(_context.Has(WorldFactory.Own(_host)), _host);
        _campaign = _context.Has(CampaignFactory.With(
            _campaign,
            CampaignMembers.StartedBy(_host)
                .With(_coHost, CampaignRole.GameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _session = _sessions.Seed(
            Session.Create(_campaign.Id, "Session 1", new LocalDateTime(2026, 12, 4, 19, 0), WorldFactory.CreatedAt));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private SessionLogAccess Access =>
        new(_sessions, new SessionAccess(_context.Campaigns), _context.Characters, _context.CurrentUser);

    private SessionLogResponses Responses =>
        new(_context.Users, _context.Characters, Access, _context.CurrentUser, _context.Policy);

    private SessionLogEditor Editor => new(_logs, Access, Responses, _context.Clock);

    [Fact]
    public async Task OnlyTheAuthorChangesALogEvenAmongGameMasters()
    {
        var log = await AddAsync(SessionLogKind.GameMaster, "Open", "Secret");

        _context.SignedIn = _coHost;
        var seen = Assert.Single(await ListAsync());
        Assert.Equal(("Secret", false), (seen.Secret, seen.ViewerCanEdit));
        foreach (var change in Changes(log.Id))
        {
            await Assert.ThrowsAsync<AccessDeniedException>(change);
        }

        _context.SignedIn = _player;
        foreach (var change in Changes(log.Id))
        {
            await Assert.ThrowsAsync<ResourceNotFoundException>(change);
        }

        MarkPlayed();
        foreach (var change in Changes(log.Id))
        {
            await Assert.ThrowsAsync<AccessDeniedException>(change);
        }
    }

    [Fact]
    public async Task PlayersReadTheLogAfterTheSessionAndTheSecretAfterItsRelease()
    {
        var log = await AddAsync(SessionLogKind.GameMaster, "Open", "Secret");
        _context.SignedIn = _player;
        Assert.Empty(await ListAsync());

        MarkPlayed();
        var seen = Assert.Single(await ListAsync());
        Assert.Equal(("Open", null, null, false), (seen.Text, seen.Secret, seen.IsSecretReleased, seen.ViewerCanEdit));

        _context.SignedIn = _host;
        Assert.True((await ReleaseSecretAsync(log.Id, true)).IsSecretReleased);
        _context.SignedIn = _player;
        Assert.Equal("Secret", Assert.Single(await ListAsync()).Secret);
    }

    [Fact]
    public async Task PlayersNeverSeeWhenAGameMasterLogChanged()
    {
        var log = await AddAsync(SessionLogKind.GameMaster, "Open", "Secret");
        Assert.NotNull((await UpdateAsync(log.Id, "Open", secret: "Other")).UpdatedAt);
        MarkPlayed();

        _context.SignedIn = _player;
        Assert.Null(Assert.Single(await ListAsync()).UpdatedAt);

        _context.SignedIn = _host;
        await ReleaseSecretAsync(log.Id, true);
        _context.SignedIn = _player;
        Assert.Null(Assert.Single(await ListAsync()).UpdatedAt);

        _context.SignedIn = _coHost;
        Assert.NotNull(Assert.Single(await ListAsync()).UpdatedAt);
    }

    [Fact]
    public async Task APlayerEntryIsPrivateUntilItsAuthorReleasesIt()
    {
        _context.SignedIn = _player;
        var entry = await AddAsync(SessionLogKind.Diary, "Dear diary");
        Assert.Equal((false, true, true), (entry.IsReleased, entry.ViewerCanEdit, entry.Author.IsViewer));

        foreach (var other in new[] { _host, _otherPlayer })
        {
            _context.SignedIn = other;
            Assert.Empty(await ListAsync());
            foreach (var change in Changes(entry.Id))
            {
                await Assert.ThrowsAsync<ResourceNotFoundException>(change);
            }
        }

        _context.SignedIn = _player;
        await ReleaseAsync(entry.Id, true);
        _context.SignedIn = _host;
        var seen = Assert.Single(await ListAsync());
        Assert.Equal(("Dear diary", null), (seen.Text, seen.Secret));
        await Assert.ThrowsAsync<AccessDeniedException>(() => ReleaseAsync(entry.Id, false));

        _context.SignedIn = _player;
        await ReleaseAsync(entry.Id, false);
        _context.SignedIn = _host;
        Assert.Empty(await ListAsync());
    }

    [Fact]
    public async Task TheKindsFollowTheRole()
    {
        await Assert.ThrowsAsync<AccessDeniedException>(() => AddAsync(SessionLogKind.Diary, "x"));

        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(() => AddAsync(SessionLogKind.GameMaster, "x"));

        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AddAsync(SessionLogKind.Diary, "x"));
        await Assert.ThrowsAsync<ResourceNotFoundException>(ListAsync);
    }

    [Fact]
    public async Task AFormerGameMasterNeitherReadsTheSecretNorChangesTheLog()
    {
        var log = await AddAsync(SessionLogKind.GameMaster, "Open", "Secret");
        _context.Has(CampaignFactory.With(
            _campaign, CampaignMembers.StartedBy(_coHost).With(_host, CampaignRole.Player)));

        var seen = Assert.Single(await ListAsync());

        Assert.Equal((null, null, false), (seen.Secret, seen.IsSecretReleased, seen.ViewerCanEdit));
        foreach (var change in Changes(log.Id))
        {
            await Assert.ThrowsAsync<AccessDeniedException>(change);
        }
    }

    [Fact]
    public async Task ADiaryBelongsToAnOwnCharacterOfTheCampaign()
    {
        var mine = await CharacterAsync(_player, "Mira", _campaign.Id);
        var foreign = await CharacterAsync(_otherPlayer, "Tarn", _campaign.Id);
        var elsewhere = await CharacterAsync(_player, "Ulm", CampaignId.New());
        _context.SignedIn = _player;

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddAsync(SessionLogKind.Diary, "x", characterId: foreign.Id));
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddAsync(SessionLogKind.Diary, "x", characterId: elsewhere.Id));
        var entry = await AddAsync(SessionLogKind.Diary, "x", characterId: mine.Id);
        Assert.Equal("Mira", entry.Character!.Name);

        mine.LeaveCampaign(WorldFactory.CreatedAt);
        Assert.Equal("Mira", (await UpdateAsync(entry.Id, "y", characterId: mine.Id)).Character!.Name);
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => UpdateAsync(entry.Id, "y", characterId: foreign.Id));
        Assert.Null((await UpdateAsync(entry.Id, "y")).Character);
    }

    [Fact]
    public async Task AnUpdateKeepsTheSecretUnlessItIsGiven()
    {
        var log = await AddAsync(SessionLogKind.GameMaster, "Open", "Secret");

        Assert.Equal("Secret", (await UpdateAsync(log.Id, "New")).Secret);
        Assert.Null((await UpdateAsync(log.Id, "New", secret: "")).Secret);
    }

    [Fact]
    public async Task AnAuthorDeletesAndRestoresAnEntry()
    {
        _context.SignedIn = _player;
        var entry = await AddAsync(SessionLogKind.Notes, "x");
        var id = SessionLogId.From(entry.Id);

        await DeleteAsync(entry.Id);
        Assert.Empty(await ListAsync());
        _context.SignedIn = _host;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => RestoreAsync(entry.Id));

        _context.SignedIn = _player;
        Assert.Equal(id.Value, (await RestoreAsync(entry.Id)).Id);
        Assert.Single(await ListAsync());
    }

    [Fact]
    public async Task ADeletedSessionHidesItsLogs()
    {
        var log = await AddAsync(SessionLogKind.GameMaster, "x");
        _session.Delete(WorldFactory.CreatedAt);
        _sessions.Seed(_session);

        await Assert.ThrowsAsync<ResourceNotFoundException>(ListAsync);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => UpdateAsync(log.Id, "y"));
    }

    private void MarkPlayed()
    {
        _session.MarkPlayed(WorldFactory.CreatedAt);
        _sessions.Seed(_session);
    }

    private Func<Task>[] Changes(Guid id) =>
    [
        () => UpdateAsync(id, "x"),
        () => ReleaseAsync(id, true),
        () => ReleaseSecretAsync(id, true),
        () => DeleteAsync(id),
        () => RestoreAsync(id),
    ];

    private async Task<Character> CharacterAsync(UserId owner, string name, CampaignId campaignId)
    {
        var character = CharacterFactory.InCampaign(campaignId, name);
        character.ChangeOwner(owner, WorldFactory.CreatedAt);
        await _context.Characters.AddAsync(character, Token);

        return character;
    }

    private async Task<SessionLogResponse> AddAsync(
        SessionLogKind kind, string text, string? secret = null, CharacterId? characterId = null) =>
        await new AddSessionLogCommandHandler(
                _logs, Access, Responses, _context.CurrentUser, _context.Policy, _context.Clock)
            .Handle(new AddSessionLogCommand(_session.Id, kind, text, secret, characterId), Token);

    private async Task<SessionLogResponse> UpdateAsync(
        Guid id, string text, string? secret = null, CharacterId? characterId = null) =>
        await new UpdateSessionLogCommandHandler(Editor, Access, _context.Policy)
            .Handle(new UpdateSessionLogCommand(SessionLogId.From(id), Kind: null, text, secret, characterId), Token);

    private async Task<SessionLogResponse> ReleaseAsync(Guid id, bool isReleased) =>
        await new SetSessionLogReleaseCommandHandler(Editor, _context.Policy)
            .Handle(new SetSessionLogReleaseCommand(SessionLogId.From(id), isReleased), Token);

    private async Task<SessionLogResponse> ReleaseSecretAsync(Guid id, bool isReleased) =>
        await new SetSessionLogSecretReleaseCommandHandler(Editor, _context.Policy)
            .Handle(new SetSessionLogSecretReleaseCommand(SessionLogId.From(id), isReleased), Token);

    private async Task DeleteAsync(Guid id) =>
        await new DeleteSessionLogCommandHandler(Editor, _context.Policy)
            .Handle(new DeleteSessionLogCommand(SessionLogId.From(id)), Token);

    private async Task<SessionLogResponse> RestoreAsync(Guid id) =>
        await new RestoreSessionLogCommandHandler(Editor, _context.Policy)
            .Handle(new RestoreSessionLogCommand(SessionLogId.From(id)), Token);

    private async Task<IReadOnlyList<SessionLogResponse>> ListAsync() =>
        await new ListSessionLogsQueryHandler(_logs, Access, Responses, _context.Policy)
            .Handle(new ListSessionLogsQuery(_session.Id), Token);
}
