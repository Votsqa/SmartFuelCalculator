using SmartFuelCalculator.Services;

namespace SmartFuelCalculator.Endpoints;

public static class DashboardEndpoints
{
    public static IEndpointRouteBuilder MapDashboardEndpoints(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/dashboard/stats", async (DashboardService service) =>
            Results.Ok(await service.GetStatsAsync()));

        return app;
    }
}
