using System.Reflection;
using System.Runtime.CompilerServices;

namespace DmTool.ArchitectureTests;

internal static class ForbiddenMemberTypes
{
    private const BindingFlags Members =
        BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static | BindingFlags.DeclaredOnly;

    public static string[] Find(IEnumerable<Type> types, params Type[] forbidden) =>
    [
        .. from type in types
           where IsOwnType(type)
           from member in Describe(type)
           where IsForbidden(member.Type, forbidden)
           select $"{type.FullName}.{member.Name} ({member.Type.Name})"
    ];

    private static IEnumerable<(string Name, Type Type)> Describe(Type type)
    {
        foreach (var property in type.GetProperties(Members))
        {
            yield return (property.Name, property.PropertyType);
        }

        foreach (var field in type.GetFields(Members).Where(field => !field.IsSpecialName))
        {
            yield return (field.Name, field.FieldType);
        }

        foreach (var method in type.GetMethods(Members))
        {
            yield return (method.Name, method.ReturnType);

            foreach (var parameter in method.GetParameters())
            {
                yield return ($"{method.Name}({parameter.Name})", parameter.ParameterType);
            }
        }

        foreach (var constructor in type.GetConstructors(Members))
        {
            foreach (var parameter in constructor.GetParameters())
            {
                yield return ($".ctor({parameter.Name})", parameter.ParameterType);
            }
        }
    }

    private static bool IsForbidden(Type type, Type[] forbidden) =>
        Unwrap(type).Any(candidate => forbidden.Contains(candidate.IsGenericType ? candidate.GetGenericTypeDefinition() : candidate));

    private static IEnumerable<Type> Unwrap(Type type)
    {
        var candidate = type.IsByRef || type.IsArray ? type.GetElementType()! : type;
        candidate = Nullable.GetUnderlyingType(candidate) ?? candidate;

        yield return candidate;

        if (candidate.IsGenericType)
        {
            foreach (var argument in candidate.GetGenericArguments().SelectMany(Unwrap))
            {
                yield return argument;
            }
        }
    }

    private static bool IsOwnType(Type type) =>
        type.FullName?.StartsWith("DmTool.", StringComparison.Ordinal) == true
        && type.GetCustomAttribute<CompilerGeneratedAttribute>() is null;
}
