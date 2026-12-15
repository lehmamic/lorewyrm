using Bogus;
using DmTool.Domain.Users;
using NodaTime;

namespace DmTool.Testing;

public sealed class UserFaker : Faker<User>
{
    public static readonly Instant CreatedAt = Instant.FromUtc(2026, 12, 1, 9, 0);

    public UserFaker()
    {
        CustomInstantiator(faker => new User(
            UserId.New(),
            faker.Random.Guid().ToString(),
            faker.Name.FullName(),
            faker.Internet.Email(),
            CreatedAt,
            updatedAt: null));
    }
}
