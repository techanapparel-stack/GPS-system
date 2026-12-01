import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { BLOEMFONTEIN_CENTER, calculateEtaMinutes, haversineKm } from './shared.js';

export function createPersonIcon({ isSos = false, label = '' } = {}) {
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <div class="techna-person-pin ${isSos ? 'is-sos' : ''}">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      </div>
      ${label ? `<span class="techna-distance-tag" style="margin-top:4px;">${label}</span>` : ''}
    </div>
  `;
  return L.divIcon({
    className: 'techna-marker-reset',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function createVehicleIcon({ vehicleId = 'V03', distanceLabel = '' } = {}) {
  const shortCode = vehicleId.replace('Vehicle ', 'V');
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-50%);">
      <div class="techna-vehicle-pin">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/>
          <circle cx="7" cy="17" r="2"/>
          <path d="M9 17h6"/>
          <circle cx="17" cy="17" r="2"/>
        </svg>
        <span>${shortCode}</span>
      </div>
      ${distanceLabel ? `<span class="techna-vehicle-label" style="margin-top:3px;">${distanceLabel}</span>` : ''}
    </div>
  `;
  return L.divIcon({
    className: 'techna-marker-reset',
    html,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function createDistanceLabelIcon(text) {
  return L.divIcon({
    className: 'techna-marker-reset',
    html: `<div style="transform:translate(-50%,-50%);"><span class="techna-distance-tag">${text}</span></div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export function initBloemfonteinMap(containerId, options = {}) {
  const container = document.getElementById(containerId);
  if (!container) return null;

  const map = L.map(container, {
    center: options.center || BLOEMFONTEIN_CENTER,
    zoom: options.zoom || 13,
    zoomControl: true,
    scrollWheelZoom: options.scrollWheelZoom ?? false,
  });

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  }).addTo(map);

  const layers = {
    users: L.layerGroup().addTo(map),
    vehicles: L.layerGroup().addTo(map),
    lines: L.layerGroup().addTo(map),
  };

  return { map, layers };
}

export function drawRouteLine(layerGroup, fromCoords, toCoords, { primary = true, showLabel = true } = {}) {
  const km = haversineKm(fromCoords[0], fromCoords[1], toCoords[0], toCoords[1]);
  const eta = calculateEtaMinutes(km);

  const line = L.polyline([fromCoords, toCoords], {
    color: primary ? '#FFD500' : '#0B5CAD',
    weight: primary ? 4 : 2.5,
    opacity: primary ? 0.95 : 0.75,
    dashArray: primary ? undefined : '6, 6',
  });
  line.addTo(layerGroup);

  if (showLabel) {
    const midLat = (fromCoords[0] + toCoords[0]) / 2;
    const midLng = (fromCoords[1] + toCoords[1]) / 2;
    L.marker([midLat, midLng], {
      icon: createDistanceLabelIcon(`${km.toFixed(1)} km · ${eta}m`),
      interactive: false,
    }).addTo(layerGroup);
  }
}
