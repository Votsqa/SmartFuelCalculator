namespace SmartFuelCalculator.Models;

/// <summary>
/// Dashboard KPI kartları ve araç bazlı harcama özetini içerir.
/// </summary>
public class DashboardStats
{
    public double TotalDistanceKm { get; set; }
    public double TotalCost { get; set; }
    public int TotalTrips { get; set; }
    public double AvgCostPerKm { get; set; }
    public List<VehicleSpendSummary> VehicleSpends { get; set; } = [];
}

/// <summary>
/// Araç bazlı toplam harcama ve mesafe dağılımı.
/// </summary>
public class VehicleSpendSummary
{
    public int VehicleId { get; set; }
    public string VehicleName { get; set; } = string.Empty;
    public string FuelType { get; set; } = string.Empty;
    public double TotalCost { get; set; }
    public double TotalDistanceKm { get; set; }
    public int TripCount { get; set; }
}
