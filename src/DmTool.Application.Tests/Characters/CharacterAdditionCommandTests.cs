using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.AddCharacterAddition;
using DmTool.Application.Characters.Commands.RemoveCharacterAddition;
using DmTool.Application.Characters.Commands.RestoreCharacterAddition;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Exceptions;
using DmTool.Application.Tests.Migrations;
using DmTool.Domain;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterAdditionCommandTests
{
    private const string Tongue = "dnd-2024:tongue:heron";
    private const string Removed = "dnd-2024:tongue:owl";
    private const string Charm = "dnd-2024:charm:otter";

    private const string Pack =
        """
        {
          "entries": [
            { "id": "dnd-2024:tongue:heron", "type": "tongue", "name": { "en": "Heron" } },
            { "id": "dnd-2024:tongue:eel", "type": "tongue", "name": { "en": "Eel" } },
            { "id": "dnd-2024:charm:otter", "type": "charm", "name": { "en": "Otter" } }
          ],
          "additionKinds": [ { "id": "tongue", "label": { "en": "Tongue" }, "from": { "types": ["tongue"] }, "as": "speaker" },
                             { "id": "charm", "label": { "en": "Charm" }, "from": { "types": ["charm"] }, "ownerMayAdd": true } ]
        }
        """;

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly Campaign _campaign;

    public CharacterAdditionCommandTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: Pack));
    }

    public enum Actor
    {
        GameMaster,
        PlayingOwner,
        OwnerWithoutCampaign,
        OwnerWhoIsGameMaster,
        OtherPlayer,
        Stranger,
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(Actor.GameMaster, true)]
    [InlineData(Actor.OwnerWithoutCampaign, false)]
    [InlineData(Actor.OwnerWhoIsGameMaster, true)]
    public async Task WhoMayCorrectACharacterAddsRemovesAndRestores(Actor actor, bool isFromGameMaster)
    {
        var character = Arrange(actor);

        var added = await AddAsync(character, note: " Learned ");

        var addition = Assert.Single(added.Additions);
        Assert.Equal(
            (Tongue, "speaker", "Learned", isFromGameMaster),
            (addition.EntryId, addition.Role, addition.Note, addition.IsFromGameMaster));
        Assert.Equal(CharacterAdditionAccess.All, added.ViewerAdditionAccess);
        Assert.Empty((await RemoveAsync(character)).Additions);
        Assert.Equal(addition, Assert.Single((await RestoreAsync(character)).Additions));
    }

    [Theory]
    [InlineData(Actor.PlayingOwner, typeof(AccessDeniedException))]
    [InlineData(Actor.OtherPlayer, typeof(AccessDeniedException))]
    [InlineData(Actor.Stranger, typeof(ResourceNotFoundException))]
    public async Task EverybodyElseIsRefused(Actor actor, Type refusal)
    {
        var character = Arrange(actor);
        var now = _context.Clock.GetCurrentInstant();
        character.AddAddition(CompendiumEntryId.From(Tongue), null, null, true, now);
        character.AddAddition(CompendiumEntryId.From(Removed), null, null, true, now);
        character.RemoveAddition(CompendiumEntryId.From(Removed), now);

        await Assert.ThrowsAsync(refusal, () => AddAsync(character, "dnd-2024:tongue:eel"));
        await Assert.ThrowsAsync(refusal, () => RemoveAsync(character));
        await Assert.ThrowsAsync(refusal, () => RestoreAsync(character, Removed));
        Assert.Single(character.Additions);
    }

    [Fact]
    public async Task ThePlayerAddsRemovesAndRestoresAnEntryOfAKindThatIsOpenToTheOwner()
    {
        var character = Arrange(Actor.PlayingOwner);

        var added = await AddAsync(character, Charm, "charm");

        var addition = Assert.Single(added.Additions);
        Assert.False(addition.IsFromGameMaster);
        Assert.Equal(CharacterAdditionAccess.OwnEntries, added.ViewerAdditionAccess);
        Assert.Empty((await RemoveAsync(character, Charm)).Additions);
        Assert.Equal(addition, Assert.Single((await RestoreAsync(character, Charm)).Additions));
    }

    [Fact]
    public async Task ThePlayerAddsNoEntryOfAKindThatIsNotOpenToTheOwner()
    {
        var character = Arrange(Actor.PlayingOwner);

        var refusal = await Assert.ThrowsAsync<AccessDeniedException>(() => AddAsync(character));

        Assert.Contains("kinds that the rule system opens to players", refusal.Message, StringComparison.Ordinal);
        Assert.Empty(character.Additions);
    }

    [Fact]
    public async Task ThePlayerNeitherRemovesNorRestoresAnEntryOfTheGameMasterWhoMayDoBoth()
    {
        var character = Arrange(Actor.GameMaster);
        await AddAsync(character, Charm, "charm");
        _context.SignedIn = _player;

        await Assert.ThrowsAsync<AccessDeniedException>(() => RemoveAsync(character, Charm));
        _context.SignedIn = _gameMaster;
        await RemoveAsync(character, Charm);
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(() => RestoreAsync(character, Charm));

        Assert.Empty(character.Additions);
    }

    [Fact]
    public async Task TheGameMasterRemovesAnEntryOfThePlayer()
    {
        var character = Arrange(Actor.PlayingOwner);
        await AddAsync(character, Charm, "charm");
        _context.SignedIn = _gameMaster;

        Assert.Empty((await RemoveAsync(character, Charm)).Additions);
    }

    [Fact]
    public async Task AnotherPlayerChangesNothingOfAKindThatIsOpenToTheOwner()
    {
        var character = Arrange(Actor.PlayingOwner);
        await AddAsync(character, Charm, "charm");
        _context.SignedIn = _otherPlayer;

        await Assert.ThrowsAsync<AccessDeniedException>(() => AddAsync(character, Charm, "charm"));
        await Assert.ThrowsAsync<AccessDeniedException>(() => RemoveAsync(character, Charm));
        _context.SignedIn = _player;
        await RemoveAsync(character, Charm);
        _context.SignedIn = _otherPlayer;
        await Assert.ThrowsAsync<AccessDeniedException>(() => RestoreAsync(character, Charm));

        Assert.Empty(character.Additions);
    }

    [Fact]
    public async Task ThePlayerSeesTheAdditionsAndTheAccessToOwnEntriesOnly()
    {
        var character = Arrange(Actor.GameMaster);
        await AddAsync(character);
        _context.SignedIn = _player;

        var seen = await new GetCharacterQueryHandler(
                _context.CharacterLoader(Substitute.For<IRuleEngine>()), _context.CharacterResponses, _context.Policy)
            .Handle(new GetCharacterQuery(character.Id), Token);

        Assert.Equal(Tongue, Assert.Single(seen.Additions).EntryId);
        Assert.Equal(CharacterAdditionAccess.OwnEntries, seen.ViewerAdditionAccess);
    }

    [Fact]
    public async Task AnUnknownKindOrANonIdAndARepeatedEntryAreRefused()
    {
        var character = Arrange(Actor.GameMaster);

        await Assert.ThrowsAsync<ReferenceNotFoundException>(() => AddAsync(character, kind: "keepsake"));
        await Assert.ThrowsAsync<InvalidInputException>(() => AddAsync(character, "heron"));
        await Assert.ThrowsAsync<InvalidInputException>(() => RemoveAsync(character, "heron"));
        await AddAsync(character);
        await Assert.ThrowsAsync<DomainException>(() => AddAsync(character));
    }

    [Fact]
    public async Task AnOverlappingSaveIsRepeatedAndEndlessConflictsAreReported()
    {
        var character = Arrange(Actor.GameMaster);
        _context.Characters.CompetingSaves.Enqueue(Copy(character));

        Assert.Single((await AddAsync(character)).Additions);

        for (var attempt = 0; attempt <= AddCharacterAdditionCommandHandler.MaxRetries; attempt++)
        {
            _context.Characters.CompetingSaves.Enqueue(Copy(character));
        }

        await Assert.ThrowsAsync<ConcurrentChangeException>(() => AddAsync(character, "dnd-2024:tongue:eel"));
    }

    [Fact]
    public async Task ARestoreIsRepeatedAfterAnOverlappingSave()
    {
        var character = Arrange(Actor.GameMaster);
        await AddAsync(character);
        await RemoveAsync(character);
        _context.Characters.CompetingSaves.Enqueue(Copy(character));

        Assert.Equal(Tongue, Assert.Single((await RestoreAsync(character)).Additions).EntryId);
        Assert.Empty(_context.Characters.CompetingSaves);
    }

    private static Character Copy(Character character) =>
        new(
            character.Id,
            character.OwnerId,
            character.RuleSystemId,
            character.Name,
            character.Status,
            character.State,
            character.Draft,
            StateVersions.Current,
            character.Assignments,
            character.Origin,
            character.CreatedForCampaignId,
            character.CreatedAt,
            character.UpdatedAt,
            character.DeletedAt,
            removedAdditions: character.RemovedAdditions);

    private Character Arrange(Actor actor)
    {
        var owner = actor == Actor.OwnerWhoIsGameMaster ? _gameMaster : _player;
        _context.SignedIn = actor switch
        {
            Actor.GameMaster or Actor.OwnerWhoIsGameMaster => _gameMaster,
            Actor.PlayingOwner or Actor.OwnerWithoutCampaign => _player,
            Actor.OtherPlayer => _otherPlayer,
            _ => UserId.New(),
        };
        var character = Character.Start(
            actor == Actor.OwnerWithoutCampaign ? null : _campaign.Id,
            owner,
            RuleSystemCatalog.DnD2024,
            "create",
            "class",
            "{}",
            StateVersions.Current,
            WorldFactory.CreatedAt);
        character.SaveDraft(
            "class",
            """{"systemId":"dnd-2024","level":1,"values":{},"choices":{},"entries":[]}""", "Mira", WorldFactory.CreatedAt);
        character.CompleteWorkflow(WorldFactory.CreatedAt);
        _context.Characters.AddAsync(character, Token);
        return character;
    }

    private async Task<CharacterResponse> AddAsync(
        Character character, string entry = Tongue, string kind = "tongue", string? note = null)
    {
        var engine = new MigratingRuleEngine();
        return await new AddCharacterAdditionCommandHandler(
                _context.Characters, _context.CharacterLoader(engine), _context.CharacterAccess, _context.CharacterRules,
                _context.CharacterOptions, _context.EntryReplacementCatalog,
                _context.CharacterCalculator(engine), _context.CharacterResponses, _context.Policy, _context.Clock)
            .Handle(new AddCharacterAdditionCommand(character.Id, kind, entry, note), Token);
    }

    private async Task<CharacterResponse> RemoveAsync(Character character, string entry = Tongue) =>
        await new RemoveCharacterAdditionCommandHandler(_context.CharacterAdditionEditor(new MigratingRuleEngine()), _context.Policy)
            .Handle(new RemoveCharacterAdditionCommand(character.Id, entry), Token);

    private async Task<CharacterResponse> RestoreAsync(Character character, string entry = Tongue) =>
        await new RestoreCharacterAdditionCommandHandler(_context.CharacterAdditionEditor(new MigratingRuleEngine()), _context.Policy)
            .Handle(new RestoreCharacterAdditionCommand(character.Id, entry), Token);
}
