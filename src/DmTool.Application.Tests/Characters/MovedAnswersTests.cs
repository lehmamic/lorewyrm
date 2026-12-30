using System.Text.Json.Nodes;
using DmTool.Application.Characters;

namespace DmTool.Application.Tests.Characters;

public sealed class MovedAnswersTests
{
    [Theory]
    [InlineData("a,b", "b,", 2, 1, true)]
    [InlineData(",b,c", "b,c,", 3, 2, true)]
    [InlineData("b,", "a,b", 1, 2, true)]
    [InlineData("a,b", "c,", 2, 1, false)]
    [InlineData("b,", "a,c", 1, 2, false)]
    [InlineData("a,b", "b,", 2, 2, false)]
    [InlineData("a,b", "b,a", 2, 2, false)]
    [InlineData("a,b", "b,a", 2, 1, false)]
    public void AnswersMoveOnlyWithAPickThatWentOrCame(string former, string current, int before, int after, bool isMoved) =>
        Assert.Equal(isMoved, Explains(former, current, before, after));

    [Theory]
    [InlineData("a,", "c,a", 1, 1)]
    [InlineData("a,", "c,a", 0, 1)]
    [InlineData("a,b", "c,a,b", 2, 1)]
    public void AnInventedPickUnlocksNoAnswer(string former, string current, int before, int after) =>
        Assert.False(Explains(former, current, before, after));

    [Fact]
    public void AnAnswerWithoutFurtherPicksNeverMoves() => Assert.False(Explains("a", "", 2, 1));

    [Theory]
    [InlineData("x#aim", "x#aim", 1)]
    [InlineData("x#aim@2", "x#aim", 2)]
    [InlineData("grow@2#aim", "grow@2#aim", 1)]
    [InlineData("grow@2#aim@13", "grow@2#aim", 13)]
    public void AKeyNamesItsPick(string key, string basis, int pick) => Assert.Equal((basis, pick), PickKeys.Split(key));

    private static bool Explains(string former, string current, int before, int after) =>
        MovedAnswers.Explains("x#aim", Answers(former), Answers(current), [("y#gifts", Picks(after), Picks(before))]);

    private static JsonObject Picks(int count) =>
        new() { ["entries"] = new JsonArray([.. Enumerable.Repeat("x", count).Select(id => (JsonNode)id)]) };

    // The answers of the picks in their order, an empty one is unanswered
    private static JsonObject Answers(string answers)
    {
        var choices = new JsonObject();
        foreach (var (index, answer) in answers.Split(',').Index())
        {
            if (answer.Length > 0)
            {
                choices[PickKeys.Key("x", "aim", index + 1)] = new JsonObject { ["options"] = new JsonArray(answer) };
            }
        }

        return choices;
    }
}
