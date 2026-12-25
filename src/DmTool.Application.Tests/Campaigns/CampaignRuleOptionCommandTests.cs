using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Campaigns;
using DmTool.Application.Campaigns.Commands.ChangeCampaignRuleOptions;
using DmTool.Application.Exceptions;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;
using static DmTool.Application.Tests.RulePlugins.RulePluginBundles;

namespace DmTool.Application.Tests.Campaigns;

public sealed class CampaignRuleOptionCommandTests
{
    private const string Pack =
        """{ "entries": [], "ruleOptions": [ { "id": "rare", "default": false }, { "id": "lore", "default": true } ] }""";

    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly Campaign _campaign;

    public CampaignRuleOptionCommandTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster).With(_player, CampaignRole.Player)));
        _context.Has(Plugin("1.0.0", pack: Pack));
        _context.SignedIn = _gameMaster;
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Fact]
    public async Task TheGameMasterSetsDeclaredOptionsAndTheResponseHasOnlyThose()
    {
        var changed = await ChangeAsync(new RuleOptionData("rare", true));

        Assert.Equal([new RuleOptionResponse("rare", true)], changed.RuleOptions);
        await _context.Campaigns.Received().UpdateAsync(_campaign, Token);
    }

    [Fact]
    public async Task PlayersStrangersAndUndeclaredOptionsAreRefused()
    {
        await Assert.ThrowsAsync<ReferenceNotFoundException>(() =>
            ChangeAsync(new RuleOptionData("rare", true), new RuleOptionData("other", true)));
        _context.SignedIn = _player;
        await Assert.ThrowsAsync<AccessDeniedException>(() => ChangeAsync(new RuleOptionData("rare", true)));
        _context.SignedIn = UserId.New();
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(new RuleOptionData("rare", true)));

        Assert.Empty(_campaign.RuleOptions);
    }

    [Fact]
    public async Task AConcurrentChangeIsRepeated()
    {
        _context.Campaigns.UpdateAsync(_campaign, Token)
            .Returns(_ => Task.FromException(new ConcurrentChangeException()), _ => Task.CompletedTask);

        Assert.Single((await ChangeAsync(new RuleOptionData("lore", false))).RuleOptions);
    }

    private async Task<CampaignResponse> ChangeAsync(params RuleOptionData[] options) =>
        await new ChangeCampaignRuleOptionsCommandHandler(
                _context.Campaigns, _context.CharacterRules, _context.Policy, _context.CampaignResponses, _context.Clock)
            .Handle(new ChangeCampaignRuleOptionsCommand(_campaign.Id, options), Token);
}
