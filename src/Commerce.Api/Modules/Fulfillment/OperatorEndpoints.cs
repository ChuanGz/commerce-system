namespace Commerce.Api.Modules.Fulfillment;

public sealed record OperatorOrdersResponse(IReadOnlyList<object> Items);

public static class OperatorEndpoints
{
    public static IEndpointRouteBuilder MapOperatorEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/operator/orders", (HttpContext context, IConfiguration configuration) =>
            OperatorKeyGuard.Require(context, configuration)
                ?? Results.Ok(new OperatorOrdersResponse([])))
            .WithName("OperatorListOrders");
        return app;
    }
}
