import { calculateElevationFactor, calculateTrafficFactor } from './calculator.js';

let map = null;
let directionsService = null;
let directionsRenderer = null;
let elevationService = null;
let isDemoMode = true;
let onRouteSelectedCallback = null;

/**
 * Harita veya Demo Modunu başlatır.
 */
export function initMap({ originInput, destinationInput, mapContainer, demoContainer, onRouteAnalyzed }) {
    onRouteAnalyzed && (onRouteSelectedCallback = onRouteAnalyzed);

    const apiKey = window.GOOGLE_MAPS_API_KEY || '';
    const hasValidKey = apiKey && apiKey !== 'YOUR_GOOGLE_MAPS_API_KEY' && window.google?.maps;

    if (!hasValidKey) {
        isDemoMode = true;
        mapContainer.classList.add('d-none');
        demoContainer.classList.remove('d-none');
        return { isDemoMode: true };
    }

    isDemoMode = false;
    demoContainer.classList.add('d-none');
    mapContainer.classList.remove('d-none');

    map = new google.maps.Map(mapContainer, {
        center: { lat: 41.0082, lng: 28.9784 }, // İstanbul varsayılan
        zoom: 11,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        gestureHandling: 'greedy',
        zoomControlOptions: {
            position: google.maps.ControlPosition.RIGHT_BOTTOM
        },
        styles: [
            { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
            { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] }
        ]
    });

    directionsService = new google.maps.DirectionsService();
    directionsRenderer = new google.maps.DirectionsRenderer({
        map,
        draggable: false,
        suppressMarkers: false,
        polylineOptions: {
            strokeColor: '#2563eb',
            strokeWeight: 6,
            strokeOpacity: 0.9
        }
    });
    elevationService = new google.maps.ElevationService();

    // Haritadan tıklayarak başlangıç / varış noktası seçme
    let originMarker = null;
    let destMarker = null;
    const geocoder = new google.maps.Geocoder();

    map.addListener('click', (e) => {
        if (!e.latLng) return;
        const coordText = `${e.latLng.lat().toFixed(5)}, ${e.latLng.lng().toFixed(5)}`;
        const isOrigin = !originInput.value.trim() || (originInput.value.trim() && destinationInput.value.trim());

        if (isOrigin) {
            originInput.value = coordText;
            destinationInput.value = '';
            if (originMarker) originMarker.setMap(null);
            if (destMarker) destMarker.setMap(null);
            originMarker = new google.maps.Marker({
                position: e.latLng,
                map,
                icon: {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 7,
                    fillColor: '#ffffff',
                    fillOpacity: 1,
                    strokeColor: '#1A73E8',
                    strokeWeight: 4
                }
            });
        } else {
            destinationInput.value = coordText;
            if (destMarker) destMarker.setMap(null);
            destMarker = new google.maps.Marker({
                position: e.latLng,
                map,
                icon: {
                    path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
                    fillColor: '#EA4335',
                    fillOpacity: 1,
                    strokeColor: '#B31412',
                    strokeWeight: 1,
                    scale: 1.7,
                    anchor: new google.maps.Point(12, 22)
                }
            });
            document.getElementById('btnCalculate')?.click();
        }

        geocoder.geocode({ location: e.latLng }, (results, status) => {
            if (status === 'OK' && results?.[0]) {
                if (isOrigin) originInput.value = results[0].formatted_address;
                else destinationInput.value = results[0].formatted_address;
            }
        });
    });

    // Places Autocomplete
    if (google.maps.places) {
        new google.maps.places.Autocomplete(originInput);
        new google.maps.places.Autocomplete(destinationInput);
    }

    document.getElementById('btnClearRoute')?.addEventListener('click', () => {
        originInput.value = '';
        destinationInput.value = '';
        if (originMarker) originMarker.setMap(null);
        if (destMarker) destMarker.setMap(null);
        if (window._v2PolylineCasing) window._v2PolylineCasing.setMap(null);
        if (window._v2Polyline) window._v2Polyline.setMap(null);
        if (window._routeInfoWindow) window._routeInfoWindow.close();
        directionsRenderer?.setDirections({ routes: [] });
        document.getElementById('analysisCard')?.classList.add('d-none');
        document.getElementById('bottomChartDock')?.classList.add('d-none');
    });

    // Alternatif rota seçildiğinde yeniden analiz et
    directionsRenderer.addListener('routeindex_changed', async () => {
        const result = directionsRenderer.getDirections();
        const routeIndex = directionsRenderer.getRouteIndex() || 0;
        if (result?.routes?.[routeIndex] && onRouteSelectedCallback) {
            const analyzed = await analyzeGoogleRoute(result.routes[routeIndex]);
            onRouteSelectedCallback(analyzed);
        }
    });

    return { isDemoMode: false };
}

export function getIsDemoMode() {
    return isDemoMode;
}

/**
 * Google Directions + Elevation API ile rotayı analiz eder.
 */
export async function analyzeRoute(origin, destination) {
    if (isDemoMode) {
        throw new Error('Demo modunda rota analizi manuel değerlerle yapılır.');
    }

    const request = {
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
        provideRouteAlternatives: true,
        drivingOptions: {
            departureTime: new Date(),
            trafficModel: 'bestguess'
        }
    };

    try {
        const result = await directionsService.route(request);
        directionsRenderer.setDirections(result);
        const route = result.routes[0];
        return analyzeGoogleRoute(route);
    } catch (err) {
        // Legacy Directions API kapalıysa yeni Routes API v2'ye geç
        return await calculateWithRoutesApiV2(origin, destination);
    }
}

async function calculateWithRoutesApiV2(origin, destination) {
    const apiKey = window.GOOGLE_MAPS_API_KEY;
    const toWaypoint = (val) => {
        const m = val.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
        if (m) return { location: { latLng: { latitude: parseFloat(m[1]), longitude: parseFloat(m[2]) } } };
        return { address: val };
    };

    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': 'routes.duration,routes.staticDuration,routes.distanceMeters,routes.polyline.encodedPolyline'
        },
        body: JSON.stringify({
            origin: toWaypoint(origin),
            destination: toWaypoint(destination),
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_AWARE'
        })
    });

    const data = await res.json();
    if (!res.ok || !data.routes?.length) {
        return await calculateWithOsrmFallback(origin, destination);
    }

    const r = data.routes[0];
    const distanceKm = Number((r.distanceMeters / 1000).toFixed(2));
    const trafficDurationSec = parseInt(r.duration || '0', 10);
    const normalDurationSec = parseInt(r.staticDuration || r.duration || '0', 10);
    const formatMin = (sec) => `${Math.max(1, Math.round(sec / 60))} dk`;
    const trafficDurationText = formatMin(trafficDurationSec);
    const normalDurationText = formatMin(normalDurationSec);

    if (window._v2Polyline) window._v2Polyline.setMap(null);
    const path = google.maps.geometry?.encoding
        ? google.maps.geometry.encoding.decodePath(r.polyline.encodedPolyline)
        : [];

    if (path.length) {
        window._v2Polyline = new google.maps.Polyline({
            path,
            map,
            strokeColor: '#2563eb',
            strokeWeight: 6,
            strokeOpacity: 0.9
        });
        const bounds = new google.maps.LatLngBounds();
        path.forEach(p => bounds.extend(p));
        map.fitBounds(bounds);

        const midPoint = path[Math.floor(path.length / 2)];
        if (!window._routeInfoWindow) window._routeInfoWindow = new google.maps.InfoWindow();
        window._routeInfoWindow.setContent(
            `<div style="font-family:'Segoe UI',sans-serif;font-weight:600;font-size:13px;color:#111;padding:2px 4px;">⏱ ${trafficDurationText} • ${distanceKm} km</div>`
        );
        window._routeInfoWindow.setPosition(midPoint);
        window._routeInfoWindow.open(map);
    }

    const traffic = calculateTrafficFactor(normalDurationSec, trafficDurationSec);
    return {
        distanceKm,
        normalDurationText,
        trafficDurationText,
        trafficLevel: traffic.level,
        trafficLabel: traffic.label,
        trafficMultiplier: traffic.multiplier,
        elevationGainMeters: 0,
        elevationMultiplier: 1.0,
        elevationPoints: []
    };
}

async function calculateWithOsrmFallback(origin, destination) {
    const parseCoord = (val) => {
        const m = val.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
        return m ? { lat: parseFloat(m[1]), lng: parseFloat(m[2]) } : null;
    };
    const o = parseCoord(origin);
    const d = parseCoord(destination);
    if (!o || !d) {
        throw new Error('Rota servisi izni yok. Lütfen haritadan iki nokta seçin.');
    }

    const url = `https://router.project-osrm.org/route/v1/driving/${o.lng},${o.lat};${d.lng},${d.lat}?overview=full&geometries=geojson&continue_straight=false`;
    const revUrl = `https://router.project-osrm.org/route/v1/driving/${d.lng},${d.lat};${o.lng},${o.lat}?overview=full&geometries=geojson&continue_straight=false`;

    const [res, revRes] = await Promise.all([fetch(url), fetch(revUrl)]);
    const data = await res.json();
    if (!res.ok || !data.routes?.length) {
        throw new Error('Rota hesaplanamadı.');
    }

    let r = data.routes[0];
    if (revRes.ok) {
        const revData = await revRes.json();
        if (revData.routes?.length && revData.routes[0].distance < r.distance) {
            r = revData.routes[0];
            r.geometry.coordinates.reverse();
        }
    }
    const distanceKm = Number((r.distance / 1000).toFixed(2));
    const normalDurationSec = Math.round(r.duration);
    const avgSpeedKmh = distanceKm / Math.max(0.01, normalDurationSec / 3600);
    const hour = new Date().getHours();
    const isPeak = (hour >= 7 && hour <= 10) || (hour >= 16 && hour <= 20);

    let trafficMultiplier = 1.0;
    let trafficLevel = 'clear';
    let trafficLabel = 'Akıcı Trafik';

    if (isPeak && avgSpeedKmh < 35) {
        trafficMultiplier = 1.25;
        trafficLevel = 'heavy';
        trafficLabel = 'Yoğun Trafik';
    } else if (isPeak || avgSpeedKmh < 30) {
        trafficMultiplier = 1.12;
        trafficLevel = 'medium';
        trafficLabel = 'Orta Trafik';
    }

    const trafficDurationSec = Math.round(normalDurationSec * trafficMultiplier);
    const normalDurationText = `${Math.max(1, Math.round(normalDurationSec / 60))} dk`;
    const trafficDurationText = `${Math.max(1, Math.round(trafficDurationSec / 60))} dk`;

    const path = r.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));

    if (path.length) {
        drawTrafficRoute(path, trafficLevel);

        const midPoint = path[Math.floor(path.length / 2)];
        if (!window._routeInfoWindow) window._routeInfoWindow = new google.maps.InfoWindow();
        window._routeInfoWindow.setContent(
            `<div style="font-family:'Segoe UI',sans-serif;font-weight:600;font-size:13px;color:#111;padding:2px 4px;">⏱ ${trafficDurationText} • ${distanceKm} km</div>`
        );
        window._routeInfoWindow.setPosition(midPoint);
        window._routeInfoWindow.open(map);
    }

    const elevation = await getElevationData(path);

    return {
        distanceKm,
        normalDurationText,
        trafficDurationText,
        trafficLevel,
        trafficLabel,
        trafficMultiplier,
        elevationGainMeters: elevation.gainMeters,
        elevationMultiplier: elevation.multiplier,
        elevations: elevation.elevations
    };
}

function drawTrafficRoute(path, trafficLevel) {
    if (window._v2PolylineCasing) window._v2PolylineCasing.setMap(null);
    if (window._v2Polyline) window._v2Polyline.setMap(null);

    const colorMap = {
        clear:  { fill: '#3B5BDB', border: '#1E3A8A' }, // Google Maps Dolgun Mavi-İndigo
        medium: { fill: '#F59F00', border: '#B06000' }, // Orta Trafik
        heavy:  { fill: '#E03131', border: '#9B1C1C' }  // Yoğun Trafik
    };
    const palette = colorMap[trafficLevel] || colorMap.clear;

    if (window._routeAnimFrame) cancelAnimationFrame(window._routeAnimFrame);

    window._v2PolylineCasing = new google.maps.Polyline({
        path: [path[0]],
        map,
        strokeColor: palette.border,
        strokeWeight: 11,
        strokeOpacity: 0.95,
        zIndex: 1
    });

    window._v2Polyline = new google.maps.Polyline({
        path: [path[0]],
        map,
        strokeColor: palette.fill,
        strokeWeight: 7,
        strokeOpacity: 1,
        zIndex: 2,
        icons: [{
            icon: {
                path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW,
                scale: 2.0,
                strokeColor: '#ffffff',
                strokeWeight: 1,
                fillColor: '#ffffff',
                fillOpacity: 0.95
            },
            offset: '24px',
            repeat: '80px'
        }]
    });

    const bounds = new google.maps.LatLngBounds();
    path.forEach(p => bounds.extend(p));
    const sidebarOpen = !document.getElementById('floatingSidebar')?.classList.contains('collapsed');
    map.fitBounds(bounds, {
        top: 60,
        right: 60,
        bottom: 60,
        left: sidebarOpen ? 410 : 60
    });

    const durationMs = 650;
    const startTime = performance.now();
    function animateStep(now) {
        const progress = Math.min(1, (now - startTime) / durationMs);
        const slice = progress >= 1 ? path : path.slice(0, Math.max(2, Math.floor(progress * path.length)));
        window._v2PolylineCasing.setPath(slice);
        window._v2Polyline.setPath(slice);
        if (progress < 1) {
            window._routeAnimFrame = requestAnimationFrame(animateStep);
        }
    }
    window._routeAnimFrame = requestAnimationFrame(animateStep);
}

async function getElevationData(path) {
    if (!elevationService || !path?.length) {
        return { gainMeters: 0, multiplier: 1.0, elevations: [] };
    }
    try {
        const res = await elevationService.getElevationAlongPath({
            path: path.map(p => new google.maps.LatLng(p.lat, p.lng)),
            samples: Math.min(24, Math.max(4, path.length))
        });
        const elevations = (res.results || []).map(r => Math.round(r.elevation));
        let gain = 0;
        for (let i = 1; i < elevations.length; i++) {
            if (elevations[i] > elevations[i - 1]) gain += elevations[i] - elevations[i - 1];
        }
        const multiplier = Number((1 + (gain / 100) * 0.025).toFixed(2));
        return { gainMeters: gain, multiplier, elevations };
    } catch {
        // Google Elevation API izni yoksa Open-Meteo Elevation API'ye geç
        try {
            const step = Math.max(1, Math.floor(path.length / 20));
            const sampled = path.filter((_, idx) => idx % step === 0).slice(0, 20);
            const lats = sampled.map(p => p.lat.toFixed(5)).join(',');
            const lngs = sampled.map(p => p.lng.toFixed(5)).join(',');
            const res = await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`);
            const data = await res.json();
            const elevations = (data.elevation || []).map(e => Math.round(e));
            let gain = 0;
            for (let i = 1; i < elevations.length; i++) {
                if (elevations[i] > elevations[i - 1]) gain += elevations[i] - elevations[i - 1];
            }
            const multiplier = Number((1 + (gain / 100) * 0.025).toFixed(2));
            return { gainMeters: gain, multiplier, elevations };
        } catch {
            return { gainMeters: 0, multiplier: 1.0, elevations: [] };
        }
    }
}

async function analyzeGoogleRoute(route) {
    const leg = route.legs[0];
    const distanceKm = Number((leg.distance.value / 1000).toFixed(2));
    const normalDurationSec = leg.duration.value;
    const trafficDurationSec = leg.duration_in_traffic ? leg.duration_in_traffic.value : normalDurationSec;

    const normalDurationText = leg.duration.text;
    const trafficDurationText = leg.duration_in_traffic ? leg.duration_in_traffic.text : normalDurationText;

    const traffic = calculateTrafficFactor(normalDurationSec, trafficDurationSec);

    if (route.overview_path?.length) {
        const midPoint = route.overview_path[Math.floor(route.overview_path.length / 2)];
        if (!window._routeInfoWindow) {
            window._routeInfoWindow = new google.maps.InfoWindow();
        }
        window._routeInfoWindow.setContent(
            `<div style="font-family:'Segoe UI',sans-serif;font-weight:600;font-size:13px;color:#111;padding:2px 4px;">⏱ ${trafficDurationText} • ${distanceKm} km</div>`
        );
        window._routeInfoWindow.setPosition(midPoint);
        window._routeInfoWindow.open(map);
    }

    // Elevation API (30 örneklem noktası)
    let elevations = [];
    try {
        const path = route.overview_path;
        const elevResponse = await elevationService.getElevationAlongPath({
            path,
            samples: 30
        });
        elevations = elevResponse.results.map(r => Math.round(r.elevation));
    } catch {
        elevations = Array.from({ length: 30 }, () => 50);
    }

    const elevation = calculateElevationFactor(elevations);

    return {
        originAddress: leg.start_address,
        destinationAddress: leg.end_address,
        distanceKm,
        normalDurationText,
        trafficDurationText,
        trafficMultiplier: traffic.multiplier,
        trafficLabel: traffic.label,
        trafficBadgeClass: traffic.badgeClass,
        elevationGainMeters: elevation.elevationGainMeters,
        elevationMultiplier: elevation.elevationMultiplier,
        elevations
    };
}

/**
 * Demo Modu için simüle edilmiş rakım profili ve rota verisi üretir.
 */
export function buildDemoRouteAnalysis({
    originAddress,
    destinationAddress,
    distanceKm,
    trafficLevel,
    elevationGainMeters
}) {
    const normalMinutes = Math.max(5, Math.round((distanceKm / 70) * 60));
    let trafficMultiplier = 1.0;
    let trafficLabel = 'Akıcı Trafik';
    let trafficBadgeClass = 'bg-success';
    let trafficMinutes = normalMinutes;

    if (trafficLevel === 'medium') {
        trafficMultiplier = 1.12;
        trafficLabel = 'Orta Trafik (+%12)';
        trafficBadgeClass = 'bg-warning text-dark';
        trafficMinutes = Math.round(normalMinutes * 1.2);
    } else if (trafficLevel === 'heavy') {
        trafficMultiplier = 1.25;
        trafficLabel = 'Yoğun Dur-Kalk (+%25)';
        trafficBadgeClass = 'bg-danger';
        trafficMinutes = Math.round(normalMinutes * 1.45);
    }

    const gain = Math.max(0, Number(elevationGainMeters) || 0);
    const elevationMultiplier = Number((1 + (gain / 100) * 0.025).toFixed(4));

    // 30 noktalı simüle edilmiş rakım profili
    const elevations = [];
    const baseElev = 40;
    for (let i = 0; i < 30; i++) {
        const progress = i / 29;
        const wave = Math.sin(progress * Math.PI) * (gain * 0.65);
        const climb = progress * (gain * 0.35);
        elevations.push(Math.round(baseElev + wave + climb));
    }

    return {
        originAddress: originAddress || 'İstanbul (Demo Başlangıç)',
        destinationAddress: destinationAddress || 'Ankara (Demo Varış)',
        distanceKm: Number(distanceKm),
        normalDurationText: `${normalMinutes} dk`,
        trafficDurationText: `${trafficMinutes} dk`,
        trafficMultiplier,
        trafficLabel,
        trafficBadgeClass,
        elevationGainMeters: gain,
        elevationMultiplier,
        elevations
    };
}
