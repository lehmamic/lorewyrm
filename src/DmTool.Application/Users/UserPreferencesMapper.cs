using DmTool.Domain.Users;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.Users;

[Mapper]
internal static partial class UserPreferencesMapper
{
    [MapperIgnoreSource(nameof(UserPreferences.Id))]
    [MapperIgnoreSource(nameof(UserPreferences.UpdatedAt))]
    public static partial UserPreferencesResponse ToResponse(this UserPreferences preferences);
}
