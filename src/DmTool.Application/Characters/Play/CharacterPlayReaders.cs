using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters.Play;

internal static class CharacterPlayReaders
{
    public static CharacterPlayReader Reader(
        this CharacterRuleEngine engine, PlayContext context, string locale, CancellationToken cancellationToken)
    {
        var plugin = context.RuleSet.RequirePlugin();
        return new CharacterPlayReader(
            context,
            PlaySheet.Of(plugin.Pack, context.Replacements, locale),
            engine.Open((context.RuleSet.SystemId, context.RuleSet.Major), plugin, context.Access),
            locale,
            cancellationToken);
    }
}
