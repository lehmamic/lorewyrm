using DmTool.Domain.Campaigns;
using DmTool.Domain.Images;
using Mediator;

namespace DmTool.Application.Images.Queries.GetImage;

public sealed record GetImageQuery(ImageId ImageId, CampaignId? CampaignId = null, bool HasImage = false)
    : IQuery<ImageContentResponse>;
