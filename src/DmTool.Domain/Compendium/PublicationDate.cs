using System.Text.RegularExpressions;
using NodaTime;
using NodaTime.Text;
using Vogen;

namespace DmTool.Domain.Compendium;

[ValueObject<string>(comparison: ComparisonGeneration.Omit)]
public readonly partial struct PublicationDate
{
    public LocalDate Day => ParseDay(Value).Value;

    private static ParseResult<LocalDate> ParseDay(string value) =>
        LocalDatePattern.Iso.Parse(value.Length == "yyyy-MM".Length ? $"{value}-01" : value);

    private static Validation Validate(string value) =>
        value is not null && DatePattern().IsMatch(value) && ParseDay(value).Success
            ? Validation.Ok
            : Validation.Invalid($"'{value}' is not a date of the form YYYY-MM or YYYY-MM-DD.");

    [GeneratedRegex(@"^[0-9]{4}-[0-9]{2}(-[0-9]{2})?\z")]
    private static partial Regex DatePattern();
}
