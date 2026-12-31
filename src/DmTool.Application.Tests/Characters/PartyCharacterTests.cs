using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.ListCampaignCharacters;
using DmTool.Application.Characters.Queries.ListCharacterAvatars;
using DmTool.Application.Links;
using DmTool.Application.Links.Queries.ListCampaignLinkTargets;
using DmTool.Domain.Articles;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using DmTool.Testing;
using NodaTime;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class PartyCharacterTests
{
    private const string Finished = """{"level":3}""";

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _owner = UserId.New();
    private readonly UserId _fellow = UserId.New();
    private readonly UserId _stranger = UserId.New();
    private readonly Campaign _campaign;
    private readonly Campaign _elsewhere;

    public PartyCharacterTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_owner, CampaignRole.Player).With(_fellow, CampaignRole.Player)));
        _elsewhere = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _stranger, "Second Table"),
            CampaignMembers.StartedBy(_stranger).With(_owner, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0"));
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private Instant Now => _context.Clock.GetCurrentInstant();

    [Fact]
    public async Task EveryPlayerSeesThePartyWithTheOwnCharactersFirst()
    {
        var theirs = Seed(_owner);
        _context.Clock.Advance(Duration.FromMinutes(1));
        var own = Seed(_fellow);

        Assert.Equal([(own.Id.Value, true, true), (theirs.Id.Value, false, false)], await ListAsync(_fellow));
        Assert.Equal([(theirs.Id.Value, true, true), (own.Id.Value, false, false)], await ListAsync(_owner));
        Assert.Equal([(theirs.Id.Value, false, true), (own.Id.Value, false, true)], await ListAsync(_gameMaster));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ListAsync(_stranger));
    }

    [Theory]
    [InlineData(CharacterStatus.Active)]
    [InlineData(CharacterStatus.Dead)]
    [InlineData(CharacterStatus.Retired)]
    public async Task AFinishedCharacterIsReadWhateverBecameOfIt(CharacterStatus status)
    {
        var character = Seed(_owner);
        character.ChangeStatus(status, Now);

        var seen = await GetAsync(character, _fellow);

        Assert.Equal(
            (status, Finished, false, CharacterAdditionAccess.None),
            (seen.Status, seen.State, seen.ViewerCanEdit, seen.ViewerAdditionAccess));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character, _stranger));
    }

    [Fact]
    public async Task ADraftIsReadByTheOwnerAndTheGameMasterOnly()
    {
        var draft = Character.Start(
            _campaign.Id, _owner, _campaign.RuleSystemId, "creation", "class", "{}", StateVersions.Current, Now);
        Add(draft);

        Assert.NotNull((await GetAsync(draft, _owner)).Draft);
        Assert.NotNull((await GetAsync(draft, _gameMaster)).Draft);
        await AssertHiddenFromFellowAsync(draft);
    }

    [Fact]
    public async Task AnOngoingLevelUpStaysPrivateAndTheFinishedLevelIsShown()
    {
        var character = Seed(_owner);
        character.StartWorkflow("level-up", "class", """{"level":4}""", Now);

        var seen = await GetAsync(character, _fellow);

        Assert.Equal((null, Finished, 3), (seen.Draft, seen.State, seen.Level));
        Assert.NotNull((await GetAsync(character, _owner)).Draft);
        Assert.NotNull((await GetAsync(character, _gameMaster)).Draft);
    }

    [Fact]
    public async Task TheNotesOfThePlayerGoToTheOwnerAndTheGameMasterOnly()
    {
        var character = Seed(_owner);
        character.ChangePlay("""{"used":{"hp":4},"notes":"I am the heir.","noteGroups":{"bonds":"My brother lives."}}""", Now);

        Assert.Equal("""{"used":{"hp":4}}""", (await GetAsync(character, _fellow)).Play);
        foreach (var user in new[] { _owner, _gameMaster })
        {
            var play = (await GetAsync(character, user)).Play;
            Assert.Contains("I am the heir.", play, StringComparison.Ordinal);
            Assert.Contains("My brother lives.", play, StringComparison.Ordinal);
        }
    }

    [Fact]
    public async Task ACharacterWithoutAPlayerAndTheSheetOfAnNpcAreForTheGameMaster()
    {
        var nobodys = Character.StartForCampaign(
            _campaign.Id, null, _campaign.RuleSystemId, "creation", "class", Finished, StateVersions.Current, Now);
        nobodys.SaveDraft("class", Finished, "Nessa", Now);
        nobodys.CompleteWorkflow(Now);
        Add(nobodys);
        var npc = Character.StartForNpc(
            ArticleId.New(), _campaign.Id, _campaign.RuleSystemId, "Captain Vex", "creation", "class", Finished,
            StateVersions.Current, Now);
        npc.CompleteWorkflow(Now);
        Add(npc);

        foreach (var character in new[] { nobodys, npc })
        {
            await AssertHiddenFromFellowAsync(character);
            Assert.True((await GetAsync(character, _gameMaster)).ViewerCanEdit);
        }
    }

    [Fact]
    public async Task OtherCampaignsAreShownToTheirMembersOnly()
    {
        var character = Seed(_owner, _elsewhere);
        character.AssignTo(_campaign.Id, _campaign.RuleSystemId, 1, Now);

        Assert.Equal([_campaign.Name], await CampaignsAsync());

        _context.Has(CampaignFactory.With(_elsewhere, _elsewhere.Members.With(_fellow, CampaignRole.Player)));
        Assert.Equal([_elsewhere.Name, _campaign.Name], await CampaignsAsync());

        async Task<IEnumerable<string?>> CampaignsAsync() =>
            (await GetAsync(character, _fellow)).Assignments.Select(assignment => assignment.Campaign.Name);
    }

    [Fact]
    public async Task TheAccessEndsWhenTheCharacterLeavesTheCampaign()
    {
        var character = Seed(_owner);
        Assert.NotNull(await GetAsync(character, _fellow));

        character.LeaveCampaign(Now);

        await AssertHiddenFromFellowAsync(character);
    }

    [Fact]
    public async Task TheAccessEndsWhenTheViewerLeavesTheCampaign()
    {
        var character = Seed(_owner);
        _context.Has(CampaignFactory.With(_campaign, _campaign.Members.Without(_fellow)));

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character, _fellow));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ListAsync(_fellow));
    }

    [Fact]
    public async Task ADeletedCharacterIsGoneForTheParty()
    {
        var character = Seed(_owner);
        character.Delete(Now);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character, _fellow));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => EditAsync(character, _fellow));
    }

    [Fact]
    public async Task ChangingIsForTheOwnerAndTheGameMaster()
    {
        var character = Seed(_owner);

        await EditAsync(character, _owner);
        await EditAsync(character, _gameMaster);
        await Assert.ThrowsAsync<AccessDeniedException>(() => EditAsync(character, _fellow));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => EditAsync(character, _stranger));
    }

    private Character Seed(UserId owner, Campaign? campaign = null)
    {
        var target = campaign ?? _campaign;
        var character = Character.Start(
            target.Id, owner, target.RuleSystemId, "creation", "class", "{}", StateVersions.Current, Now);
        character.SaveDraft("class", Finished, "Mira", Now);
        character.CompleteWorkflow(Now);
        character.ChangeImages(new CharacterImages(ImageId.New(), null), Now);
        return Add(character);
    }

    private Character Add(Character character)
    {
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private async Task AssertHiddenFromFellowAsync(Character character)
    {
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character, _fellow));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => EditAsync(character, _fellow));
        Assert.Empty(await ListAsync(_fellow));
        Assert.Empty(await new ListCharacterAvatarsQueryHandler(
                _context.Characters, _context.Campaigns, _context.CharacterAccess, _context.Policy)
            .Handle(new ListCharacterAvatarsQuery([character.Id]), Token));
        Assert.DoesNotContain(
            await new ListCampaignLinkTargetsQueryHandler(
                    _context.Campaigns, _context.Articles, _context.Characters, _context.Statblocks, _context.Scopes,
                    _context.CharacterAccess, _context.Policy, _context.Readers)
                .Handle(new ListCampaignLinkTargetsQuery(_campaign.Id), Token),
            target => target.Kind == LinkTargetKind.Character);
    }

    private async Task<CharacterResponse> GetAsync(Character character, UserId viewer)
    {
        _context.SignedIn = viewer;
        return await new GetCharacterQueryHandler(
                _context.CharacterLoader(Substitute.For<IRuleEngine>()), _context.CharacterResponses, _context.Policy)
            .Handle(new GetCharacterQuery(character.Id), Token);
    }

    private async Task EditAsync(Character character, UserId viewer)
    {
        _context.SignedIn = viewer;
        await _context.CharacterAccess.AuthorizeEditAsync(character, _context.Policy, Token);
        await _context.CharacterLoader(Substitute.For<IRuleEngine>()).LoadForEditAsync(character.Id, _context.Policy, Token);
    }

    private async Task<IEnumerable<(Guid Id, bool IsOwner, bool CanEdit)>> ListAsync(UserId viewer)
    {
        _context.SignedIn = viewer;
        return (await new ListCampaignCharactersQueryHandler(
                    _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy)
                .Handle(new ListCampaignCharactersQuery(_campaign.Id), Token))
            .Select(character => (character.Id, character.ViewerIsOwner, character.ViewerCanEdit));
    }
}
