using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Images;
using DmTool.Domain.Invitations;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Domain.Worlds;
using DmTool.Infrastructure.Persistence.Campaigns;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Worlds;

internal sealed class MongoWorldRepository(IMongoDatabase database) : IWorldRepository
{
    private readonly IMongoCollection<WorldDocument> _worlds =
        database.GetCollection<WorldDocument>(WorldDocument.CollectionName);

    private readonly IMongoCollection<CampaignDocument> _campaigns =
        database.GetCollection<CampaignDocument>(CampaignDocument.CollectionName);

    public async Task<World?> FindByIdAsync(WorldId id, CancellationToken cancellationToken)
    {
        var document = await _worlds.Find(world => world.Id == id).FirstOrDefaultAsync(cancellationToken);
        return document is null ? null : (await ToWorldsAsync([document], cancellationToken))[0];
    }

    public async Task<IReadOnlyList<World>> FindByIdsAsync(
        IReadOnlyCollection<WorldId> ids, CancellationToken cancellationToken)
    {
        if (ids.Count == 0)
        {
            return [];
        }

        var documents = await _worlds.Find(world => ids.Contains(world.Id)).ToListAsync(cancellationToken);
        return await ToWorldsAsync(documents, cancellationToken);
    }

    public async Task<IReadOnlyList<World>> ListForMemberAsync(UserId member, CancellationToken cancellationToken)
    {
        var inherited = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && campaign.Members.Any(entry => entry.UserId == member))
            .Project(campaign => campaign.WorldId)
            .ToListAsync(cancellationToken);
        var documents = await _worlds
            .Find(world => world.DeletedAt == null
                           && (world.Owner == member
                               || world.Contributors.Contains(member)
                               || world.Readers!.Contains(member)
                               || inherited.Contains(world.Id)))
            .ToListAsync(cancellationToken);

        return await ToWorldsAsync(documents, cancellationToken);
    }

    public async Task<World?> FindOfficialSettingAsync(
        UserId owner, RuleSystemId ruleSystemId, string settingName, CancellationToken cancellationToken)
    {
        var system = ruleSystemId.Value;
        var documents = await _worlds
            .Find(world => world.DeletedAt == null
                           && world.Owner == owner
                           && world.Kind == WorldKind.OfficialSetting
                           && world.Setting!.RuleSystemId == system)
            .ToListAsync(cancellationToken);

        return (await ToWorldsAsync(documents, cancellationToken))
            .OrderBy(world => world.CreatedAt)
            .FirstOrDefault(world => world.IsSetting(ruleSystemId, settingName));
    }

    public async Task<IReadOnlyList<World>> ListByCoverImageAsync(ImageId imageId, CancellationToken cancellationToken)
    {
        ImageId? cover = imageId;
        var documents = await _worlds
            .Find(world => world.DeletedAt == null && world.Appearance.CoverImageId == cover)
            .ToListAsync(cancellationToken);

        return await ToWorldsAsync(documents, cancellationToken);
    }

    public async Task<World?> FindByInvitationTokenAsync(InvitationToken token, CancellationToken cancellationToken)
    {
        var value = token.Value;
        var document = await _worlds
            .Find(world => world.DeletedAt == null && world.Invitations!.Any(invitation => invitation.Token == value))
            .FirstOrDefaultAsync(cancellationToken);

        return document is null ? null : (await ToWorldsAsync([document], cancellationToken))[0];
    }

    public async Task<IReadOnlyList<World>> ListByInviteeAsync(
        UserId user, string? verifiedEmail, CancellationToken cancellationToken)
    {
        UserId? invitee = user;
        var documents = verifiedEmail is null
            ? await _worlds
                .Find(world => world.DeletedAt == null && world.Invitations!.Any(invitation => invitation.UserId == invitee))
                .ToListAsync(cancellationToken)
            : await _worlds
                .Find(world => world.DeletedAt == null
                                  && world.Invitations!.Any(invitation =>
                                      invitation.UserId == invitee || invitation.Email == verifiedEmail))
                .ToListAsync(cancellationToken);

        return await ToWorldsAsync(documents, cancellationToken);
    }

    public Task AddAsync(World world, CancellationToken cancellationToken) =>
        _worlds.InsertOneAsync(WorldDocument.From(world), cancellationToken: cancellationToken);

    public async Task UpdateAsync(World world, CancellationToken cancellationToken)
    {
        var loaded = world.Version;
        var next = (loaded ?? 0) + 1;
        var result = await _worlds.ReplaceOneAsync(
            document => document.Id == world.Id && document.Version == loaded,
            WorldDocument.From(world) with { Version = next },
            cancellationToken: cancellationToken);

        ConcurrentChange.ThrowIfNotMatched(result);
        world.MarkSaved(next);
    }

    public Task RemoveAsync(WorldId id, CancellationToken cancellationToken) =>
        _worlds.DeleteOneAsync(document => document.Id == id, cancellationToken);

    private async Task<IReadOnlyList<World>> ToWorldsAsync(
        IReadOnlyList<WorldDocument> documents, CancellationToken cancellationToken)
    {
        if (documents.Count == 0)
        {
            return [];
        }

        var ids = documents.Select(document => document.Id).ToList();
        var campaigns = await _campaigns
            .Find(campaign => campaign.DeletedAt == null && ids.Contains(campaign.WorldId))
            .Project(campaign => new { campaign.Id, campaign.WorldId, Members = campaign.Members.Select(member => member.UserId) })
            .ToListAsync(cancellationToken);
        var membersByWorld = campaigns
            .SelectMany(campaign => campaign.Members, (campaign, member) => (campaign.WorldId, Member: KeyValuePair.Create(member, campaign.Id)))
            .ToLookup(entry => entry.WorldId, entry => entry.Member);

        return [.. documents.Select(document => document.ToWorld(membersByWorld[document.Id]))];
    }
}
