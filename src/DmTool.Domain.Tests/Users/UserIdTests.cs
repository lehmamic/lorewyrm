using DmTool.Domain.Users;
using Vogen;

namespace DmTool.Domain.Tests.Users;

public sealed class UserIdTests
{
    [Fact]
    public void RejectsAnEmptyGuid() => Assert.Throws<ValueObjectValidationException>(() => UserId.From(Guid.Empty));
}
