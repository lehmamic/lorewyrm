using DmTool.Application.Exceptions;
using DmTool.Domain.RulePlugins;

namespace DmTool.Application.Migrations;

internal static class StateVersionCheck
{
    public static void EnsureIsStill(this PluginVersion stored, string? edited)
    {
        if (edited is not null && edited != stored.Value)
        {
            throw new ConflictException(
                "The rule system was updated in the meantime. Reload to go on with the current version.");
        }
    }
}
