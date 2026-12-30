using System.Text.Json;

namespace DmTool.Application.Characters.Workflows;

internal sealed record OptionContext(
    JsonElement? State,
    IReadOnlyCollection<string> Picked,
    IReadOnlyList<string> Kept,
    IReadOnlyCollection<string>? Replaces = null,
    IReadOnlyList<OwnedOption>? FixedOwned = null,
    Func<string, bool>? CanRetake = null,
    bool IgnoresOwned = false,
    bool AllowsRepeats = false);
