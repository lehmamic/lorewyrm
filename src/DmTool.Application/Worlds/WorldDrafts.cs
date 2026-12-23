using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Appearances;
using DmTool.Application.Exceptions;
using DmTool.Application.RuleSystems;
using DmTool.Domain.Worlds;
using NodaTime;

namespace DmTool.Application.Worlds;

public sealed class WorldDrafts(
    IWorldRepository worlds,
    RuleSystemDirectory ruleSystems,
    CoverImages coverImages,
    ICurrentUser currentUser,
    IClock clock)
{
    public async Task<(World World, bool IsNew)> CreateAsync(WorldDraft draft, CancellationToken cancellationToken)
    {
        var appearance = await coverImages.ToAppearanceAsync(draft.Appearance, null, cancellationToken);
        var now = clock.GetCurrentInstant();

        if (draft.Kind == WorldKind.Own)
        {
            return (World.CreateOwn(currentUser.Id, draft.Name ?? string.Empty, draft.Description, appearance, now), true);
        }

        var ruleSystemId = RuleSystemMapper.ParseRuleSystemId(
            draft.RuleSystemId ?? throw new InvalidInputException("An official setting needs a rule system."));
        var settingName = draft.SettingName ?? string.Empty;

        var existing = await worlds.FindOfficialSettingAsync(currentUser.Id, ruleSystemId, settingName, cancellationToken);

        if (existing is not null)
        {
            return (existing, false);
        }

        var ruleSystem = (await ruleSystems.LoadAsync(cancellationToken)).Get(ruleSystemId);

        return (
            World.CreateOfficialSetting(currentUser.Id, ruleSystem, settingName, draft.Description, appearance, now),
            true);
    }
}
