import L from 'leaflet';
import {
  STORAGE_KEY,
  cancelCurrentUserSos,
  formatTimeAgo,
  loadState,
  pairUserByUniqueId,
  registerCurrentUser,
  tickLiveMovement,
  triggerCurrentUserSos,
} from './shared.js';
import {
  createPersonIcon,
  initBloemfonteinMap,
} from './map-engine.js';

const RING_CIRCUMFERENCE = 603;
const HOLD_DURATION_MS = 2000;

let mapBundle = null;
let holdTimer = null;
let holdRaf = null;
let holdStart = 0;
let selectedDeviceType = 'TechNa SOS Tag';

function playSosBeep(silent) {
  if (silent) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore audio blocks
  }
}

function renderEmergencyPage() {
  const state = loadState();
  const user = state.currentUser;

  // 1. Top Telemetry
  const telemetryEl = document.getElementById('top-device-telemetry');
  if (telemetryEl) {
    telemetryEl.textContent = `${user.battery}% · ${user.signal}`;
  }

  // 2. Hero SOS visual state
  const sosBtn = document.getElementById('sos-hold-btn');
  const sosSublabel = document.getElementById('sos-btn-sublabel');
  const sosHint = document.getElementById('sos-hold-hint');
  if (sosBtn && sosSublabel && sosHint) {
    if (user.activeSos) {
      sosBtn.classList.add('is-active');
      sosSublabel.textContent = 'ALERT ACTIVE';
      sosHint.textContent = 'Emergency alert sent — nearest help is on the way.';
    } else {
      sosBtn.classList.remove('is-active');
      sosSublabel.textContent = 'HOLD 2 SECONDS';
      sosHint.textContent = 'SOS - HOLD 2 SECONDS · No login needed.';
    }
  }

  // 3. Emergency type buttons
  const selectedReadout = document.getElementById('selected-type-readout');
  if (selectedReadout) {
    selectedReadout.textContent = `Selected: ${user.emergencyType || 'Robbery'}`;
  }
  document.querySelectorAll('.emergency-type-btn').forEach((btn) => {
    const type = btn.getAttribute('data-type');
    const isSelected = type === (user.emergencyType || 'Robbery');
    btn.className = isSelected
      ? 'emergency-type-btn min-h-[48px] px-3 py-2.5 rounded-xl border-2 border-[#0B5CAD] bg-[#FFD500] text-black font-bold text-sm cursor-pointer'
      : 'emergency-type-btn min-h-[48px] px-3 py-2.5 rounded-xl border-2 border-[#0B5CAD]/20 bg-white text-[#0B5CAD] font-bold text-sm cursor-pointer';
    if (type === 'Silent SOS') {
      btn.classList.add('col-span-2', 'sm:col-span-2', 'lg:col-span-1');
    }
  });

  // 4. Live Status Card (Strict User-Only Privacy: NO vehicle IDs, NO driver names)
  const liveCard = document.getElementById('live-status-card');
  if (liveCard) {
    if (user.activeSos) {
      liveCard.classList.remove('hidden');
      const sentEl = document.getElementById('live-alert-sent-text');
      const nearestEl = document.getElementById('live-nearest-vehicle-text');
      const typeBadgeEl = document.getElementById('live-type-badge');
      const userIdBadgeEl = document.getElementById('live-user-id-badge');
      const dispatchBannerEl = document.getElementById('live-dispatch-banner');

      if (sentEl) {
        sentEl.textContent = `ALERT SENT - ${formatTimeAgo(user.sosTimestamp, 1)}`;
      }
      if (typeBadgeEl) {
        typeBadgeEl.textContent = user.silentMode ? 'Silent SOS' : user.emergencyType;
      }
      if (userIdBadgeEl) {
        userIdBadgeEl.textContent = user.technaId ? `ID: ${user.technaId}` : 'ID: ANONYMOUS SOS';
      }
      if (nearestEl) {
        nearestEl.textContent = 'Nearest help is on the way · Your location is live';
      }
      if (dispatchBannerEl) {
        if (user.dispatchedVehicleId) {
          dispatchBannerEl.classList.remove('hidden');
          dispatchBannerEl.textContent =
            'Security has confirmed your alert. Nearest help is on the way to your live location.';
        } else {
          dispatchBannerEl.classList.add('hidden');
        }
      }
    } else {
      liveCard.classList.add('hidden');
    }
  }

  // 5. Unique ID & GPS Pairing Status
  const uniqueIdInput = document.getElementById('unique-id-input');
  const pairedStatusEl = document.getElementById('gps-paired-status');
  if (uniqueIdInput && user.technaId && document.activeElement !== uniqueIdInput && !uniqueIdInput.value) {
    uniqueIdInput.value = user.technaId;
  }
  if (pairedStatusEl) {
    if (user.gpsPaired && user.technaId) {
      pairedStatusEl.textContent = `Paired as ${user.technaId} - GPS Connected`;
      pairedStatusEl.className = 'font-mono-num text-xs font-bold px-3 py-1.5 rounded-xl bg-[#FFD500] text-black';
    } else if (user.technaId) {
      pairedStatusEl.textContent = `ID Ready: ${user.technaId} — Click PAIR MY GPS`;
      pairedStatusEl.className = 'font-mono-num text-xs font-bold px-3 py-1.5 rounded-xl bg-[#0B5CAD] text-white';
    } else {
      pairedStatusEl.textContent = 'Not paired yet';
      pairedStatusEl.className = 'font-mono-num text-xs font-bold px-3 py-1.5 rounded-xl bg-[#0B5CAD]/10 text-[#0B5CAD]';
    }
  }

  // 6. Generated ID Banner
  const idBanner = document.getElementById('generated-id-banner');
  const idText = document.getElementById('generated-id-text');
  if (idBanner && idText) {
    if (user.registered && user.technaId) {
      idBanner.classList.remove('hidden');
      idText.textContent = `YOUR TECHNA ID: ${user.technaId} - SAVE THIS. This is your only login.`;
    } else {
      idBanner.classList.add('hidden');
    }
  }

  // 7. My Safety Device Card
  const deviceTitle = document.getElementById('my-device-title');
  const tagLabel = document.getElementById('tag-status-label');
  const serialLine = document.getElementById('my-device-serial-line');
  if (deviceTitle) {
    deviceTitle.textContent = user.deviceType || 'TechNa SOS Tag';
  }
  if (tagLabel) {
    if (user.gpsPaired) {
      tagLabel.textContent = 'GPS Connected';
      tagLabel.className = 'font-mono-num text-xs font-bold px-2.5 py-1 rounded-lg bg-[#FFD500] text-black';
    } else {
      tagLabel.textContent = 'Standby';
      tagLabel.className =
        'font-mono-num text-xs font-bold px-2.5 py-1 rounded-lg border border-[#0B5CAD] text-[#0B5CAD] bg-white';
    }
  }
  if (serialLine) {
    serialLine.textContent = user.technaId
      ? `TechNa ID: ${user.technaId}${user.deviceSerial ? ` · Serial: ${user.deviceSerial}` : ''}`
      : 'ID: Not registered yet (SOS still works immediately)';
  }

  // Render User-Only Safety Map
  renderUserOnlyMap(user);
}

function renderUserOnlyMap(user) {
  if (!mapBundle) return;
  const { layers } = mapBundle;

  // STRICT SECURITY RULE: Clear all layers, show ONLY current user
  layers.users.clearLayers();
  layers.vehicles.clearLayers();
  layers.lines.clearLayers();

  const label = user.technaId ? `YOU - ${user.technaId}` : 'YOU';
  const userMarker = L.marker([user.lat, user.lng], {
    icon: createPersonIcon({ isSos: user.activeSos, label }),
  });
  userMarker.bindPopup(
    `<strong>${label}</strong><br/>${user.area || 'Bloemfontein'}<br/>Your location is live`
  );
  userMarker.addTo(layers.users);
}

function setupSosHoldInteraction() {
  const sosBtn = document.getElementById('sos-hold-btn');
  const ring = document.getElementById('sos-ring-progress');
  const hint = document.getElementById('sos-hold-hint');
  if (!sosBtn || !ring) return;

  const resetHold = (showHint = false) => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = null;
    }
    sosBtn.classList.remove('is-holding');
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    if (showHint && hint && !loadState().currentUser.activeSos) {
      hint.textContent = 'Keep holding for 2 full seconds to send SOS!';
    }
  };

  const updateProgress = () => {
    const elapsed = Date.now() - holdStart;
    const progress = Math.min(1, elapsed / HOLD_DURATION_MS);
    ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - progress));
    if (progress < 1 && holdTimer) {
      holdRaf = requestAnimationFrame(updateProgress);
    }
  };

  const startHold = (e) => {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if (holdTimer) return;
    e.preventDefault();

    holdStart = Date.now();
    sosBtn.classList.add('is-holding');
    if (hint) hint.textContent = 'Holding... keep pressing for 2 seconds';

    holdRaf = requestAnimationFrame(updateProgress);
    holdTimer = setTimeout(() => {
      holdTimer = null;
      if (holdRaf) cancelAnimationFrame(holdRaf);
      ring.style.strokeDashoffset = '0';
      sosBtn.classList.remove('is-holding');

      const currentState = loadState();
      const chosenType = currentState.currentUser.emergencyType || 'Robbery';
      const isSilent = chosenType === 'Silent SOS';
      triggerCurrentUserSos({ emergencyType: chosenType, silentMode: isSilent });
      playSosBeep(isSilent);
      renderEmergencyPage();

      const liveCard = document.getElementById('live-status-card');
      if (liveCard) {
        liveCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, HOLD_DURATION_MS);
  };

  const cancelHold = () => {
    if (holdTimer) {
      resetHold(true);
    }
  };

  sosBtn.addEventListener('pointerdown', startHold);
  window.addEventListener('pointerup', cancelHold);
  window.addEventListener('pointercancel', cancelHold);
  sosBtn.addEventListener('keydown', startHold);
  sosBtn.addEventListener('keyup', (e) => {
    if (e.key === 'Enter' || e.key === ' ') cancelHold();
  });
}

function setupControls() {
  // Emergency Type buttons
  document.querySelectorAll('.emergency-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const selectedType = btn.getAttribute('data-type');
      const state = loadState();
      state.currentUser.emergencyType = selectedType;
      state.currentUser.silentMode = selectedType === 'Silent SOS';
      if (state.currentUser.activeSos) {
        state.currentUser.sosTimestamp = state.currentUser.sosTimestamp || Date.now();
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      renderEmergencyPage();
    });
  });

  // Device Type buttons in Register Once Only form
  document.querySelectorAll('.reg-device-type-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDeviceType = btn.getAttribute('data-device-type') || 'TechNa SOS Tag';
      document.querySelectorAll('.reg-device-type-btn').forEach((b) => {
        const active = b === btn;
        b.className = active
          ? 'reg-device-type-btn min-h-[44px] px-3 py-2 rounded-xl border-2 border-[#0B5CAD] bg-[#FFD500] text-black text-xs font-bold cursor-pointer'
          : 'reg-device-type-btn min-h-[44px] px-3 py-2 rounded-xl border-2 border-[#0B5CAD]/25 bg-white text-[#0B5CAD] text-xs font-bold cursor-pointer';
      });
    });
  });

  // Top [I AM SAFE] and Live Status [I AM SAFE - CANCEL ALERT]
  const handleSafe = () => {
    cancelCurrentUserSos();
    renderEmergencyPage();
  };
  document.getElementById('top-safe-btn')?.addEventListener('click', handleSafe);
  document.getElementById('cancel-alert-btn')?.addEventListener('click', handleSafe);

  // Center map on current user
  document.getElementById('locate-me-btn')?.addEventListener('click', () => {
    if (!mapBundle) return;
    const state = loadState();
    mapBundle.map.setView([state.currentUser.lat, state.currentUser.lng], 14);
  });

  // Pair GPS with Unique ID Form
  const pairForm = document.getElementById('pair-id-form');
  const pairFeedback = document.getElementById('pair-id-feedback');
  pairForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const idVal = document.getElementById('unique-id-input').value;
    const result = pairUserByUniqueId(idVal);
    if (!result.ok) {
      if (pairFeedback) pairFeedback.textContent = result.error;
      return;
    }
    const cleanId = result.state.currentUser.technaId;
    if (pairFeedback) {
      pairFeedback.textContent = `Paired as ${cleanId} - GPS Connected`;
    }
    mapBundle?.map.setView([result.state.currentUser.lat, result.state.currentUser.lng], 14);
    renderEmergencyPage();
  });

  // Register Once Only Form
  const regForm = document.getElementById('quick-register-form');
  const regFeedback = document.getElementById('reg-feedback');
  if (regForm) {
    const initial = loadState().currentUser;
    if (initial.registered) {
      document.getElementById('reg-name').value = initial.name || '';
      document.getElementById('reg-phone').value = initial.phone || '';
      document.getElementById('reg-ec-name').value = initial.emergencyContactName || '';
      document.getElementById('reg-ec-phone').value = initial.emergencyContactPhone || '';
      document.getElementById('reg-medical').value = initial.medicalInfo || '';
      document.getElementById('reg-area').value = initial.area || 'Universitas';
      document.getElementById('reg-serial').value = initial.deviceSerial || '';
      if (initial.technaId) {
        document.getElementById('unique-id-input').value = initial.technaId;
      }
    }

    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const details = {
        name: document.getElementById('reg-name').value.trim(),
        phone: document.getElementById('reg-phone').value.trim(),
        emergencyContactName: document.getElementById('reg-ec-name').value.trim(),
        emergencyContactPhone: document.getElementById('reg-ec-phone').value.trim(),
        medicalInfo: document.getElementById('reg-medical').value.trim(),
        area: document.getElementById('reg-area').value,
        deviceType: selectedDeviceType,
        deviceSerial: document.getElementById('reg-serial').value.trim(),
      };
      const updated = registerCurrentUser(details);
      const generatedId = updated.currentUser.technaId;

      const idInput = document.getElementById('unique-id-input');
      if (idInput) idInput.value = generatedId;

      if (regFeedback) {
        regFeedback.textContent = `Saved! Your Unique TechNa ID is ${generatedId}. Click PAIR MY GPS above to activate live GPS.`;
      }
      mapBundle?.map.setView([updated.currentUser.lat, updated.currentUser.lng], 14);
      renderEmergencyPage();
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const initialUser = loadState().currentUser;
  mapBundle = initBloemfonteinMap('user-safety-map', {
    center: [initialUser.lat, initialUser.lng],
    zoom: 13,
  });
  setupSosHoldInteraction();
  setupControls();
  renderEmergencyPage();

  setInterval(() => {
    if (loadState().currentUser.activeSos) {
      renderEmergencyPage();
    }
  }, 1000);

  setInterval(() => {
    tickLiveMovement();
    renderEmergencyPage();
  }, 3000);

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      renderEmergencyPage();
    }
  });
});
