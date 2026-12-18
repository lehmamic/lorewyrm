using DmTool.Domain.Articles;
using DmTool.Domain.Users;
using DmTool.Testing;

namespace DmTool.Domain.Tests.Articles;

public sealed class ArticleOrderTests
{
    private readonly Article _first;
    private readonly Article _second;

    public ArticleOrderTests()
    {
        var world = WorldFactory.Own(UserId.New());
        _first = ArticleFactory.InWorld(world, "A");
        _second = ArticleFactory.InWorld(world, "B");
    }

    [Fact]
    public void ArrangesTheSiblingsInTheGivenOrder()
    {
        var ordered = Arrange(_second.Id, _first.Id);

        Assert.Equal([_second, _first], ordered);
        Assert.Equal((0, 1), (_second.Order, _first.Order));
    }

    [Fact]
    public void RejectsAnOrderThatIsNotExactlyTheSiblings()
    {
        Assert.Throws<DomainException>(() => Arrange(_first.Id));
        Assert.Throws<DomainException>(() => Arrange(_first.Id, _first.Id));
        Assert.Throws<DomainException>(() => Arrange(_first.Id, ArticleId.New()));
        Assert.Null(_first.Order);
    }

    private IReadOnlyList<Article> Arrange(params ArticleId[] orderedIds) =>
        ArticleOrder.Arrange([_first, _second], orderedIds, WorldFactory.CreatedAt);
}
