using Commerce.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Commerce.Api.Modules.Ordering;

public static class OrderingModule
{
    public static IServiceCollection AddOrderingModule(this IServiceCollection services)
    {
        services.AddScoped<CheckoutService>();
        return services;
    }

    public static IEndpointRouteBuilder MapOrderingEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/checkouts", async (
            CheckoutRequest request,
            HttpContext context,
            IConfiguration configuration,
            CheckoutService checkout,
            CancellationToken cancellationToken) =>
        {
            var denied = ApiKeyGuard.Require(context, configuration);
            if (denied is not null)
            {
                return denied;
            }

            if (!context.Request.Headers.TryGetValue("Idempotency-Key", out var key))
            {
                return Results.Problem("Idempotency-Key header is required.", statusCode: 400);
            }

            var result = await checkout.CheckoutAsync(
                request,
                key.ToString(),
                context.TraceIdentifier,
                cancellationToken);
            return result.Value is not null
                ? Results.Ok(result.Value)
                : Results.Problem(result.Error, statusCode: result.StatusCode);
        })
        .WithName("Checkout")
        .Produces<CheckoutResponse>()
        .ProducesProblem(400)
        .ProducesProblem(404)
        .ProducesProblem(409);

        app.MapGet("/api/orders/{id:guid}/timeline", async (
            Guid id,
            HttpContext context,
            IConfiguration configuration,
            CommerceDbContext db,
            CancellationToken cancellationToken) =>
        {
            var denied = ApiKeyGuard.Require(context, configuration);
            if (denied is not null)
            {
                return denied;
            }

            var order = await db.Orders
                .AsNoTracking()
                .Include(item => item.Timeline)
                .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
            return order is null
                ? Results.NotFound()
                : Results.Ok(new OrderTimelineResponse(
                    order.Id,
                    order.Status,
                    order.Timeline.OrderBy(item => item.OccurredAt)
                        .Select(item => new TimelineEntryResponse(
                            item.Event,
                            item.Detail,
                            item.CorrelationId,
                            item.OccurredAt))
                        .ToList()));
        })
        .WithName("GetOrderTimeline")
        .Produces<OrderTimelineResponse>()
        .ProducesProblem(404);
        return app;
    }
}
