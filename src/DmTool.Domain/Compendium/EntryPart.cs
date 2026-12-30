namespace DmTool.Domain.Compendium;

public static class EntryPart
{
    public const string Name = "name";
    public const string Description = "description";
    public const string Summary = "summary";
    public const string WordForms = "wordForms";
    public const string ListForms = "listForms";
    public const string Tags = "tags";
    public const string Image = "image";
    public const string Data = "data";
    public const string Choices = "choices";
    public const string Grants = "grants";
    public const string Rolls = "rolls";
    public const string Progression = "progression";
    public const string Prerequisites = "prerequisites";
    public const string Params = "params";
    public const string Capacity = "capacity";
    public const string Contents = "contents";
    public const string RollTable = "rollTable";

    public static string Of(string part, string key) => $"{part}.{key}";

    public static bool Covers(string omit, string part) =>
        omit == part || (!omit.Contains('.', StringComparison.Ordinal) && part.StartsWith($"{omit}.", StringComparison.Ordinal));
}
