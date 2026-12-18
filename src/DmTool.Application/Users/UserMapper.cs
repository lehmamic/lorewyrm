using DmTool.Domain.Users;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Users;

[Mapper]
internal static partial class UserMapper
{
    [MapperIgnoreSource(nameof(User.Subject))]
    [MapperIgnoreSource(nameof(User.CreatedAt))]
    [MapperIgnoreSource(nameof(User.UpdatedAt))]
    public static partial UserResponse ToResponse(this User user, bool isAdministrator);

    private static Guid MapUserId(UserId id) => id.Value;
}
