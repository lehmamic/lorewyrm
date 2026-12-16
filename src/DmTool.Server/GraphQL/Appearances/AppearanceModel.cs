using DmTool.Application.Appearances;
using DmTool.Domain.Appearances;

namespace DmTool.Server.GraphQL.Appearances;

[GraphQLName("Appearance")]
public sealed record AppearanceModel(AppearanceColor Color, string? CoverImageId)
{
    public static AppearanceModel From(AppearanceResponse appearance) =>
        new(appearance.Color, appearance.CoverImageId?.ToString());
}
