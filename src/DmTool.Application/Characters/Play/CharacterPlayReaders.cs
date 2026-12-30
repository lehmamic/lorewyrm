using DmTool.Application.RulePlugins;

namespace DmTool.Application.Characters.Play;

internal static class CharacterPlayReaders
{
    public static async Task<CharacterPlayReader> ReaderAsync(
        this CharacterRuleEngine engine, PlayContext context, string locale, CancellationToken cancellationToken)
    {
        var plugin = context.RuleSet.RequirePlugin();
        var names = await engine.ValueNames.LoadAsync(context.RuleSet.SystemId, cancellationToken);
        return new CharacterPlayReader(
            context,
            PlaySheet.Of(plugin.Pack, context.Replacements, names, locale),
            engine.Open((context.RuleSet.SystemId, context.RuleSet.Major), plugin, context.Access),
            locale,
            cancellationToken);
    }
}
