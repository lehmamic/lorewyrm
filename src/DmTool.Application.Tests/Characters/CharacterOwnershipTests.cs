using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AssignCharacter;
using DmTool.Application.Characters.Commands.ChangeCharacterOwner;
using DmTool.Application.Characters.Commands.ChangeCharacterStatus;
using DmTool.Application.Characters.Commands.RemoveCharacterFromCampaign;
using DmTool.Application.Characters.Commands.SaveCharacterDraft;
using DmTool.Application.Characters.Commands.StartCampaignCharacter;
using DmTool.Application.Characters.Commands.StartOwnCharacter;
using DmTool.Application.Characters.Commands.TransferCharacter;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.GetCharacterRulePlugin;
using DmTool.Application.Characters.Queries.ListMyCharacters;
using DmTool.Application.Exceptions;
using DmTool.Application.RulePlugins;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterOwnershipTests
{
    private const string WorkflowPack =
        """
        {
          "entries": [],
          "workflows": [
            { "id": "rest", "kind": "rest", "label": { "en": "Rest" }, "steps": [
              { "id": "heal", "label": { "en": "Heal" }, "kind": "text" }
            ] },
            { "id": "creation", "kind": "create", "label": { "en": "Create" }, "steps": [
              { "id": "class", "label": { "en": "Class" }, "kind": "select-entry" }
            ] }
          ]
        }
        """;

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly UserId _targetGameMaster = UserId.New();
    private readonly UserId _stranger = UserId.New();
    private readonly Campaign _campaign;
    private readonly Campaign _target;

    public CharacterOwnershipTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _target = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _targetGameMaster, "Second Table"),
            CampaignMembers.StartedBy(_targetGameMaster).With(_player, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: WorkflowPack));
        _context.SignedIn = _player;
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task StartsAnOwnCharacterWithoutACampaign()
    {
        var character = await StartOwnAsync("dnd-2024");

        Assert.Equal(("creation", "app.name"), (character.Draft!.WorkflowId, character.Draft.StepId));
        Assert.Equal(1, ParseJson(character.Draft.State).GetProperty("level").GetInt32());
        Assert.Null(character.CurrentCampaign);
        Assert.True(character.ViewerIsOwner);
        Assert.Equal(character.Id, Assert.Single(await ListMineAsync()).Id);
    }

    [Theory]
    [InlineData("mausritter", typeof(DomainException))]
    [InlineData("nothing", typeof(DomainException))]
    public async Task AnOwnCharacterNeedsAnActiveRuleSystem(string system, Type exception) =>
        await Assert.ThrowsAsync(exception, () => StartOwnAsync(system));

    [Fact]
    public async Task StartsAnOwnCharacterOfASystemThatHasOnlyAnInstalledRelease()
    {
        _context.Has(PluginOf("chess", pack: WorkflowPack));

        var character = await StartOwnAsync("chess");

        Assert.Equal(("chess", "Chess"), (character.RuleSystem.Id, character.RuleSystem.Name));
    }

    [Fact]
    public async Task APrereleaseIsNotEnoughForAnOwnCharacter()
    {
        _context.Has(PluginOf("chess", "1.0.0-beta.1", pack: WorkflowPack));

        await Assert.ThrowsAsync<DomainException>(() => StartOwnAsync("chess"));
    }

    [Fact]
    public async Task MyCharactersAreOnlyMine()
    {
        var mine = Seed(_player, _campaign.Id);
        Seed(_otherPlayer, _campaign.Id);

        Assert.Equal([mine.Id.Value], (await ListMineAsync()).Select(character => character.Id));
    }

    [Fact]
    public async Task TheGameMasterCreatesForAMemberOrForNobody()
    {
        _context.SignedIn = _gameMaster;

        var given = await StartForAsync(_player);
        var open = await StartForAsync(null);

        Assert.Equal((_player.Value, false, true), (given.OwnerId, given.ViewerIsOwner, given.ViewerCanChangeOwner));
        Assert.Null(open.OwnerId);
        Assert.Equal(_campaign.Id.Value, open.CurrentCampaign!.Id);
        await Assert.ThrowsAsync<InvalidInputException>(() => StartForAsync(_stranger));
    }

    [Fact]
    public async Task OnlyTheGameMasterCreatesForOthers()
    {
        await Assert.ThrowsAsync<AccessDeniedException>(() => StartForAsync(_player));
        _context.SignedIn = _stranger;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => StartForAsync(null));
    }

    [Fact]
    public async Task AGameMasterHandsAnEmptyDraftToAPlayerWhoFinishesIt()
    {
        _context.SignedIn = _gameMaster;
        var shell = await StartForAsync(null);
        var id = CharacterId.From(shell.Id);
        await SaveDraftAsync(id, "app.name", shell.Draft!.State, "Mira");
        await ChangeOwnerAsync(id, _player);

        _context.SignedIn = _player;
        var mine = Assert.Single(await ListMineAsync());
        Assert.Equal(("Mira", "app.name"), (mine.Name, mine.Draft!.StepId));
        Assert.Equal("class", (await SaveDraftAsync(id, "class", shell.Draft.State, "Mira")).Draft!.StepId);

        _context.SignedIn = _otherPlayer;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => SaveDraftAsync(id, "class", shell.Draft.State, "Vex"));
    }

    [Fact]
    public async Task ACharacterWithoutAnOwnerIsVisibleToItsGameMastersOnly()
    {
        var character = Seed(null, _campaign.Id, forCampaign: true);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character));
        _context.SignedIn = _gameMaster;
        Assert.True((await GetAsync(character)).ViewerCanEdit);
    }

    [Fact]
    public async Task TheOwnerAndTheGameMasterChangeTheStatus()
    {
        var character = Seed(_player, _campaign.Id);

        Assert.Equal(CharacterStatus.Dead, (await ChangeStatusAsync(character, CharacterStatus.Dead)).Status);
        _context.SignedIn = _gameMaster;
        Assert.Equal(CharacterStatus.Active, (await ChangeStatusAsync(character, CharacterStatus.Active)).Status);
    }

    [Fact]
    public async Task ForOthersACharacterDoesNotExist()
    {
        var character = Seed(_player, _campaign.Id);

        foreach (var user in new[] { _targetGameMaster, _stranger })
        {
            _context.SignedIn = user;
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character));
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeStatusAsync(character, CharacterStatus.Dead));
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => AssignAsync(character, _target));
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => RemoveAsync(character));
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeOwnerAsync(character, user));
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => TransferAsync(character, _target));
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetPluginAsync(character));
            Assert.Empty(await ListMineAsync());
        }

        Assert.Single(_context.Characters.All);
        Assert.Equal((CharacterStatus.Active, _campaign.Id), (character.Status, character.CampaignId));
    }

    [Fact]
    public async Task AMoveTakesTheCharacterAwayFromTheFormerGameMaster()
    {
        var character = Seed(_player, _campaign.Id);

        var moved = await AssignAsync(character, _target);

        Assert.Equal("Second Table", moved.CurrentCampaign!.Name);
        Assert.Equal(["The Sunken Crown", "Second Table"], moved.Assignments.Select(assignment => assignment.Campaign.Name));
        _context.SignedIn = _gameMaster;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character));
    }

    [Fact]
    public async Task TheHistoryHidesForeignCampaignsFromAGameMaster()
    {
        var character = Seed(_player, _campaign.Id);
        await AssignAsync(character, _target);
        _context.SignedIn = _targetGameMaster;

        var seen = await GetAsync(character);

        Assert.Equal(["Second Table"], seen.Assignments.Select(assignment => assignment.Campaign.Name));
    }

    [Fact]
    public async Task OnlyTheOwnerAssignsAndOnlyToTheirCampaigns()
    {
        var character = Seed(_player, _campaign.Id);
        var foreign = _context.Has(CampaignFactory.Start(WorldFactory.Own(_stranger), _stranger));

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => AssignAsync(character, foreign));
        _context.SignedIn = _gameMaster;
        await Assert.ThrowsAsync<AccessDeniedException>(() => AssignAsync(character, _campaign));
    }

    [Fact]
    public async Task RefusesACampaignOfAnotherRuleSystem()
    {
        var character = Seed(_player, _campaign.Id);
        var other = _context.Has(CampaignFactory.With(
            _target, _target.Members, RuleSystemId.From("mausritter")));

        await Assert.ThrowsAsync<DomainException>(() => AssignAsync(character, other));
        await Assert.ThrowsAsync<DomainException>(() => TransferAsync(character, other));
    }

    [Fact]
    public async Task TheGameMasterTakesACharacterOutAndNoLongerSeesIt()
    {
        var character = Seed(_player, _campaign.Id);
        _context.SignedIn = _gameMaster;

        var removed = await RemoveAsync(character);

        Assert.False(removed.ViewerCanEdit);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(character));
        _context.SignedIn = _player;
        Assert.Null((await GetAsync(character)).CurrentCampaign);
    }

    [Fact]
    public async Task TheGameMasterHandsACharacterOver()
    {
        var character = Seed(null, _campaign.Id, forCampaign: true);
        _context.SignedIn = _gameMaster;

        await Assert.ThrowsAsync<InvalidInputException>(() => ChangeOwnerAsync(character, _stranger));
        Assert.Equal(_player.Value, (await ChangeOwnerAsync(character, _player)).OwnerId);

        _context.SignedIn = _player;
        Assert.Equal(character.Id.Value, Assert.Single(await ListMineAsync()).Id);
        await Assert.ThrowsAsync<AccessDeniedException>(() => ChangeOwnerAsync(character, _otherPlayer));

        _context.SignedIn = _gameMaster;
        Assert.Null((await ChangeOwnerAsync(character, null)).OwnerId);
    }

    [Fact]
    public async Task OnlyAGameMasterOfItsCampaignViewsACharacterAsGameMaster()
    {
        var played = Seed(_player, _campaign.Id);
        var alone = Seed(_gameMaster, campaign: null);

        _context.SignedIn = _player;
        Assert.False((await GetAsync(played)).ViewerIsGameMaster);
        _context.SignedIn = _gameMaster;
        Assert.True((await GetAsync(played)).ViewerIsGameMaster);
        Assert.False((await GetAsync(alone)).ViewerIsGameMaster);
    }

    [Fact]
    public async Task TheGameMasterCannotTakeAPlayersOwnCharacter()
    {
        var character = Seed(_player, _campaign.Id);
        _context.SignedIn = _gameMaster;

        Assert.False((await GetAsync(character)).ViewerCanChangeOwner);
        await Assert.ThrowsAsync<DomainException>(() => ChangeOwnerAsync(character, null));
    }

    [Fact]
    public async Task TheGameMasterCannotTakeACharacterThatPlayedElsewhere()
    {
        var character = Seed(_player, _campaign.Id, forCampaign: true);
        await AssignAsync(character, _target);
        await AssignAsync(character, _campaign);
        _context.SignedIn = _gameMaster;

        Assert.False((await GetAsync(character)).ViewerCanChangeOwner);
        await Assert.ThrowsAsync<DomainException>(() => ChangeOwnerAsync(character, _gameMaster));
        await Assert.ThrowsAsync<DomainException>(() => ChangeOwnerAsync(character, _otherPlayer));
    }

    [Fact]
    public async Task TheOwnerTransfersACopy()
    {
        var character = Seed(_player, _campaign.Id);

        var copy = await TransferAsync(character, _target);

        Assert.NotEqual(character.Id.Value, copy.Id);
        Assert.Equal((character.Id.Value, "The Sunken Crown"), (copy.Origin!.CharacterId, copy.Origin.Campaign.Name));
        Assert.Equal(_campaign.Id, character.CampaignId);
        _context.SignedIn = _targetGameMaster;
        Assert.Null((await GetAsync(CharacterId.From(copy.Id))).Origin);
    }

    [Fact]
    public async Task AGameMasterTransfersOnlyToCampaignsTheyLeadAndTheOwnerIsIn()
    {
        var character = Seed(_player, _campaign.Id);
        _context.SignedIn = _gameMaster;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => TransferAsync(character, _target));

        var joined = _context.Has(CampaignFactory.With(_target, _target.Members.With(_gameMaster, CampaignRole.Player)));
        await Assert.ThrowsAsync<AccessDeniedException>(() => TransferAsync(character, joined));

        var withoutPlayer = _context.Has(CampaignFactory.With(_target, CampaignMembers.StartedBy(_gameMaster)));
        await Assert.ThrowsAsync<InvalidInputException>(() => TransferAsync(character, withoutPlayer));

        var led = _context.Has(CampaignFactory.With(_target, _target.Members.With(_gameMaster, CampaignRole.GameMaster)));
        Assert.Equal(_player.Value, (await TransferAsync(character, led)).OwnerId);
    }

    [Fact]
    public async Task TheOwnerKeepsAccessAfterLeavingTheCampaign()
    {
        var character = Seed(_player, _campaign.Id);
        _context.Has(CampaignFactory.With(_campaign, _campaign.Members.Without(_player)));

        var seen = await GetAsync(character);

        Assert.Equal(("The Sunken Crown", false), (seen.CurrentCampaign!.Name, seen.CurrentCampaign.ViewerCanOpen));
        Assert.Equal("1.0.0", (await GetPluginAsync(character))!.Version);
    }

    [Fact]
    public async Task OnlyTheOwnerKeepsAccessWhenTheCampaignIsDeleted()
    {
        var character = Seed(_player, _campaign.Id);
        _campaign.Delete(_context.Clock.GetCurrentInstant());

        Assert.False((await GetAsync(character)).CurrentCampaign!.ViewerCanOpen);
        Assert.Equal(_target.Id.Value, (await AssignAsync(character, _target)).CurrentCampaign!.Id);

        var other = Seed(_player, _campaign.Id);
        _context.SignedIn = _gameMaster;
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(other));
    }

    [Fact]
    public async Task APurgedCampaignHasNoName()
    {
        var character = Seed(_player, CampaignId.New());

        Assert.Null(Assert.Single((await GetAsync(character)).Assignments).Campaign.Name);
    }

    [Fact]
    public async Task WithoutACampaignTheFormerMajorCountsUntilTheOwnerConfirms()
    {
        _context.Has(Plugin("2.0.0", pack: WorkflowPack));

        Assert.Equal("1.0.0", (await GetPluginAsync(Seed(_player, _campaign.Id)))!.Version);

        var (plugin, _, _, upgrade) = await ResolvePluginAsync(Seed(_player, null));
        Assert.Equal(("1.0.0", "1.0.0", "2.0.0"), (plugin!.Version, upgrade!.FromVersion, upgrade.ToVersion));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AClientGetsTheVersionItCanRunWithAndWithoutACampaign(bool inCampaign)
    {
        var character = Seed(_player, inCampaign ? _campaign.Id : null);
        _context.Has(Plugin("1.1.0", pack: WorkflowPack, api: "1.4"));

        var older = await ResolvePluginAsync(character, "1.3");
        var current = await ResolvePluginAsync(character, "1.4");
        var unsupported = await ResolvePluginAsync(character, "2.0");

        Assert.Equal(("1.0.0", false), (older.Plugin!.Version, older.NeedsClientUpdate));
        Assert.Equal(("1.1.0", false), (current.Plugin!.Version, current.NeedsClientUpdate));
        Assert.Null(unsupported.Plugin);
        Assert.True(unsupported.NeedsClientUpdate);
    }

    [Theory]
    [InlineData(null, true)]
    [InlineData("1.0.0", true)]
    [InlineData("1.1.0", false)]
    public async Task ACalculationIsOutdatedByTheHighestVersionWhateverTheClientRuns(string? calculatedWith, bool isOutdated)
    {
        var character = Seed(_player, _campaign.Id);
        _context.Has(Plugin("1.1.0", pack: WorkflowPack, api: "1.4"));
        if (calculatedWith is not null)
        {
            character.RecordCalculation(new CharacterCalculation(
                calculatedWith,
                WorldFactory.CreatedAt,
                "{}",
                new Dictionary<string, string>(),
                new Dictionary<ContentPackId, string>(),
                new Dictionary<CompendiumEntryId, UsedEntry>()));
        }

        Assert.Equal(isOutdated, (await ResolvePluginAsync(character, "1.3")).IsCalculationOutdated);
        Assert.Equal(isOutdated, (await ResolvePluginAsync(character)).IsCalculationOutdated);
    }

    private Character Seed(UserId? owner, CampaignId? campaign, bool forCampaign = false)
    {
        var now = _context.Clock.GetCurrentInstant();
        var character = forCampaign
            ? Character.StartForCampaign(campaign!.Value, owner, RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, now)
            : Character.Start(campaign, owner!.Value, RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, now);
        character.SaveDraft("class", """{"level":1}""", "Mira", now);
        character.CompleteWorkflow(now);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private async Task<CharacterResponse> StartOwnAsync(string system) =>
        await new StartOwnCharacterCommandHandler(
                _context.Characters,
                _context.CharacterRules,
                _context.RuleSystems,
                _context.CharacterResponses,
                _context.CurrentUser,
                _context.Clock)
            .Handle(new StartOwnCharacterCommand(system), Token);

    private async Task<CharacterResponse> StartForAsync(UserId? owner) =>
        await new StartCampaignCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterRules, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new StartCampaignCharacterCommand(_campaign.Id, owner), Token);

    private async Task<CharacterResponse> ChangeStatusAsync(Character character, CharacterStatus status) =>
        await new ChangeCharacterStatusCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterStatusCommand(character.Id, status), Token);

    private async Task<CharacterResponse> AssignAsync(Character character, Campaign campaign) =>
        await new AssignCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new AssignCharacterCommand(character.Id, campaign.Id), Token);

    private async Task<CharacterResponse> RemoveAsync(Character character) =>
        await new RemoveCharacterFromCampaignCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new RemoveCharacterFromCampaignCommand(character.Id), Token);

    private async Task<CharacterResponse> ChangeOwnerAsync(Character character, UserId? owner) =>
        await ChangeOwnerAsync(character.Id, owner);

    private async Task<CharacterResponse> ChangeOwnerAsync(CharacterId id, UserId? owner) =>
        await new ChangeCharacterOwnerCommandHandler(
                _context.Characters, _context.CharacterAccess, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new ChangeCharacterOwnerCommand(id, owner), Token);

    private async Task<CharacterResponse> SaveDraftAsync(CharacterId id, string step, string state, string name)
    {
        var engine = Substitute.For<IRuleEngine>();

        return await new SaveCharacterDraftCommandHandler(
                _context.Characters,
                _context.CharacterLoader(engine),
                _context.CharacterRules,
                _context.CharacterOptions,
                _context.CharacterRuleEngine(engine), _context.EntryReplacementCatalog,
                _context.CharacterResponses,
                _context.Policy,
                _context.Clock)
            .Handle(new SaveCharacterDraftCommand(id, step, state, name), Token);
    }

    private async Task<CharacterResponse> TransferAsync(Character character, Campaign campaign) =>
        await new TransferCharacterCommandHandler(
                _context.Campaigns, _context.Characters, _context.CharacterLoader(Substitute.For<IRuleEngine>()), _context.CharacterAccess, _context.CharacterSecrets, _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new TransferCharacterCommand(character.Id, campaign.Id), Token);

    private Task<CharacterResponse> GetAsync(Character character) => GetAsync(character.Id);

    private async Task<CharacterResponse> GetAsync(CharacterId id) =>
        await new GetCharacterQueryHandler(
                _context.CharacterLoader(Substitute.For<IRuleEngine>()), _context.CharacterResponses, _context.Policy)
            .Handle(new GetCharacterQuery(id), Token);

    private async Task<RulePluginResponse?> GetPluginAsync(Character character) =>
        (await ResolvePluginAsync(character)).Plugin;

    private async Task<CharacterRulePluginResponse> ResolvePluginAsync(Character character, string? client = null) =>
        await new GetCharacterRulePluginQueryHandler(
                _context.CharacterLoader(Substitute.For<IRuleEngine>()), _context.ContentPacks, _context.CharacterOptions, _context.CharacterRules, _context.CharacterAccess, _context.Policy)
            .Handle(new GetCharacterRulePluginQuery(
                character.Id, client is null ? null : new PluginCompatibility([ApiVersion.From(client)])), Token);

    private async Task<IReadOnlyList<CharacterResponse>> ListMineAsync() =>
        await new ListMyCharactersQueryHandler(_context.Characters, _context.CharacterResponses, _context.CurrentUser)
            .Handle(new ListMyCharactersQuery(), Token);
}
