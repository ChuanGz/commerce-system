using System.Security.Cryptography;
using System.Text;

namespace Commerce.Api.Modules.Fulfillment;

/// <summary>Operator gate. Key comes only from Commerce:OperatorKey (env Commerce__OperatorKey).</summary>
public static class OperatorKeyGuard
{
    public const string HeaderName = "X-Operator-Key";

    public static IResult? Require(HttpContext context, IConfiguration configuration)
    {
        var expected = configuration["Commerce:OperatorKey"];
        if (string.IsNullOrWhiteSpace(expected)
            || !context.Request.Headers.TryGetValue(HeaderName, out var provided)
            || string.IsNullOrEmpty(provided.ToString()))
        {
            return Results.Unauthorized();
        }

        return CryptographicOperations.FixedTimeEquals(
            SHA256.HashData(Encoding.UTF8.GetBytes(provided.ToString())),
            SHA256.HashData(Encoding.UTF8.GetBytes(expected)))
            ? null
            : Results.StatusCode(StatusCodes.Status403Forbidden);
    }
}
