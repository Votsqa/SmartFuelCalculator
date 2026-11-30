import { api } from './api.js';
import { calculateTripCost } from './calculator.js';
import { analyzeRoute, buildDemoRouteAnalysis, getIsDemoMode, initMap } from './map.js';

// Uygulama Durumu
let vehicles = [];
let currentAnalysis = null;
let elevationChart = null;
let spendChart = null;
let vehicleModal = null;

// DOM Elemanları
const els = {
    kpiTotalDistance: document.getElementById('kpiTotalDistance'),
    kpiTotalCost: document.getElementById('kpiTotalCost'),
    kpiTotalTrips: document.getElementById('kpiTotalTrips'),
    kpiAvgCostPerKm: document.getElementById('kpiAvgCostPerKm'),

    vehicleSelect: document.getElementById('vehicleSelect'),
    originInput: document.getElementById('originInput'),
    destinationInput: document.getElementById('destinationInput'),
    btnUseLocation: document.getElementById('btnUseLocation'),
    btnSwapLocations: document.getElementById('btnSwapLocations'),
    fuelPriceInput: document.getElementById('fuelPriceInput'),
    extraCostInput: document.getElementById('extraCostInput'),
    passengerCountInput: document.getElementById('passengerCountInput'),
    roundTripSwitch: document.getElementById('roundTripSwitch'),
    notesInput: document.getElementById('notesInput'),
    btnCalculate: document.getElementById('btnCalculate'),

    // Demo Modu alanları
    mapContainer: document.getElementById('mapContainer'),
    demoContainer: document.getElementById('demoContainer'),
    demoDistanceInput: document.getElementById('demoDistanceInput'),
    demoTrafficSelect: document.getElementById('demoTrafficSelect'),
    demoElevationInput: document.getElementById('demoElevationInput'),

    // Analiz Sonuç Kartı
    analysisCard: document.getElementById('analysisCard'),
    resTrafficBadge: document.getElementById('resTrafficBadge'),
    resDurationText: document.getElementById('resDurationText'),
    resElevationGain: document.getElementById('resElevationGain'),
    resEffectiveConsumption: document.getElementById('resEffectiveConsumption'),
    resTotalFuel: document.getElementById('resTotalFuel'),
    resTotalCost: document.getElementById('resTotalCost'),
    resCostPerPassenger: document.getElementById('resCostPerPassenger'),
    btnSaveTrip: document.getElementById('btnSaveTrip'),

    // Geçmiş & Grafikler
    historyFilterVehicle: document.getElementById('historyFilterVehicle'),
    tripsTableBody: document.getElementById('tripsTableBody'),

    // Araç Yönetimi Modal
    btnManageVehicles: document.getElementById('btnManageVehicles'),
    vehicleForm: document.getElementById('vehicleForm'),
    vehicleEditId: document.getElementById('vehicleEditId'),
    vehicleNameInput: document.getElementById('vehicleNameInput'),
    vehicleFuelTypeInput: document.getElementById('vehicleFuelTypeInput'),
    vehicleConsumptionInput: document.getElementById('vehicleConsumptionInput'),
    vehicleSubmitBtn: document.getElementById('vehicleSubmitBtn'),
    vehicleCancelEditBtn: document.getElementById('vehicleCancelEditBtn'),
    vehiclesModalTableBody: document.getElementById('vehiclesModalTableBody'),

    // Toast
    toastEl: document.getElementById('appToast'),
    toastBody: document.getElementById('appToastBody')
};

document.addEventListener('DOMContentLoaded', async () => {
    vehicleModal = new bootstrap.Modal(document.getElementById('vehicleModal'));

    // Kayıtlı yakıt fiyatını yükle
    const savedPrice = localStorage.getItem('smartfuel_price');
    if (savedPrice) els.fuelPriceInput.value = savedPrice;

    els.fuelPriceInput.addEventListener('change', () => {
        localStorage.setItem('smartfuel_price', els.fuelPriceInput.value);
    });

    initMap({
        originInput: els.originInput,
        destinationInput: els.destinationInput,
        mapContainer: els.mapContainer,
        demoContainer: els.demoContainer,
        onRouteAnalyzed: (routeData) => applyRouteCalculation(routeData)
    });

    bindEvents();
    await refreshAllData();
});

function bindEvents() {
    els.btnSwapLocations.addEventListener('click', () => {
        const temp = els.originInput.value;
        els.originInput.value = els.destinationInput.value;
        els.destinationInput.value = temp;
    });

    els.btnUseLocation.addEventListener('click', () => {
        if (!navigator.geolocation) {
            showToast('Tarayıcınız konum özelliğini desteklemiyor.', 'warning');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                els.originInput.value = `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
                showToast('Mevcut konumunuz başlangıç noktasına eklendi.', 'success');
            },
            () => showToast('Konum bilgisi alınamadı.', 'danger')
        );
    });

    els.btnCalculate.addEventListener('click', handleCalculate);
    els.btnSaveTrip.addEventListener('click', handleSaveTrip);
    els.historyFilterVehicle.addEventListener('change', () => loadTrips(els.historyFilterVehicle.value));

    // Araç Yönetimi
    els.btnManageVehicles.addEventListener('click', () => {
        resetVehicleForm();
        vehicleModal.show();
    });
    els.vehicleForm.addEventListener('submit', handleVehicleSubmit);
    els.vehicleCancelEditBtn.addEventListener('click', resetVehicleForm);
}

async function refreshAllData() {
    await loadVehicles();
    await Promise.all([
        loadTrips(els.historyFilterVehicle.value),
        loadDashboardStats()
    ]);
}

async function loadVehicles() {
    vehicles = await api.getVehicles();

    // Ana dropdown
    els.vehicleSelect.innerHTML = vehicles.length
        ? `<option value="">Araç Seçme (Manuel)</option>` + vehicles.map(v => `<option value="${v.id}">${v.name}</option>`).join('')
        : '<option value="">Araç Seçme (Manuel)</option>';

    // Filtre dropdown
    const currentFilter = els.historyFilterVehicle.value;
    els.historyFilterVehicle.innerHTML = '<option value="">Tüm Araçlar</option>' +
        vehicles.map(v => `<option value="${v.id}">${v.name}</option>`).join('');
    els.historyFilterVehicle.value = currentFilter;

    // Modal tablosu
    els.vehiclesModalTableBody.innerHTML = vehicles.map(v => `
        <tr>
            <td class="fw-semibold">${v.name}</td>
            <td><span class="badge bg-secondary">${v.fuelType}</span></td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-primary me-1" data-edit-vehicle="${v.id}" title="Düzenle">
                    <i class="bi bi-pencil"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" data-delete-vehicle="${v.id}" title="Sil">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');

    els.vehiclesModalTableBody.querySelectorAll('[data-edit-vehicle]').forEach(btn => {
        btn.addEventListener('click', () => startEditVehicle(Number(btn.dataset.editVehicle)));
    });
    els.vehiclesModalTableBody.querySelectorAll('[data-delete-vehicle]').forEach(btn => {
        btn.addEventListener('click', () => handleDeleteVehicle(Number(btn.dataset.deleteVehicle)));
    });
}

async function handleCalculate() {
    const vehicleId = Number(els.vehicleSelect.value);
    const vehicle = vehicles.find(v => v.id === vehicleId) || {
        id: vehicles[0]?.id || 1,
        name: 'Manuel Araç',
        fuelType: document.getElementById('fuelTypeSelect')?.value || 'Dizel',
        avgConsumptionPer100Km: parseFloat(document.getElementById('baseConsumptionInput')?.value) || 4.8
    };

    const fuelPrice = Number(els.fuelPriceInput.value);
    if (!fuelPrice || fuelPrice <= 0) {
        showToast('Geçerli bir yakıt birim fiyatı giriniz.', 'warning');
        return;
    }

    els.btnCalculate.disabled = true;
    els.btnCalculate.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Hesaplanıyor...';

    try {
        let routeData;
        if (getIsDemoMode()) {
            const distanceKm = Number(els.demoDistanceInput.value);
            if (!distanceKm || distanceKm <= 0) {
                showToast('Demo modunda geçerli bir mesafe (km) giriniz.', 'warning');
                return;
            }
            routeData = buildDemoRouteAnalysis({
                originAddress: els.originInput.value.trim(),
                destinationAddress: els.destinationInput.value.trim(),
                distanceKm,
                trafficLevel: els.demoTrafficSelect.value,
                elevationGainMeters: els.demoElevationInput.value
            });
        } else {
            const origin = els.originInput.value.trim();
            const destination = els.destinationInput.value.trim();
            if (!origin || !destination) {
                showToast('Başlangıç ve varış adreslerini giriniz.', 'warning');
                return;
            }
            routeData = await analyzeRoute(origin, destination);
        }

        applyRouteCalculation(routeData, vehicle);
    } catch (err) {
        showToast(err.message || 'Rota hesaplanırken hata oluştu.', 'danger');
    } finally {
        els.btnCalculate.disabled = false;
        els.btnCalculate.innerHTML = '<i class="bi bi-calculator me-2"></i>Rotayı Analiz Et & Hesapla';
    }
}

function applyRouteCalculation(routeData, selectedVehicle = null) {
    const vehicle = selectedVehicle || vehicles.find(v => v.id === Number(els.vehicleSelect.value));
    if (!vehicle) return;

    const fuelPricePerUnit = Number(els.fuelPriceInput.value) || 0;
    const extraCost = Number(els.extraCostInput.value) || 0;
    const passengerCount = Math.max(1, Number(els.passengerCountInput.value) || 1);
    const isRoundTrip = els.roundTripSwitch.checked;

    const costResult = calculateTripCost({
        baseConsumptionPer100Km: parseFloat(document.getElementById('baseConsumptionInput')?.value) || vehicle?.avgConsumptionPer100Km || 5.0,
        distanceKm: routeData.distanceKm,
        trafficMultiplier: routeData.trafficMultiplier,
        elevationMultiplier: routeData.elevationMultiplier,
        fuelPricePerUnit,
        extraCost,
        passengerCount,
        isRoundTrip
    });

    currentAnalysis = {
        vehicleId: vehicle?.id || vehicles[0]?.id || 1,
        ...routeData,
        fuelPricePerUnit,
        extraCost,
        passengerCount,
        isRoundTrip,
        ...costResult
    };

    // UI Güncelle
    els.resTrafficBadge.className = `badge ${routeData.trafficBadgeClass}`;
    els.resTrafficBadge.textContent = routeData.trafficLabel;
    els.resDurationText.textContent = `${routeData.normalDurationText} → ${routeData.trafficDurationText} (Trafikli)`;
    document.getElementById('resTollBadge')?.classList.toggle('d-none', !routeData.hasTolls);
    els.resElevationGain.textContent = `${routeData.elevationGainMeters} m (×${routeData.elevationMultiplier})`;
    els.resEffectiveConsumption.textContent = `${costResult.effectiveConsumption} L/100km`;
    els.resTotalFuel.textContent = `${costResult.totalFuelConsumed} L`;
    const costText = `${costResult.totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺`;
    els.resTotalCost.innerHTML = routeData.hasTolls
        ? `${costText} <span class="badge bg-warning text-dark fs-6 align-middle ms-1" title="Ücretli yol/köprü geçişi dahil değil">+ Geçiş</span>`
        : costText;
    els.resCostPerPassenger.textContent = `${costResult.costPerPassenger.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺`;

    els.analysisCard.classList.remove('d-none');
    renderElevationChart(routeData.elevations);
}

function renderElevationChart(elevations) {
    const ctx = document.getElementById('elevationChart').getContext('2d');
    if (elevationChart) elevationChart.destroy();
    if (!Array.isArray(elevations) || elevations.length === 0) {
        elevations = [0, 0, 0, 0, 0];
    }
    document.getElementById('bottomChartDock')?.classList.remove('d-none');

    const totalCost = parseFloat((els.resTotalCost.textContent || '0').replace(',', '.')) || 0;
    const totalDist = currentAnalysis?.distanceKm || elevations.length;
    const costCurve = elevations.map((_, i) =>
        Number(((totalCost * (i + 1)) / elevations.length).toFixed(2))
    );

    elevationChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: elevations.map((_, i) => `${((totalDist * (i + 1)) / elevations.length).toFixed(1)} km`),
            datasets: [
                {
                    label: 'Rakım (m)',
                    data: elevations,
                    borderColor: '#111111',
                    backgroundColor: 'rgba(17, 17, 17, 0.08)',
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    yAxisID: 'y'
                },
                {
                    label: 'Biriken Maliyet (₺)',
                    data: costCurve,
                    borderColor: '#16a34a',
                    borderDash: [4, 4],
                    fill: false,
                    tension: 0.3,
                    pointRadius: 0,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { display: false },
                y: { ticks: { callback: val => `${val}m` } }
            }
        }
    });
}

async function handleSaveTrip() {
    if (!currentAnalysis) return;

    try {
        await api.createTrip({
            vehicleId: currentAnalysis.vehicleId || vehicles[0]?.id || 1,
            originAddress: currentAnalysis.originAddress,
            destinationAddress: currentAnalysis.destinationAddress,
            distanceKm: currentAnalysis.distanceKm,
            normalDurationText: currentAnalysis.normalDurationText,
            trafficDurationText: currentAnalysis.trafficDurationText,
            trafficMultiplier: currentAnalysis.trafficMultiplier,
            elevationGainMeters: currentAnalysis.elevationGainMeters,
            elevationMultiplier: currentAnalysis.elevationMultiplier,
            fuelPricePerUnit: currentAnalysis.fuelPricePerUnit,
            extraCost: currentAnalysis.extraCost,
            passengerCount: currentAnalysis.passengerCount,
            totalFuelConsumed: currentAnalysis.totalFuelConsumed,
            totalCost: currentAnalysis.totalCost,
            isRoundTrip: currentAnalysis.isRoundTrip,
            notes: els.notesInput.value.trim() || null
        });

        showToast('Yolculuk başarıyla geçmişe kaydedildi!', 'success');
        await Promise.all([
            loadTrips(els.historyFilterVehicle.value),
            loadDashboardStats()
        ]);
    } catch (err) {
        showToast(err.message, 'danger');
    }
}

async function loadTrips(vehicleId = '') {
    const trips = await api.getTrips(vehicleId || null);

    if (!trips.length) {
        els.tripsTableBody.innerHTML = `
            <tr><td colspan="7" class="text-center text-muted py-4">Henüz kayıtlı yolculuk bulunmuyor.</td></tr>
        `;
        return;
    }

    els.tripsTableBody.innerHTML = trips.map(t => `
        <tr>
            <td>
                <div class="fw-semibold">${t.vehicleName}</div>
                <small class="text-muted">${t.vehicleFuelType}</small>
            </td>
            <td>
                <div class="small fw-medium">${t.originAddress}</div>
                <div class="small text-muted">→ ${t.destinationAddress}</div>
            </td>
            <td>
                ${t.distanceKm} km
                ${t.isRoundTrip ? '<span class="badge bg-info text-dark ms-1">Gidiş-Dönüş</span>' : ''}
            </td>
            <td>
                <span class="badge bg-light text-dark border">Trafik ×${t.trafficMultiplier}</span>
                <span class="badge bg-light text-dark border">Tırmanış ${t.elevationGainMeters}m</span>
            </td>
            <td class="fw-bold text-primary">${t.totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺</td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-secondary me-1" data-show-trip="${t.id}"
                    data-origin="${t.originAddress}" data-dest="${t.destinationAddress}" title="Haritada Göster">
                    <i class="bi bi-geo-alt"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" data-delete-trip="${t.id}" title="Sil">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');

    els.tripsTableBody.querySelectorAll('[data-show-trip]').forEach(btn => {
        btn.addEventListener('click', () => {
            els.originInput.value = btn.dataset.origin;
            els.destinationInput.value = btn.dataset.dest;
            if (!getIsDemoMode()) {
                handleCalculate();
            } else {
                showToast('Adresler forma aktarıldı.', 'info');
            }
        });
    });

    els.tripsTableBody.querySelectorAll('[data-delete-trip]').forEach(btn => {
        btn.addEventListener('click', async () => {
            await api.deleteTrip(Number(btn.dataset.deleteTrip));
            showToast('Yolculuk kaydı silindi.', 'success');
            await Promise.all([
                loadTrips(els.historyFilterVehicle.value),
                loadDashboardStats()
            ]);
        });
    });
}

async function loadDashboardStats() {
    const stats = await api.getDashboardStats();
    els.kpiTotalDistance.textContent = `${stats.totalDistanceKm.toLocaleString('tr-TR')} km`;
    els.kpiTotalCost.textContent = `${stats.totalCost.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺`;
    els.kpiTotalTrips.textContent = stats.totalTrips;
    els.kpiAvgCostPerKm.textContent = `${stats.avgCostPerKm.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺/km`;

    renderSpendChart(stats.vehicleSpends || []);
}

function renderSpendChart(vehicleSpends) {
    const ctx = document.getElementById('spendChart').getContext('2d');
    if (spendChart) spendChart.destroy();

    spendChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: vehicleSpends.map(v => v.vehicleName),
            datasets: [{
                label: 'Toplam Harcama (₺)',
                data: vehicleSpends.map(v => v.totalCost),
                backgroundColor: ['#0d6efd', '#198754', '#ffc107', '#dc3545', '#6f42c1'],
                borderRadius: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, ticks: { callback: val => `${val} ₺` } }
            }
        }
    });
}

// Araç CRUD Yardımcıları
function startEditVehicle(id) {
    const v = vehicles.find(x => x.id === id);
    if (!v) return;
    els.vehicleEditId.value = v.id;
    els.vehicleNameInput.value = v.name;
    els.vehicleFuelTypeInput.value = v.fuelType;
    els.vehicleConsumptionInput.value = v.avgConsumptionPer100Km;
    els.vehicleSubmitBtn.textContent = 'Güncelle';
    els.vehicleCancelEditBtn.classList.remove('d-none');
}

function resetVehicleForm() {
    els.vehicleEditId.value = '';
    els.vehicleForm.reset();
    els.vehicleSubmitBtn.textContent = 'Araç Ekle';
    els.vehicleCancelEditBtn.classList.add('d-none');
}

async function handleVehicleSubmit(e) {
    e.preventDefault();
    const payload = {
        name: els.vehicleNameInput.value.trim(),
        fuelType: els.vehicleFuelTypeInput.value,
        avgConsumptionPer100Km: Number(els.vehicleConsumptionInput.value)
    };

    const editId = els.vehicleEditId.value;
    try {
        if (editId) {
            await api.updateVehicle(Number(editId), payload);
            showToast('Araç güncellendi.', 'success');
        } else {
            await api.createVehicle(payload);
            showToast('Yeni araç eklendi.', 'success');
        }
        resetVehicleForm();
        await refreshAllData();
    } catch (err) {
        showToast(err.message, 'danger');
    }
}

async function handleDeleteVehicle(id) {
    try {
        await api.deleteVehicle(id);
        showToast('Araç ve ilişkili kayıtları silindi.', 'success');
        await refreshAllData();
    } catch (err) {
        showToast(err.message, 'danger');
    }
}

function showToast(message, type = 'primary') {
    els.toastEl.className = `toast align-items-center text-bg-${type} border-0`;
    els.toastBody.textContent = message;
    bootstrap.Toast.getOrCreateInstance(els.toastEl).show();
}
