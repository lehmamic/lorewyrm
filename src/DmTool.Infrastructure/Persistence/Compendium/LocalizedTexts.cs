using DmTool.Domain.Compendium;

namespace DmTool.Infrastructure.Persistence.Compendium;

internal static class LocalizedTexts
{
    public static Dictionary<string, string>? ToDocument(LocalizedText? text) =>
        text is null ? null : new Dictionary<string, string>(text.Texts, StringComparer.Ordinal);

    public static LocalizedText? FromDocument(Dictionary<string, string>? texts) => texts is null ? null : new LocalizedText(texts);
}
