using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Images;
using DmTool.Domain.Invitations;
using DmTool.Domain.RulePlugins;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed class MongoCampaignRepository(IMongoDatabase database) : ICampaignRepository
{
    private readonly IMongoCollection<CampaignDocument> _campaigns =
        database.GetCollection<CampaignDocument>(CampaignDocument.CollectionName);

    public async Task<Campaign?> FindByIdAsync(CampaignId id, CancellationToken cancellationToken)
    {
        var document = await _campaigns.Find(campaign => campaign.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document?.ToCampaign();
    }

    public async Task<IReadOnlyList<Campaign>> FindByIdsAsync(
        IReadOnlyCollection<CampaignId> ids, CancellationToken cancellationToken)
    {
        var documents = await _campaigns.Find(campaign => ids.Contains(campaign.Id)).ToListAsync(cancellationToken);
        return [.. documents.Select(document => document.ToCampaign())];
    }

    public async Task<IReadOnlyList<Campaign>> ListForMemberAsync(UserId member, CancellationToken cancellationToken)
    {
        var documents = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && campaign.Members.Any(entry => entry.UserId == member))
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCampaign())];
    }

    public async Task<IReadOnlyList<Campaign>> ListByWorldAsync(WorldId worldId, CancellationToken cancellationToken)
    {
        var documents = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && campaign.WorldId == worldId)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCampaign())];
    }

    public async Task<IReadOnlyList<CampaignId>> ListIdsByRuleSystemAsync(
        RuleSystemId systemId, int? major, CancellationToken cancellationToken)
    {
        var system = systemId.Value;
        var campaigns = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && campaign.RuleSystemId == system)
            .Project(campaign => new { campaign.Id, campaign.RuleSystemMajor })
            .ToListAsync(cancellationToken);

        return
        [
            .. campaigns
                .Where(campaign => major is null || (campaign.RuleSystemMajor ?? PluginUpdatePolicy.DefaultMajor) == major)
                .Select(campaign => campaign.Id),
        ];
    }

    public async Task<IReadOnlyList<CampaignRuleSystem>> ListRuleSystemsWithDeletedAsync(CancellationToken cancellationToken)
    {
        var documents = await _campaigns.Find(_ => true)
            .Project(campaign => new { campaign.Id, campaign.RuleSystemId, campaign.RuleSystemMajor, campaign.DeletedAt })
            .ToListAsync(cancellationToken);

        return
        [
            .. documents.Select(document => new CampaignRuleSystem(
                document.Id,
                RuleSystemId.From(document.RuleSystemId),
                document.RuleSystemMajor ?? PluginUpdatePolicy.DefaultMajor,
                document.DeletedAt is not null)),
        ];
    }

    public Task<long> CountByWorldAsync(WorldId worldId, CancellationToken cancellationToken) =>
        _campaigns.CountDocumentsAsync(
            campaign => campaign.DeletedAt == null && campaign.WorldId == worldId,
            cancellationToken: cancellationToken);

    public async Task<IReadOnlyList<Campaign>> ListByCoverImageAsync(
        ImageId imageId, CancellationToken cancellationToken)
    {
        ImageId? cover = imageId;
        var documents = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && campaign.Appearance.CoverImageId == cover)
            .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCampaign())];
    }

    public async Task<Campaign?> FindByInvitationTokenAsync(InvitationToken token, CancellationToken cancellationToken)
    {
        var value = token.Value;
        var document = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && campaign.Invitations!.Any(invitation => invitation.Token == value))
            .FirstOrDefaultAsync(cancellationToken);

        return document?.ToCampaign();
    }

    public async Task<IReadOnlyList<Campaign>> ListByInviteeAsync(
        UserId user, string? verifiedEmail, CancellationToken cancellationToken)
    {
        UserId? invitee = user;
        var documents = verifiedEmail is null
            ? await _campaigns
                .Find(campaign => campaign.DeletedAt == null && campaign.Invitations!.Any(invitation => invitation.UserId == invitee))
                .ToListAsync(cancellationToken)
            : await _campaigns
                .Find(campaign => campaign.DeletedAt == null
                                  && campaign.Invitations!.Any(invitation =>
                                      invitation.UserId == invitee || invitation.Email == verifiedEmail))
                .ToListAsync(cancellationToken);

        return [.. documents.Select(document => document.ToCampaign())];
    }

    public Task AddAsync(Campaign campaign, CancellationToken cancellationToken) =>
        _campaigns.InsertOneAsync(CampaignDocument.From(campaign), cancellationToken: cancellationToken);

    public async Task UpdateAsync(Campaign campaign, CancellationToken cancellationToken)
    {
        var loaded = campaign.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _campaigns.ReplaceOneAsync(
            document => document.Id == campaign.Id && document.Version == loaded,
            CampaignDocument.From(campaign) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        campaign.MarkSaved(next);
    }
}
