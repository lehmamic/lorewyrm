using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterName;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterNameTests
{
    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly UserId _stranger = UserId.New();
    private readonly Character _character;

    public CharacterNameTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        var campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _character = Character.StartForCampaign(
            campaign.Id, _player, RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, WorldFactory.CreatedAt);
        _context.Characters.AddAsync(_character, Token);
        _context.SignedIn = _player;
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ThePlayerAndTheGameMasterRenameTheCharacter(bool asGameMaster)
    {
        _context.SignedIn = asGameMaster ? _gameMaster : _player;

        var changed = await ChangeAsync("  Mira ");

        Assert.Equal("Mira", changed.Name);
        Assert.Equal("Mira", _character.Name);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task OthersDoNotRenameTheCharacter(bool isMember)
    {
        _context.SignedIn = isMember ? _otherPlayer : _stranger;

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync("Mira"));
        Assert.Null(_character.Name);
    }

    [Fact]
    public async Task ADeletedCharacterIsNotRenamed()
    {
        _character.Delete(WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync("Mira"));
        Assert.Null(_character.Name);
    }

    private Task<CharacterResponse> ChangeAsync(string name) =>
        new ChangeCharacterNameCommandHandler(
                _context.Characters,
                _context.CharacterAccess,
                _context.CharacterResponses,
                _context.Policy,
                _context.Clock)
            .Handle(new ChangeCharacterNameCommand(_character.Id, name), Token)
            .AsTask();
}
