import L from 'leaflet';
import {
  AREA_CENTERS,
  CONTROL_ROOM_AUTH_KEY,
  DEMO_ORG_CODE,
  DEMO_PIN,
  STORAGE_KEY,
  assignVehicleToDriver,
  dispatchVehicleToUser,
  formatTimeAgo,
  getAllDashboardUsers,
  getRankedVehiclesForUser,
  loadState,
  registerVehicleDevice,
  resolveHistoryOrAlert,
  tickLiveMovement,
  toggleDriverShift,
  triggerGeofenceAlertForUser,
} from './shared.js';
import {
  createPersonIcon,
  createVehicleIcon,
  drawRouteLine,
  initBloemfonteinMap,
} from './map-engine.js';

let mapBundle = null;
let selectedUserId = 'user-lerato';
let activeFilter = 'all';
let selectedArea = 'All';
let userSearchQuery = '';
let modalTargetVehicle = null;
let isAuthenticated = false;
let liveTimersStarted = false;

function checkSavedAuth() {
  try {
    return sessionStorage.getItem(CONTROL_ROOM_AUTH_KEY) === 'unlocked';
  } catch {
    return false;
  }
}

function unlockControlRoom() {
  isAuthenticated = true;
  try {
    sessionStorage.setItem(CONTROL_ROOM_AUTH_KEY, 'unlocked');
  } catch {
    // Ignore storage block
  }

  document.getElementById('control-room-gate')?.classList.add('hidden');
  document.getElementById('control-room-workspace')?.classList.remove('hidden');
  document.getElementById('lock-control-room-btn')?.classList.remove('hidden');
  document.getElementById('mobile-sidebar-toggle')?.classList.remove('hidden');

  if (!mapBundle) {
    mapBundle = initBloemfonteinMap('control-room-map', { zoom: 13 });
  }
  setTimeout(() => {
    mapBundle?.map.invalidateSize();
    renderDashboard();
  }, 60);

  if (!liveTimersStarted) {
    liveTimersStarted = true;
    setInterval(() => {
      if (isAuthenticated) {
        tickLiveMovement();
        renderDashboard();
      }
    }, 3000);
  }
}

function lockControlRoom() {
  isAuthenticated = false;
  try {
    sessionStorage.removeItem(CONTROL_ROOM_AUTH_KEY);
  } catch {
    // Ignore
  }
  document.getElementById('control-room-workspace')?.classList.add('hidden');
  document.getElementById('control-room-gate')?.classList.remove('hidden');
  document.getElementById('lock-control-room-btn')?.classList.add('hidden');
  document.getElementById('mobile-sidebar-toggle')?.classList.add('hidden');
}

function pickPrimaryEmergencyUser(allUsers) {
  const activeUsers = allUsers.filter((u) => u.activeSos);
  if (activeUsers.length === 0) return null;
  activeUsers.sort((a, b) => (b.sosTimestamp || 0) - (a.sosTimestamp || 0));
  return activeUsers[0];
}

function renderDashboard() {
  if (!isAuthenticated) return;
  const state = loadState();
  const allUsers = getAllDashboardUsers(state);

  const activeList = allUsers.filter((u) => u.activeSos);
  if (state.currentUser.activeSos) {
    selectedUserId = state.currentUser.id;
  }
  let selectedUser = allUsers.find((u) => u.id === selectedUserId);
  if (!selectedUser) {
    selectedUser = activeList[0] || allUsers[0];
    selectedUserId = selectedUser.id;
  }

  // 1. Top Alert Bar
  const topAlertBar = document.getElementById('top-alert-bar');
  const topAlertText = document.getElementById('top-alert-text');
  const topDispatchBtn = document.getElementById('top-dispatch-now-btn');
  const primaryEmergency = pickPrimaryEmergencyUser(allUsers);

  if (topAlertBar && topAlertText && topDispatchBtn) {
    if (primaryEmergency) {
      topAlertBar.classList.remove('hidden');
      const rankedForTop = getRankedVehiclesForUser(primaryEmergency, state.vehicles);
      const nearest = rankedForTop[0];
      const tagNote = primaryEmergency.isTestSos ? ' [TEST ALERT]' : '';
      topAlertText.textContent = `ACTIVE EMERGENCY${tagNote} - ${primaryEmergency.name} (${primaryEmergency.technaId}) - ${primaryEmergency.emergencyType} - ${nearest.distanceKm.toFixed(
        1
      )}km from ${nearest.id} - ETA ${nearest.etaMins} mins`;
      topDispatchBtn.setAttribute('data-user-id', primaryEmergency.id);
      topDispatchBtn.setAttribute('data-vehicle-id', nearest.id);
      topDispatchBtn.textContent =
        primaryEmergency.dispatchedVehicleId ? `${primaryEmergency.dispatchedVehicleId} DISPATCHED` : 'DISPATCH NOW';
    } else {
      topAlertBar.classList.add('hidden');
    }
  }

  // 2. Top Stats Cards
  const activeCountEl = document.getElementById('stat-active-emergencies');
  const usersOnlineEl = document.getElementById('stat-users-online');
  const vehiclesOnlineEl = document.getElementById('stat-vehicles-online');
  const avgRespEl = document.getElementById('stat-avg-response');
  if (activeCountEl) activeCountEl.textContent = String(activeList.length);
  if (usersOnlineEl) usersOnlineEl.textContent = String(state.stats.usersOnlineCount);
  if (vehiclesOnlineEl) vehiclesOnlineEl.textContent = String(state.stats.vehiclesOnlineCount);
  if (avgRespEl) avgRespEl.textContent = state.stats.avgResponseTime;

  // 3. Live Map (ALL Users + ALL Vehicles)
  renderDashboardMap(state, allUsers, selectedUser);

  // 4. Nearby Help Finder
  renderNearbyHelpFinder(selectedUser, state.vehicles);

  // 5. All Users Table (Searchable by TechNa ID or Name)
  renderActiveUsersTable(allUsers);

  // 6. My Vehicles Table
  renderVehiclesTable(state.vehicles);

  // 7. Who Is On Duty Roster
  renderOnDutyRoster(state.drivers, state.vehicles);

  // 8. Dispatch History
  renderDispatchHistory(state.history);

  // 9. Geofence Alerts
  renderGeofenceAlerts(state.geofenceAlerts);
}

function renderDashboardMap(state, allUsers, selectedUser) {
  if (!mapBundle) return;
  const { layers } = mapBundle;

  layers.users.clearLayers();
  layers.vehicles.clearLayers();
  layers.lines.clearLayers();

  const areaMatches = (itemArea) =>
    selectedArea === 'All' || (itemArea || '').toLowerCase().includes(selectedArea.toLowerCase());

  const visibleUsers = allUsers.filter((u) => {
    if (!areaMatches(u.area || u.address)) return false;
    if (activeFilter === 'emergencies') return u.activeSos;
    return true;
  });

  const visibleVehicles = state.vehicles.filter((v) => {
    if (!areaMatches(v.area)) return false;
    if (activeFilter === 'available') return v.status === 'Available';
    return true;
  });

  // ALL Users as Yellow Person Icons
  visibleUsers.forEach((user) => {
    const ranked3 = getRankedVehiclesForUser(user, state.vehicles).slice(0, 3);
    const nearest = ranked3[0];
    const popupHtml = `
      <div style="min-width:215px;font-family:'Public Sans',sans-serif;">
        <div style="font-weight:800;color:#0B5CAD;font-size:14px;">${user.name} (${user.technaId})</div>
        <div style="font-size:12px;margin-top:2px;">Phone: <strong>${user.phone || 'Not provided'}</strong></div>
        <div style="font-size:12px;">Emergency: <strong>${user.activeSos ? user.emergencyType : 'None'}</strong></div>
        <div style="font-size:12px;">Battery: ${user.battery}% · ${formatTimeAgo(user.sosTimestamp, user.lastSeenOffsetSec)}</div>
        <hr style="margin:6px 0;border-color:rgba(11,92,173,0.15);" />
        <div style="font-size:11px;font-weight:700;color:#0B5CAD;margin-bottom:4px;">3 Nearest Vehicles:</div>
        ${ranked3
          .map(
            (v, idx) =>
              `<div style="font-size:11px;font-family:'JetBrains Mono',monospace;">#${idx + 1} ${v.id} · ${v.distanceKm.toFixed(
                1
              )} km · ${v.etaMins} min</div>`
          )
          .join('')}
        ${
          nearest
            ? `<button type="button" data-popup-dispatch-user="${user.id}" data-popup-dispatch-vehicle="${nearest.id}" style="margin-top:8px;width:100%;background:#FFD500;color:#000;font-weight:700;border:none;border-radius:8px;padding:7px 10px;cursor:pointer;font-size:12px;">Dispatch Nearest (${nearest.id})</button>`
            : ''
        }
      </div>
    `;

    const marker = L.marker([user.lat, user.lng], {
      icon: createPersonIcon({
        isSos: user.activeSos,
        label: user.activeSos ? `${user.name.split(' ')[0]} · SOS` : user.name.split(' ')[0],
      }),
    });
    marker.bindPopup(popupHtml);
    marker.on('click', () => {
      selectedUserId = user.id;
      renderDashboard();
    });
    marker.addTo(layers.users);
  });

  // ALL Vehicles as Blue Car Icons
  visibleVehicles.forEach((v) => {
    const marker = L.marker([v.lat, v.lng], {
      icon: createVehicleIcon({
        vehicleId: v.id,
        distanceLabel: `${v.status} · ${v.speed} km/h`,
      }),
    });
    marker.bindPopup(`
      <div style="min-width:175px;">
        <div style="font-weight:800;color:#0B5CAD;font-size:14px;">${v.id}</div>
        <div style="font-size:12px;">Driver: <strong>${v.driver}</strong></div>
        <div style="font-size:12px;">Plate: ${v.plateNumber || 'Bloemfontein'}</div>
        <div style="font-size:12px;">Speed: ${v.speed} km/h</div>
        <div style="font-size:12px;">Status: <strong>${v.status}</strong></div>
      </div>
    `);
    marker.addTo(layers.vehicles);
  });

  // Draw lines from selected user to nearest 3 vehicles
  if (selectedUser) {
    const nearest3 = getRankedVehiclesForUser(selectedUser, state.vehicles).slice(0, 3);
    nearest3.forEach((v, idx) => {
      drawRouteLine(layers.lines, [selectedUser.lat, selectedUser.lng], [v.lat, v.lng], {
        primary: idx === 0,
        showLabel: true,
      });
    });
  }
}

function renderNearbyHelpFinder(selectedUser, vehicles) {
  const labelEl = document.getElementById('nearby-target-label');
  const tbody = document.getElementById('nearby-finder-tbody');
  const actionsWrap = document.getElementById('alert-resolution-actions');
  if (!labelEl || !tbody) return;

  labelEl.textContent = `Showing closest vehicles for: ${selectedUser.name} (${selectedUser.technaId}) · ${
    selectedUser.activeSos ? selectedUser.emergencyType : 'Monitoring'
  } · ${selectedUser.area || 'Bloemfontein'}`;

  if (actionsWrap) {
    if (selectedUser.activeSos) {
      actionsWrap.innerHTML = `
        <button type="button" data-resolve-user="${selectedUser.id}" data-outcome="Resolved" class="btn-white-outline rounded-xl px-3 py-1.5 text-xs min-h-[36px] cursor-pointer">Mark Resolved</button>
        <button type="button" data-resolve-user="${selectedUser.id}" data-outcome="False Alarm" class="btn-white-outline rounded-xl px-3 py-1.5 text-xs min-h-[36px] cursor-pointer">False Alarm</button>
        <button type="button" data-resolve-user="${selectedUser.id}" data-outcome="Escalated to SAPS" class="btn-blue rounded-xl px-3 py-1.5 text-xs min-h-[36px] cursor-pointer">Escalate SAPS</button>
      `;
    } else {
      actionsWrap.innerHTML = '';
    }
  }

  const ranked = getRankedVehiclesForUser(selectedUser, vehicles).slice(0, 3);
  tbody.innerHTML = ranked
    .map((v, idx) => {
      const isAvailable = v.status === 'Available';
      const isAssignedHere = selectedUser.dispatchedVehicleId === v.id;
      return `
      <tr class="hover:bg-[#0B5CAD]/5">
        <td class="py-3 pr-3 font-mono-num font-bold text-[#0B5CAD]">#${idx + 1}</td>
        <td class="py-3 pr-3 font-bold text-[#0A1628]">${v.id}</td>
        <td class="py-3 pr-3">${v.driver}</td>
        <td class="py-3 pr-3 font-mono-num font-bold">${v.distanceKm.toFixed(1)} km</td>
        <td class="py-3 pr-3 font-mono-num font-bold text-[#0B5CAD]">${v.etaMins} mins</td>
        <td class="py-3 pr-3">
          <span class="font-semibold text-xs ${
            isAvailable ? 'text-[#0B5CAD]' : 'text-[#0A1628]/70'
          }">${v.status}</span>
        </td>
        <td class="py-3 text-right">
          ${
            isAssignedHere
              ? `<span class="font-mono-num text-xs font-bold text-[#0B5CAD]">DISPATCHED</span>`
              : isAvailable
              ? `<button type="button" data-dispatch-vehicle="${v.id}" data-dispatch-user="${selectedUser.id}" class="btn-yellow rounded-xl px-3.5 py-2 text-xs min-h-[38px] cursor-pointer">DISPATCH</button>`
              : `<button type="button" data-view-vehicle="${v.id}" class="btn-white-outline rounded-xl px-3.5 py-2 text-xs min-h-[38px] cursor-pointer">VIEW</button>`
          }
        </td>
      </tr>
    `;
    })
    .join('');
}

function renderActiveUsersTable(allUsers) {
  const tbody = document.getElementById('active-users-tbody');
  if (!tbody) return;

  const q = userSearchQuery.trim().toLowerCase();
  const filtered = q
    ? allUsers.filter(
        (u) =>
          (u.name || '').toLowerCase().includes(q) ||
          (u.technaId || '').toLowerCase().includes(q)
      )
    : allUsers;

  if (filtered.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="py-6 text-center text-sm text-[#0A1628]/70">
          No users match "${userSearchQuery}".
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = filtered
    .map((u) => {
      const isSelected = u.id === selectedUserId;
      return `
      <tr class="${isSelected ? 'bg-[#0B5CAD]/5' : 'hover:bg-[#0B5CAD]/5'}">
        <td class="py-3 pr-3 font-mono-num text-xs font-bold text-[#0B5CAD]">${u.technaId || 'UNREGISTERED'}</td>
        <td class="py-3 pr-3 font-bold text-[#0A1628]">${u.name}</td>
        <td class="py-3 pr-3">${u.area || u.address || 'Bloemfontein'}</td>
        <td class="py-3 pr-3 text-xs font-semibold">${u.deviceStatus || u.deviceType || 'Phone GPS'}</td>
        <td class="py-3 pr-3 font-mono-num">${u.battery}%</td>
        <td class="py-3 pr-3 font-mono-num text-xs">${formatTimeAgo(u.sosTimestamp, u.lastSeenOffsetSec)}</td>
        <td class="py-3 pr-3">
          ${
            u.activeSos
              ? `<span class="bg-[#FFD500] text-black font-bold text-xs px-2.5 py-1 rounded-lg">${u.emergencyType}</span>`
              : `<span class="text-xs text-[#0A1628]/60">None</span>`
          }
        </td>
        <td class="py-3 text-right space-x-1.5 whitespace-nowrap">
          <button type="button" data-select-user="${u.id}" class="btn-white-outline rounded-lg px-2.5 py-1.5 text-xs min-h-[36px] cursor-pointer">VIEW ON MAP</button>
          <a href="tel:${u.phone || '+27600000000'}" class="btn-yellow rounded-lg px-2.5 py-1.5 text-xs min-h-[36px] inline-flex items-center">CALL USER</a>
        </td>
      </tr>
    `;
    })
    .join('');
}

function renderVehiclesTable(vehicles) {
  const tbody = document.getElementById('vehicles-tbody');
  if (!tbody) return;

  tbody.innerHTML = vehicles
    .map(
      (v) => `
    <tr class="hover:bg-[#0B5CAD]/5">
      <td class="py-3 pr-3 font-bold text-[#0B5CAD]">${v.id}</td>
      <td class="py-3 pr-3 font-semibold">${v.driver}</td>
      <td class="py-3 pr-3">${v.area}</td>
      <td class="py-3 pr-3 font-mono-num">${v.speed} km/h</td>
      <td class="py-3 pr-3 font-mono-num">${v.fuelBattery}</td>
      <td class="py-3 pr-3">
        <span class="text-xs font-bold ${
          v.status === 'Available' ? 'bg-[#FFD500] text-black px-2 py-0.5 rounded-md' : 'text-[#0B5CAD]'
        }">${v.status}</span>
      </td>
      <td class="py-3 text-right space-x-1.5 whitespace-nowrap">
        <button type="button" data-track-vehicle="${v.id}" class="btn-white-outline rounded-lg px-2.5 py-1.5 text-xs min-h-[36px] cursor-pointer">Track Live</button>
        <button type="button" data-msg-vehicle="${v.id}" class="btn-blue rounded-lg px-2.5 py-1.5 text-xs min-h-[36px] cursor-pointer">Message Driver</button>
      </td>
    </tr>
  `
    )
    .join('');
}

function renderOnDutyRoster(drivers, vehicles) {
  const grid = document.getElementById('duty-roster-grid');
  const onCountEl = document.getElementById('duty-count-on');
  const offCountEl = document.getElementById('duty-count-off');
  if (!grid) return;

  const onDutyCount = drivers.filter((d) => d.status === 'ON DUTY').length;
  const offDutyCount = drivers.filter((d) => d.status !== 'ON DUTY').length;
  if (onCountEl) onCountEl.textContent = `On Duty Now: ${onDutyCount}`;
  if (offCountEl) offCountEl.textContent = `Off Duty: ${offDutyCount}`;

  const vehicleOptions = vehicles.map((v) => v.id);

  grid.innerHTML = drivers
    .map((d) => {
      const isOnDuty = d.status === 'ON DUTY';
      return `
      <div class="rounded-2xl border ${
        isOnDuty ? 'border-[#0B5CAD]/30 bg-white' : 'border-[#0B5CAD]/15 bg-[#0B5CAD]/[0.03]'
      } p-4 space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div>
            <h3 class="font-display text-base font-extrabold text-[#0A1628]">${d.name}</h3>
            <p class="text-xs font-semibold text-[#0B5CAD]">${d.vehicle}</p>
          </div>
          <span class="font-mono-num text-[11px] font-bold px-2 py-0.5 rounded-md ${
            isOnDuty ? 'bg-[#FFD500] text-black' : 'border border-[#0B5CAD]/30 text-[#0B5CAD]'
          }">${d.status}</span>
        </div>

        <p class="text-xs text-[#0A1628]/70">Shift: ${d.shift}</p>

        <div class="flex flex-wrap gap-1.5">
          ${
            isOnDuty
              ? `<button type="button" data-shift-driver="${d.id}" data-shift-status="OFF DUTY" class="btn-white-outline rounded-lg px-2.5 py-1.5 text-[11px] min-h-[34px] cursor-pointer">END SHIFT</button>`
              : `<button type="button" data-shift-driver="${d.id}" data-shift-status="ON DUTY" class="btn-yellow rounded-lg px-2.5 py-1.5 text-[11px] min-h-[34px] cursor-pointer">START SHIFT</button>`
          }
          <select
            aria-label="Assign vehicle to ${d.name}"
            data-assign-driver="${d.id}"
            class="rounded-lg border border-[#0B5CAD]/30 text-[#0B5CAD] bg-white text-[11px] font-bold px-2 py-1 min-h-[34px] cursor-pointer"
          >
            <option value="">ASSIGN VEHICLE</option>
            ${vehicleOptions
              .map(
                (vId) =>
                  `<option value="${vId}" ${d.vehicle === vId ? 'selected' : ''}>${vId}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>
    `;
    })
    .join('');
}

function renderDispatchHistory(history) {
  const list = document.getElementById('dispatch-history-list');
  if (!list) return;

  list.innerHTML = history
    .slice(0, 6)
    .map(
      (h) => `
    <div class="py-3 flex flex-wrap items-center justify-between gap-2">
      <div class="space-y-0.5">
        <p class="font-bold text-[#0A1628]">${h.user} <span class="text-[#0B5CAD] font-normal">· ${h.vehicle}</span></p>
        <p class="font-mono-num text-xs text-[#0A1628]/70">${h.time} · Response ${h.responseTime}</p>
      </div>
      <span class="font-mono-num text-xs font-bold ${
        h.outcome === 'Resolved'
          ? 'text-[#0B5CAD]'
          : h.outcome === 'Dispatched'
          ? 'bg-[#FFD500] text-black px-2 py-0.5 rounded-md'
          : 'text-[#0A1628]'
      }">${h.outcome}</span>
    </div>
  `
    )
    .join('');
}

function renderGeofenceAlerts(alerts) {
  const list = document.getElementById('geofence-alerts-list');
  if (!list) return;

  list.innerHTML = alerts
    .map(
      (g) => `
    <div class="rounded-xl border border-[#0B5CAD]/20 p-3.5 flex items-center justify-between gap-3">
      <div>
        <p class="text-sm font-bold text-[#0A1628]">${g.text}</p>
        <p class="text-xs text-[#0B5CAD] mt-0.5">${g.checked ? 'Verified by Control Room' : 'Needs Check'}</p>
      </div>
      <button type="button" data-check-geo="${g.id}" class="btn-yellow rounded-xl px-3.5 py-2 text-xs min-h-[38px] cursor-pointer shrink-0">
        Check
      </button>
    </div>
  `
    )
    .join('');
}

function setupGate() {
  const form = document.getElementById('control-room-auth-form');
  const errEl = document.getElementById('gate-error-msg');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const org = (document.getElementById('gate-org-code').value || '').trim().toUpperCase();
    const pin = (document.getElementById('gate-pin').value || '').trim();
    if (org === DEMO_ORG_CODE && pin === DEMO_PIN) {
      errEl?.classList.add('hidden');
      unlockControlRoom();
    } else {
      errEl?.classList.remove('hidden');
    }
  });

  document.getElementById('lock-control-room-btn')?.addEventListener('click', lockControlRoom);
}

function setupInteractions() {
  const drawer = document.getElementById('mobile-sidebar-drawer');
  document.getElementById('mobile-sidebar-toggle')?.addEventListener('click', () => {
    drawer?.classList.remove('hidden');
  });
  document.getElementById('close-mobile-sidebar')?.addEventListener('click', () => {
    drawer?.classList.add('hidden');
  });
  document.querySelectorAll('.mobile-nav-item').forEach((item) => {
    item.addEventListener('click', () => drawer?.classList.add('hidden'));
  });

  // Search All Users by TechNa ID or Name
  document.getElementById('users-search-input')?.addEventListener('input', (e) => {
    userSearchQuery = e.target.value || '';
    renderDashboard();
  });

  // Register Vehicle Device Form
  document.getElementById('register-vehicle-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const vehicleId = document.getElementById('veh-reg-id').value;
    const driverName = document.getElementById('veh-reg-driver').value;
    const driverPhone = document.getElementById('veh-reg-phone').value;
    const plateNumber = document.getElementById('veh-reg-plate').value;
    const deviceSerial = document.getElementById('veh-reg-serial').value;

    registerVehicleDevice({ vehicleId, driverName, driverPhone, plateNumber, deviceSerial });
    const fb = document.getElementById('veh-reg-feedback');
    if (fb) {
      fb.textContent = `${vehicleId.trim()} registered! Blue Car Icon is now live on the Bloemfontein map.`;
    }
    e.target.reset();
    renderDashboard();
  });

  // Top Alert Bar Dispatch button
  document.getElementById('top-dispatch-now-btn')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    const uId = btn.getAttribute('data-user-id');
    const vId = btn.getAttribute('data-vehicle-id');
    if (uId && vId) {
      selectedUserId = uId;
      dispatchVehicleToUser(vId, uId);
      renderDashboard();
    }
  });

  // Map Filter Buttons
  document.querySelectorAll('.map-filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.getAttribute('data-filter') || 'all';
      document.querySelectorAll('.map-filter-btn').forEach((b) => {
        const isCurrent = b === btn;
        b.className = isCurrent
          ? 'map-filter-btn min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#0B5CAD] text-white cursor-pointer whitespace-nowrap'
          : 'map-filter-btn min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border border-[#0B5CAD]/25 text-[#0B5CAD] bg-white cursor-pointer whitespace-nowrap';
      });
      renderDashboard();
    });
  });

  // Area Dropdown
  document.getElementById('map-area-select')?.addEventListener('change', (e) => {
    selectedArea = e.target.value;
    const center = AREA_CENTERS[selectedArea] || AREA_CENTERS.All;
    mapBundle?.map.setView(center, selectedArea === 'All' ? 13 : 14);
    renderDashboard();
  });

  // Assign Vehicle dropdown on Who Is On Duty cards
  document.addEventListener('change', (e) => {
    const sel = e.target.closest('select[data-assign-driver]');
    if (!sel) return;
    const driverId = sel.getAttribute('data-assign-driver');
    const vehicleId = sel.value;
    if (driverId && vehicleId) {
      assignVehicleToDriver(driverId, vehicleId);
      renderDashboard();
    }
  });

  // Simulate / Check Home Zones button
  document.getElementById('simulate-geofence-btn')?.addEventListener('click', () => {
    const state = loadState();
    const targetUser = getAllDashboardUsers(state)[0];
    if (targetUser) {
      triggerGeofenceAlertForUser(targetUser);
      renderDashboard();
    }
  });

  // Event delegation for dynamic buttons
  document.addEventListener('click', (e) => {
    const target = e.target.closest('button');
    if (!target) return;

    const shiftDrv = target.getAttribute('data-shift-driver');
    const shiftStatus = target.getAttribute('data-shift-status');
    if (shiftDrv && shiftStatus) {
      toggleDriverShift(shiftDrv, shiftStatus);
      renderDashboard();
      return;
    }

    const dVehicle = target.getAttribute('data-dispatch-vehicle');
    const dUser = target.getAttribute('data-dispatch-user');
    if (dVehicle && dUser) {
      dispatchVehicleToUser(dVehicle, dUser);
      renderDashboard();
      return;
    }

    const pVehicle = target.getAttribute('data-popup-dispatch-vehicle');
    const pUser = target.getAttribute('data-popup-dispatch-user');
    if (pVehicle && pUser) {
      selectedUserId = pUser;
      dispatchVehicleToUser(pVehicle, pUser);
      mapBundle?.map.closePopup();
      renderDashboard();
      return;
    }

    const resUser = target.getAttribute('data-resolve-user');
    const outcome = target.getAttribute('data-outcome');
    if (resUser && outcome) {
      resolveHistoryOrAlert(resUser, outcome);
      renderDashboard();
      return;
    }

    const selUser = target.getAttribute('data-select-user');
    if (selUser) {
      selectedUserId = selUser;
      const state = loadState();
      const userObj = getAllDashboardUsers(state).find((u) => u.id === selUser);
      if (userObj && mapBundle) {
        mapBundle.map.setView([userObj.lat, userObj.lng], 14);
        document.getElementById('section-live-map')?.scrollIntoView({ behavior: 'smooth' });
      }
      renderDashboard();
      return;
    }

    const trackVeh =
      target.getAttribute('data-track-vehicle') || target.getAttribute('data-view-vehicle');
    if (trackVeh) {
      const state = loadState();
      const veh = state.vehicles.find((v) => v.id === trackVeh);
      if (veh && mapBundle) {
        mapBundle.map.setView([veh.lat, veh.lng], 15);
        document.getElementById('section-live-map')?.scrollIntoView({ behavior: 'smooth' });
      }
      return;
    }

    const msgVeh = target.getAttribute('data-msg-vehicle');
    if (msgVeh) {
      const state = loadState();
      const veh = state.vehicles.find((v) => v.id === msgVeh);
      if (veh) {
        modalTargetVehicle = veh;
        document.getElementById('modal-title').textContent = `Message ${veh.id}`;
        document.getElementById('modal-subtitle').textContent = `Driver: ${veh.driver} · Current Area: ${veh.area}`;
        document.getElementById('modal-sent-feedback').classList.add('hidden');
        document.getElementById('modal-message-input').value = '';
        document.getElementById('dispatch-modal').classList.remove('hidden');
      }
      return;
    }

    const geoId = target.getAttribute('data-check-geo');
    if (geoId) {
      const state = loadState();
      const alertObj = state.geofenceAlerts.find((g) => g.id === geoId);
      if (alertObj) {
        alertObj.checked = true;
        selectedUserId = alertObj.userId;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        mapBundle?.map.setView([alertObj.lat, alertObj.lng], 15);
        document.getElementById('section-live-map')?.scrollIntoView({ behavior: 'smooth' });
        renderDashboard();
      }
    }
  });

  document.getElementById('modal-close-btn')?.addEventListener('click', () => {
    document.getElementById('dispatch-modal').classList.add('hidden');
  });
  document.getElementById('modal-message-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const feedback = document.getElementById('modal-sent-feedback');
    if (feedback && modalTargetVehicle) {
      feedback.textContent = `Radio message sent to ${modalTargetVehicle.driver} (${modalTargetVehicle.id}).`;
      feedback.classList.remove('hidden');
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupGate();
  setupInteractions();

  if (checkSavedAuth()) {
    unlockControlRoom();
  }

  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY && isAuthenticated) {
      const updated = loadState();
      if (updated.currentUser.activeSos) {
        selectedUserId = updated.currentUser.id;
      }
      renderDashboard();
    }
  });
});
