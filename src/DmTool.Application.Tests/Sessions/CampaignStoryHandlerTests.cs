using DmTool.Application.Authorization;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Logs;
using DmTool.Application.Sessions.Queries.ListCampaignStory;
using DmTool.Application.Sessions.Queries.ListStoryCharacters;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;

namespace DmTool.Application.Tests.Sessions;

public sealed class CampaignStoryHandlerTests
{
    private static readonly Instant Now = WorldFactory.CreatedAt;

    private readonly HandlerContext _context = new();
    private readonly InMemorySessionRepository _sessions = new();
    private readonly InMemorySessionLogRepository _logs = new();
    private readonly UserId _host;
    private readonly UserId _coHost;
    private readonly UserId _player;
    private readonly UserId _other;
    private readonly Campaign _campaign;
    private int _written;

    public CampaignStoryHandlerTests()
    {
        _host = _context.SignedIn;
        _coHost = _context.Has(new UserFaker().Generate()).Id;
        _player = _context.Has(new UserFaker().Generate()).Id;
        _other = _context.Has(new UserFaker().Generate()).Id;
        var campaign = CampaignFactory.Start(_context.Has(WorldFactory.Own(_host)), _host);
        _campaign = _context.Has(CampaignFactory.With(
            campaign,
            CampaignMembers.StartedBy(_host)
                .With(_coHost, CampaignRole.GameMaster)
                .With(_player, CampaignRole.Player)
                .With(_other, CampaignRole.Player)));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task SessionsAreSortedByDateWithUndatedOnesAsOldest()
    {
        Played("second", day: 8);
        Played("third", day: 9);
        Played("first", day: 1);
        Played("undated", day: null);

        Assert.Equal(["third", "second", "first", "undated"], Titles(await StoryAsync()));
        Assert.Equal(["undated", "first", "second", "third"], Titles(await StoryAsync(oldestFirst: true)));
    }

    [Fact]
    public async Task OnlyPlayedSessionsThatAreNotDeletedAreTold()
    {
        Played("played", day: 1);
        Seed("scheduled", 2, SessionStatus.Scheduled);
        Seed("draft", null, SessionStatus.Draft);
        var deleted = Played("deleted", day: 3);
        deleted.Delete(Now);
        _sessions.Seed(deleted);

        Assert.Equal(["played"], Titles(await StoryAsync()));
    }

    [Fact]
    public async Task TheLogOfTheGameMastersComesFirstAndEachGroupIsOldestFirst()
    {
        var session = Played("s", day: 1);
        await EntryAsync(session, "player early", _player, released: true);
        await LogAsync(session, "host early");
        await EntryAsync(session, "player late", _other, released: true);
        await LogAsync(session, "host late");
        _context.SignedIn = _player;

        Assert.Equal(["host early", "host late", "player early", "player late"], Texts(await StoryAsync()));
    }

    [Fact]
    public async Task EveryViewerReadsWhatTheSingleSessionShowsThem()
    {
        var session = Played("s", day: 1);
        await LogAsync(session, "open", "secret of the host");
        await LogAsync(session, null, "secret only");
        await EntryAsync(session, "private of player", _player, released: false);
        await EntryAsync(session, "private of other", _other, released: false);
        await EntryAsync(session, "released of other", _other, released: true);
        var deleted = await EntryAsync(session, "deleted", _player, released: true);
        deleted.Delete(Now);

        _context.SignedIn = _player;
        var ofPlayer = await StoryAsync();
        Assert.Equal(["open", "private of player", "released of other"], Texts(ofPlayer));
        Assert.All(Entries(ofPlayer), entry => Assert.Null(entry.Secret));
        Assert.All(Entries(ofPlayer), entry => Assert.Null(entry.IsSecretReleased));

        _context.SignedIn = _coHost;
        var ofGameMaster = await StoryAsync();
        Assert.Equal(["open", "", "released of other"], Texts(ofGameMaster));
        Assert.Equal(["secret of the host", "secret only", null], Entries(ofGameMaster).Select(entry => entry.Secret));
    }

    [Fact]
    public async Task AsPlayersAGameMasterReadsOnlyWhatTheWholeGroupReads()
    {
        var session = Played("s", day: 1);
        await LogAsync(session, "open", "hidden");
        await LogAsync(session, null, "secret only");
        var told = await LogAsync(session, "told", "told secret");
        told.SetSecretRelease(true, Now);
        await EntryAsync(session, "private of other", _other, released: false);
        await EntryAsync(session, "released of other", _other, released: true);

        var story = await StoryAsync(asPlayers: true);

        Assert.Equal(["open", "told", "released of other"], Texts(story));
        Assert.Equal([null, "told secret", null], Entries(story).Select(entry => entry.Secret));
        Assert.Equal([null, true, null], Entries(story).Select(entry => entry.IsSecretReleased));
    }

    [Fact]
    public async Task AsPlayersNotEvenOwnPrivateEntriesAreTold()
    {
        var session = Played("s", day: 1);
        await EntryAsync(session, "private", _player, released: false);
        _context.SignedIn = _player;

        Assert.Equal(["private"], Texts(await StoryAsync()));
        Assert.Empty(Entries(await StoryAsync(asPlayers: true)));
    }

    [Fact]
    public async Task ASessionWithOnlyHiddenEntriesLooksLikeAnEmptyOneAndAFilterDropsBoth()
    {
        var hidden = Played("hidden", day: 2);
        Played("empty", day: 1);
        await EntryAsync(hidden, "private", _other, released: false, kind: SessionLogKind.Notes);
        await LogAsync(hidden, null, "secret only");
        _context.SignedIn = _player;

        var story = await StoryAsync();
        Assert.Equal(["hidden", "empty"], Titles(story));
        Assert.All(story.Sessions, session => Assert.Empty(session.Entries));
        Assert.Empty((await StoryAsync(kind: SessionLogKind.Notes)).Sessions);
        Assert.Empty((await StoryAsync(kind: SessionLogKind.GameMaster)).Sessions);
    }

    [Fact]
    public async Task NoNextPageWhenOnlyHiddenMatchesFollow()
    {
        await EntryAsync(Played("readable", day: 2), "mine", _player, released: false);
        await EntryAsync(Played("hidden", day: 1), "private", _other, released: true, kind: SessionLogKind.Notes);
        await EntryAsync(Played("private", day: 0), "private", _other, released: false);
        _context.SignedIn = _player;

        var page = await StoryAsync(kind: SessionLogKind.Diary, limit: 1);

        Assert.Equal(["readable"], Titles(page));
        Assert.False(page.HasNextPage);
    }

    [Fact]
    public async Task PagingWithAFilterOverLongGapsLosesAndRepeatsNothing()
    {
        for (var index = 0; index < 180; index++)
        {
            var session = Played($"{index}", day: index);
            await EntryAsync(session, "x", _other, released: index % 37 == 0);
        }

        List<string> titles = [];
        var offset = 0;
        StoryPageResponse page;
        do
        {
            page = await StoryAsync(kind: SessionLogKind.Diary, offset: offset, limit: 2);
            titles.AddRange(Titles(page));
            offset = page.Sessions[^1].Position + 1;
        }
        while (page.HasNextPage);

        Assert.Equal(["148", "111", "74", "37", "0"], titles);
    }

    [Fact]
    public async Task WithoutAFilterOnlyTheLogsOfThePageAreLoaded()
    {
        for (var day = 0; day < 5; day++)
        {
            Played($"{day}", day);
        }

        var first = await StoryAsync(limit: 2);
        var last = await StoryAsync(offset: 4, limit: 2);

        Assert.Equal(["4", "3"], Titles(first));
        Assert.Equal(["0"], Titles(last));
        Assert.True(first.HasNextPage);
        Assert.False(last.HasNextPage);
        Assert.Equal([2, 1], _logs.LoadedBatches.Select(batch => batch.Count));
    }

    [Fact]
    public async Task ACharacterNarrowsToItsDiaries()
    {
        var mira = await CharacterAsync(_player, "Mira");
        var session = Played("with", day: 2);
        Played("without", day: 1);
        await EntryAsync(session, "of Mira", _player, released: true, character: mira);
        await EntryAsync(session, "of nobody", _player, released: true);

        var story = await StoryAsync(characterId: mira.Id);

        Assert.Equal(["with"], Titles(story));
        Assert.Equal(["of Mira"], Texts(story));
        Assert.Equal("Mira", Entries(story).Single().Character!.Name);
    }

    [Fact]
    public async Task CharactersAreThoseWithADiaryTheViewerMayRead()
    {
        var session = Played("s", day: 1);
        var mira = await CharacterAsync(_player, "mira");
        var bram = await CharacterAsync(_other, "Bram");
        var shy = await CharacterAsync(_other, "Shy");
        var later = await CharacterAsync(_other, "Later");
        await EntryAsync(session, "a", _player, released: false, character: mira);
        await EntryAsync(session, "b", _other, released: true, character: bram);
        await EntryAsync(session, "c", _other, released: false, character: shy);
        await EntryAsync(Seed("next", 2, SessionStatus.Scheduled), "d", _other, released: true, character: later);
        _context.SignedIn = _player;

        Assert.Equal(["Bram", "mira"], await CharactersAsync());
        Assert.Equal(["Bram"], await CharactersAsync(asPlayers: true));
    }

    [Fact]
    public async Task StrangersFindNothing()
    {
        _context.SignedIn = UserId.New();

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => StoryAsync());
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => CharactersAsync());
    }

    private static List<string> Titles(StoryPageResponse page) => [.. page.Sessions.Select(session => session.Title)];

    private static IEnumerable<SessionLogResponse> Entries(StoryPageResponse page) =>
        page.Sessions.SelectMany(session => session.Entries);

    private static List<string> Texts(StoryPageResponse page) => [.. Entries(page).Select(entry => entry.Text)];

    private Session Played(string title, int? day) => Seed(title, day, SessionStatus.Played);

    private Session Seed(string title, int? day, SessionStatus status) =>
        _sessions.Seed(new Session(
            SessionId.New(),
            _campaign.Id,
            title,
            status,
            day is { } days ? new LocalDate(2026, 1, 1).PlusDays(days).At(new LocalTime(19, 0)) : null,
            [],
            SessionPlan.Empty,
            Now,
            updatedAt: null,
            deletedAt: null));

    private async Task<SessionLog> LogAsync(Session session, string? text, string? secret = null) =>
        await AddAsync(SessionLog.Create(session, _host, SessionLogKind.GameMaster, text, secret, null, Next()));

    private async Task<SessionLog> EntryAsync(
        Session session,
        string text,
        UserId author,
        bool released,
        SessionLogKind kind = SessionLogKind.Diary,
        Character? character = null)
    {
        var entry = SessionLog.Create(session, author, kind, text, null, character?.Id, Next());
        entry.SetRelease(released, Now);

        return await AddAsync(entry);
    }

    private async Task<SessionLog> AddAsync(SessionLog log)
    {
        await _logs.AddAsync(log, Token);
        return log;
    }

    private Instant Next() => Now + Duration.FromMinutes(_written++);

    private async Task<Character> CharacterAsync(UserId owner, string name)
    {
        var character = Character.Start(
            _campaign.Id, owner, _campaign.RuleSystemId, "creation", "class", "{}", StateVersions.Current, Now);
        character.SaveDraft("class", "{}", name, Now);
        await _context.Characters.AddAsync(character, Token);
        return character;
    }

    private SessionLogAccess Access() =>
        new(_sessions, new SessionAccess(_context.Campaigns), _context.Characters, _context.CurrentUser);

    private async Task<StoryPageResponse> StoryAsync(
        bool oldestFirst = false,
        SessionLogKind? kind = null,
        CharacterId? characterId = null,
        bool asPlayers = false,
        int offset = 0,
        int limit = 10)
    {
        var access = Access();
        var responses = new SessionLogResponses(
            _context.Users, _context.Characters, access, _context.CurrentUser, _context.Policy);

        return await new ListCampaignStoryQueryHandler(
                _context.Campaigns, _sessions, _logs, access, responses, _context.Policy)
            .Handle(
                new ListCampaignStoryQuery(_campaign.Id, oldestFirst, kind, characterId, asPlayers, offset, limit), Token);
    }

    private async Task<IReadOnlyList<string>> CharactersAsync(bool asPlayers = false) =>
        [
            .. (await new ListStoryCharactersQueryHandler(
                    _context.Campaigns, _sessions, _logs, _context.Characters, Access(), _context.Policy)
                .Handle(new ListStoryCharactersQuery(_campaign.Id, asPlayers), Token))
            .Select(character => character.Name),
        ];
}
