import L from 'leaflet';
import {
  STORAGE_KEY,
  loadState,
  registerVehicleDevice,
  setTagPaired,
  tickLiveMovement,
  triggerCurrentUserSos,
} from './shared.js';
import {
  createPersonIcon,
  initBloemfonteinMap,
} from './map-engine.js';

let mapBundle = null;
let isSearching = false;

function renderDevicesPage() {
  const state = loadState();
  const user = state.currentUser;
  const statusEl = document.getElementById('tag-pairing-status');
  const pairBtn = document.getElementById('pair-device-btn');

  if (statusEl && pairBtn) {
    if (isSearching) {
      statusEl.textContent = 'Searching...';
      statusEl.className = 'font-mono-num text-xs font-bold px-3 py-1 rounded-lg bg-[#0B5CAD] text-white';
      pairBtn.textContent = 'SEARCHING BLUETOOTH...';
    } else if (user.tagConnected) {
      statusEl.textContent = 'Connected';
      statusEl.className = 'font-mono-num text-xs font-bold px-3 py-1 rounded-lg bg-[#FFD500] text-black';
      pairBtn.textContent = 'RE-PAIR TAG';
    } else {
      statusEl.textContent = 'Searching';
      statusEl.className = 'font-mono-num text-xs font-bold px-3 py-1 rounded-lg border border-[#0B5CAD] text-[#0B5CAD] bg-white';
      pairBtn.textContent = 'PAIR';
    }
  }

  // Render User-only live Bloemfontein pin on demo map (enforces strict user privacy)
  if (!mapBundle) return;
  const { layers } = mapBundle;
  layers.users.clearLayers();
  layers.vehicles.clearLayers();
  layers.lines.clearLayers();

  const label = user.technaId ? `YOU - ${user.technaId}` : 'YOU';
  L.marker([user.lat, user.lng], {
    icon: createPersonIcon({ isSos: user.activeSos, label }),
  })
    .bindPopup(`<strong>${label}</strong><br/>Your location is live`)
    .addTo(layers.users);

  const readoutEl = document.getElementById('demo-distance-readout');
  if (readoutEl) {
    readoutEl.textContent = 'Nearest help is on the way · Your location is live';
  }
}

function setupDevicesHandlers() {
  const pairBtn = document.getElementById('pair-device-btn');
  const pairFeedback = document.getElementById('pair-feedback');
  pairBtn?.addEventListener('click', () => {
    isSearching = true;
    if (pairFeedback) pairFeedback.textContent = 'Scanning Bluetooth 5.0 nearby...';
    renderDevicesPage();

    setTimeout(() => {
      isSearching = false;
      setTagPaired(true);
      if (pairFeedback) {
        pairFeedback.textContent = 'TechNa SOS Tag connected and GPS paired.';
      }
      renderDevicesPage();
    }, 900);
  });

  const vehForm = document.getElementById('connect-vehicle-form');
  const vehFeedback = document.getElementById('vehicle-feedback');
  vehForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = document.getElementById('vehicle-id-input').value.trim();
    const driverVal = document.getElementById('vehicle-driver-input').value.trim();
    registerVehicleDevice({
      vehicleId: idVal,
      driverName: driverVal,
      driverPhone: '+27 71 800 0012',
      plateNumber: 'FGT 120 FS',
      deviceSerial: `TN-VEH-${Math.floor(1000 + Math.random() * 9000)}`,
    });
    if (vehFeedback) {
      vehFeedback.textContent = `${idVal} connected! Visible in Control Room as a Blue Car Icon.`;
    }
    renderDevicesPage();
  });

  const testBtn = document.getElementById('test-sos-btn');
  const testResult = document.getElementById('live-test-result');
  testBtn?.addEventListener('click', () => {
    triggerCurrentUserSos({ emergencyType: 'Test Alert', silentMode: true, isTestSos: true });
    if (testResult) {
      testResult.classList.remove('hidden');
      testResult.textContent = 'Test Successful - Your location was seen in 2 seconds';
    }
    renderDevicesPage();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const user = loadState().currentUser;
  mapBundle = initBloemfonteinMap('devices-demo-map', {
    center: [user.lat, user.lng],
    zoom: 13,
  });
  setupDevicesHandlers();
  renderDevicesPage();

  setInterval(() => {
    tickLiveMovement();
    renderDevicesPage();
  }, 3000);

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      renderDevicesPage();
    }
  });
});
