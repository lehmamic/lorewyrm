using DmTool.Domain.Campaigns;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Campaigns;

public sealed class CampaignBookOrderTests
{
    private static readonly BookId Phb = BookId.From("dnd-2024:phb");
    private static readonly BookId Mm = BookId.From("dnd-2024:mm");

    [Fact]
    public void KeepsTheOrderUntilItIsEmptied()
    {
        var campaign = Start();

        campaign.OrderBooks([Mm, Phb], WorldFactory.CreatedAt);
        Assert.Equal([Mm, Phb], campaign.BookOrder);
        Assert.Equal(WorldFactory.CreatedAt, campaign.UpdatedAt);

        campaign.OrderBooks([], WorldFactory.CreatedAt);
        Assert.Empty(campaign.BookOrder);
    }

    [Fact]
    public void RefusesDuplicatesBooksOfOtherSystemsAndDeletedCampaigns()
    {
        var campaign = Start();

        Assert.Throws<DomainException>(() => campaign.OrderBooks([Phb, Phb], WorldFactory.CreatedAt));
        Assert.Throws<DomainException>(() => campaign.OrderBooks([BookId.From("mausritter:core")], WorldFactory.CreatedAt));
        campaign.Delete(WorldFactory.CreatedAt);
        Assert.Throws<DomainException>(() => campaign.OrderBooks([Phb], WorldFactory.CreatedAt));
    }

    private static Campaign Start()
    {
        var user = UserId.New();
        return CampaignFactory.Start(WorldFactory.Own(user), user);
    }
}
