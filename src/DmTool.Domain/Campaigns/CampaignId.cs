using Vogen;

namespace DmTool.Domain.Campaigns;

[ValueObject<Guid>]
public readonly partial struct CampaignId
{
    public static CampaignId New() => From(Guid.CreateVersion7());

    private static Validation Validate(Guid value) =>
        value == Guid.Empty ? Validation.Invalid("A campaign id must not be empty.") : Validation.Ok;
}
