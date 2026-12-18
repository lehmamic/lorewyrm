using DmTool.Infrastructure.Persistence.Worlds;
using MongoDB.Driver;

namespace DmTool.Infrastructure.Persistence.Campaigns;

internal sealed class CampaignIndexes : ICollectionIndexes
{
    public async Task CreateAsync(IMongoDatabase database, CancellationToken cancellationToken)
    {
        var campaigns = database.GetCollection<CampaignDocument>(CampaignDocument.CollectionName);
        var keys = Builders<CampaignDocument>.IndexKeys;

        await campaigns.Indexes.CreateManyAsync(
            [
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending("members.userId"), new CreateIndexOptions { Name = "members_user" }),
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending(campaign => campaign.WorldId), new CreateIndexOptions { Name = "world" }),
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending(campaign => campaign.Appearance.CoverImageId),
                    new CreateIndexOptions { Name = "cover_image", Sparse = true }),
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending("invitations.token"), new CreateIndexOptions { Name = "invitations_token", Sparse = true }),
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending("invitations.userId"), new CreateIndexOptions { Name = "invitations_user", Sparse = true }),
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending("invitations.email"), new CreateIndexOptions { Name = "invitations_email", Sparse = true }),
                new CreateIndexModel<CampaignDocument>(
                    keys.Ascending(campaign => campaign.DeletedAt),
                    new CreateIndexOptions { Name = "deleted_ttl", ExpireAfter = WorldIndexes.DeletedRetention }),
            ],
            cancellationToken);
    }
}
