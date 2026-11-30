/**
 * Trafik gecikme yüzdesine göre tüketim çarpanı ve durum etiketi hesaplar.
 */
export function calculateTrafficFactor(normalDurationSec, trafficDurationSec) {
    if (!normalDurationSec || normalDurationSec <= 0 || !trafficDurationSec) {
        return { multiplier: 1.0, label: 'Akıcı Trafik', badgeClass: 'bg-success', delayPercent: 0 };
    }

    const delayRatio = Math.max(0, (trafficDurationSec - normalDurationSec) / normalDurationSec);
    const delayPercent = Math.round(delayRatio * 100);

    if (delayRatio < 0.10) {
        return { multiplier: 1.00, label: 'Akıcı Trafik', badgeClass: 'bg-success', delayPercent };
    }
    if (delayRatio <= 0.30) {
        return { multiplier: 1.12, label: 'Orta Trafik (+%12)', badgeClass: 'bg-warning text-dark', delayPercent };
    }
    return { multiplier: 1.25, label: 'Yoğun Dur-Kalk (+%25)', badgeClass: 'bg-danger', delayPercent };
}

/**
 * Rota üzerindeki ardışık örneklem noktalarından toplam pozitif tırmanışı (metre)
 * ve her 100m için +%2.5 yokuş çarpanını hesaplar.
 */
export function calculateElevationFactor(elevations = []) {
    let elevationGainMeters = 0;
    for (let i = 1; i < elevations.length; i++) {
        const diff = elevations[i] - elevations[i - 1];
        if (diff > 0) {
            elevationGainMeters += diff;
        }
    }

    elevationGainMeters = Math.round(elevationGainMeters);
    const elevationMultiplier = Number((1 + (elevationGainMeters / 100) * 0.025).toFixed(4));

    return { elevationGainMeters, elevationMultiplier };
}

/**
 * Baz tüketim, trafik çarpanı, yokuş çarpanı, gidiş-dönüş, ek gider ve kişi sayısına göre
 * nihai yakıt ve maliyet hesabını yapar.
 */
export function calculateTripCost({
    baseConsumptionPer100Km,
    distanceKm,
    trafficMultiplier,
    elevationMultiplier,
    fuelPricePerUnit,
    extraCost = 0,
    passengerCount = 1,
    isRoundTrip = false
}) {
    const safePassengers = Math.max(1, Number(passengerCount) || 1);
    const safeExtra = Math.max(0, Number(extraCost) || 0);
    const effectiveConsumption = baseConsumptionPer100Km * trafficMultiplier * elevationMultiplier;
    const outboundFuel = (distanceKm / 100) * effectiveConsumption;
    let totalFuelConsumed = outboundFuel;

    if (isRoundTrip) {
        // Dönüşte aynı eğimi iniş olarak al (eğim çarpanının tersi, alt sınır 0.88)
        const returnElevationMultiplier = Math.max(0.88, 2 - elevationMultiplier);
        const returnConsumption = baseConsumptionPer100Km * trafficMultiplier * returnElevationMultiplier;
        totalFuelConsumed += (distanceKm / 100) * returnConsumption;
    }
    const fuelCost = totalFuelConsumed * fuelPricePerUnit;
    const totalCost = fuelCost + safeExtra;
    const costPerPassenger = totalCost / safePassengers;

    return {
        effectiveConsumption: Number(effectiveConsumption.toFixed(2)),
        totalFuelConsumed: Number(totalFuelConsumed.toFixed(2)),
        fuelCost: Number(fuelCost.toFixed(2)),
        totalCost: Number(totalCost.toFixed(2)),
        costPerPassenger: Number(costPerPassenger.toFixed(2))
    };
}
