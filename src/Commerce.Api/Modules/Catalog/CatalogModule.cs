using Commerce.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace Commerce.Api.Modules.Catalog;

public static class CatalogModule
{
    public static IServiceCollection AddCatalogModule(this IServiceCollection services) => services;

    public static IEndpointRouteBuilder MapCatalogEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/products/{id:guid}", async (
            Guid id,
            CommerceDbContext db,
            CancellationToken cancellationToken) =>
        {
            var product = await db.Products
                .AsNoTracking()
                .Where(product => product.Id == id && product.IsActive)
                .Select(product => new ProductResponse(
                    product.Id,
                    product.Name,
                    product.UnitPrice,
                    product.Currency,
                    product.Version,
                    product.AvailableQuantity))
                .SingleOrDefaultAsync(cancellationToken);

            return product is null ? Results.NotFound() : Results.Ok(product);
        })
        .WithName("GetProduct")
        .Produces<ProductResponse>()
        .ProducesProblem(StatusCodes.Status404NotFound);
        return app;
    }
}
