export const BLOEMFONTEIN_CENTER = [-29.1216, 26.2140];
export const STORAGE_KEY = 'techna_gps_security_v2';
export const CONTROL_ROOM_AUTH_KEY = 'techna_control_room_auth';
export const DEMO_ORG_CODE = 'TECHNA-BFN';
export const DEMO_PIN = '1234';

export const AREA_CENTERS = {
  'All': [-29.1216, 26.2140],
  'Bloemfontein CBD': [-29.1216, 26.2140],
  'Universitas': [-29.1135, 26.1852],
  'Westdene': [-29.1150, 26.2045],
  'Langenhoven Park': [-29.1045, 26.1560],
  'Willows': [-29.1255, 26.2030],
  'Brandwag': [-29.1120, 26.1970],
};

/**
 * Haversine distance in kilometers between two lat/lng points.
 */
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Estimate urban security response ETA in minutes from km distance.
 */
export function calculateEtaMinutes(km) {
  return Math.max(1, Math.round((km / 30) * 60 + 1.5));
}

export function formatDistance(km) {
  return `${km.toFixed(1)} km`;
}

export function formatTimeAgo(timestampMs, fallbackSeconds = 10) {
  if (!timestampMs) {
    if (fallbackSeconds < 60) return `${fallbackSeconds} sec ago`;
    const mins = Math.round(fallbackSeconds / 60);
    return `${mins} min${mins === 1 ? '' : 's'} ago`;
  }
  const diffSec = Math.max(1, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return `${diffSec} sec ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
}

export function generateUniqueTechNaId(name = '', existingProfiles = {}) {
  const lower = name.trim().toLowerCase();
  if (lower.includes('thandi') && !existingProfiles['TN-847291']) {
    return 'TN-847291';
  }
  let candidate = '';
  let attempts = 0;
  do {
    const num = Math.floor(100000 + Math.random() * 900000);
    candidate = `TN-${num}`;
    attempts += 1;
  } while (existingProfiles[candidate] && attempts < 20);
  return candidate;
}

export function createInitialState() {
  const now = Date.now();
  return {
    currentUser: {
      id: 'user-live',
      technaId: '',
      name: 'Guest User',
      phone: '',
      emergencyContactName: '',
      emergencyContactPhone: '',
      medicalInfo: '',
      area: 'Bloemfontein CBD',
      address: 'Bloemfontein CBD',
      deviceType: 'TechNa SOS Tag',
      deviceSerial: '',
      lat: -29.1216,
      lng: 26.2140,
      battery: 86,
      signal: '4G',
      tagConnected: false,
      gpsPaired: false,
      deviceStatus: 'Phone GPS Ready',
      activeSos: false,
      isTestSos: false,
      emergencyType: 'Robbery',
      silentMode: false,
      sosTimestamp: null,
      dispatchedVehicleId: null,
      registered: false,
    },
    registeredProfiles: {},
    users: [
      {
        id: 'user-lerato',
        technaId: 'TN-518402',
        name: 'Lerato S.',
        phone: '+27 83 519 4470',
        area: 'Westdene',
        address: 'Second Ave, Westdene',
        lat: -29.1150,
        lng: 26.2045,
        battery: 64,
        tagConnected: true,
        deviceType: 'TechNa SOS Tag',
        deviceStatus: 'TechNa SOS Tag',
        activeSos: true,
        isTestSos: false,
        emergencyType: 'I Feel Unsafe',
        silentMode: false,
        sosTimestamp: now - 60 * 1000,
        lastSeenOffsetSec: 60,
        dispatchedVehicleId: null,
      },
      {
        id: 'user-kabelo',
        technaId: 'TN-104829',
        name: 'Kabelo M.',
        phone: '+27 61 204 7731',
        area: 'Bloemfontein CBD',
        address: 'Charlotte Maxeke St, CBD',
        lat: -29.1228,
        lng: 26.2185,
        battery: 45,
        tagConnected: false,
        deviceType: 'My Phone GPS',
        deviceStatus: 'My Phone GPS',
        activeSos: false,
        isTestSos: false,
        emergencyType: 'None',
        silentMode: false,
        sosTimestamp: null,
        lastSeenOffsetSec: 180,
        dispatchedVehicleId: null,
      },
      {
        id: 'user-palesa',
        technaId: 'TN-392014',
        name: 'Palesa K.',
        phone: '+27 72 348 9102',
        area: 'Universitas',
        address: 'Nelson Mandela Dr, Universitas',
        lat: -29.1142,
        lng: 26.1885,
        battery: 78,
        tagConnected: true,
        deviceType: 'TechNa SOS Tag',
        deviceStatus: 'TechNa SOS Tag',
        activeSos: false,
        isTestSos: false,
        emergencyType: 'None',
        silentMode: false,
        sosTimestamp: null,
        lastSeenOffsetSec: 45,
        dispatchedVehicleId: null,
      },
    ],
    vehicles: [
      {
        id: 'Vehicle 03',
        driver: 'Kabelo D.',
        phone: '+27 71 800 0003',
        plateNumber: 'FGT 303 FS',
        deviceSerial: 'TN-VEH-0003',
        area: 'Universitas',
        lat: -29.1172,
        lng: 26.1965,
        speed: 42,
        fuelBattery: '84%',
        status: 'Available',
        assignedUserId: null,
      },
      {
        id: 'Vehicle 07',
        driver: 'Sipho M.',
        phone: '+27 71 800 0007',
        plateNumber: 'FGT 707 FS',
        deviceSerial: 'TN-VEH-0007',
        area: 'Westdene',
        lat: -29.1195,
        lng: 26.2082,
        speed: 36,
        fuelBattery: '76%',
        status: 'Available',
        assignedUserId: null,
      },
      {
        id: 'Vehicle 01',
        driver: 'Naledi K.',
        phone: '+27 71 800 0001',
        plateNumber: 'FGT 101 FS',
        deviceSerial: 'TN-VEH-0001',
        area: 'Langenhoven Park',
        lat: -29.1045,
        lng: 26.1560,
        speed: 54,
        fuelBattery: '91%',
        status: 'On Route',
        assignedUserId: null,
      },
      {
        id: 'Vehicle 09',
        driver: 'Bongani T.',
        phone: '+27 71 800 0009',
        plateNumber: 'FGT 909 FS',
        deviceSerial: 'TN-VEH-0009',
        area: 'Bloemfontein CBD',
        lat: -29.1265,
        lng: 26.2215,
        speed: 28,
        fuelBattery: '68%',
        status: 'Available',
        assignedUserId: null,
      },
    ],
    drivers: [
      { id: 'drv-1', name: 'Kabelo D.', vehicle: 'Vehicle 03', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-2', name: 'Sipho M.', vehicle: 'Vehicle 07', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-3', name: 'Naledi K.', vehicle: 'Vehicle 01', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-4', name: 'Bongani T.', vehicle: 'Vehicle 09', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-5', name: 'Tshepo R.', vehicle: 'Vehicle 04', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-6', name: 'Mpho L.', vehicle: 'Vehicle 05', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-7', name: 'Zanele N.', vehicle: 'Vehicle 06', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-8', name: 'Pieter V.', vehicle: 'Vehicle 08', shift: 'Day (06:00–18:00)', status: 'ON DUTY' },
      { id: 'drv-9', name: 'Katlego S.', vehicle: 'Vehicle 02', shift: 'Night (18:00–06:00)', status: 'OFF DUTY' },
      { id: 'drv-10', name: 'Lindiwe P.', vehicle: 'Vehicle 10', shift: 'Night (18:00–06:00)', status: 'OFF DUTY' },
      { id: 'drv-11', name: 'Dumisani B.', vehicle: 'Vehicle 11', shift: 'Night (18:00–06:00)', status: 'OFF DUTY' },
      { id: 'drv-12', name: 'Amina G.', vehicle: 'Unassigned', shift: 'Night (18:00–06:00)', status: 'OFF DUTY' },
    ],
    history: [
      {
        id: 'hist-1',
        time: '18:15',
        user: 'Mpho K.',
        vehicle: 'Vehicle 03',
        responseTime: '4 mins',
        outcome: 'Resolved',
      },
      {
        id: 'hist-2',
        time: '16:40',
        user: 'Zanele N.',
        vehicle: 'Vehicle 07',
        responseTime: '6 mins',
        outcome: 'Escalated to SAPS',
      },
      {
        id: 'hist-3',
        time: '14:05',
        user: 'Pieter V.',
        vehicle: 'Vehicle 09',
        responseTime: '5 mins',
        outcome: 'False Alarm',
      },
    ],
    geofenceAlerts: [
      {
        id: 'geo-1',
        text: 'User left Home Zone — Palesa K. (TN-392014) left Universitas Home Zone at 18:42',
        userId: 'user-palesa',
        lat: -29.1142,
        lng: 26.1885,
        checked: false,
      },
    ],
    stats: {
      usersOnlineCount: 148,
      vehiclesOnlineCount: 12,
      avgResponseTime: '6 mins',
    },
    lastUpdated: now,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.currentUser || !Array.isArray(parsed.vehicles)) {
      const initial = createInitialState();
      saveState(initial);
      return initial;
    }
    if (!parsed.registeredProfiles) parsed.registeredProfiles = {};
    if (!Array.isArray(parsed.drivers)) parsed.drivers = createInitialState().drivers;
    return parsed;
  } catch {
    return createInitialState();
  }
}

export function saveState(state) {
  try {
    state.lastUpdated = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAllDashboardUsers(state) {
  const list = [...state.users];
  const current = state.currentUser;
  const liveUser = {
    ...current,
    technaId: current.technaId || 'UNREGISTERED',
    name: current.registered && current.name ? current.name : 'Guest User (SOS)',
    deviceStatus: current.deviceType || (current.tagConnected ? 'TechNa SOS Tag' : 'My Phone GPS'),
    lastSeenOffsetSec: current.sosTimestamp
      ? Math.max(1, Math.floor((Date.now() - current.sosTimestamp) / 1000))
      : 5,
  };
  return [liveUser, ...list];
}

export function getRankedVehiclesForUser(user, vehicles) {
  return vehicles
    .map((v) => {
      const distanceKm = haversineKm(user.lat, user.lng, v.lat, v.lng);
      const etaMins = calculateEtaMinutes(distanceKm);
      return {
        ...v,
        distanceKm,
        etaMins,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function triggerCurrentUserSos({ emergencyType = 'Robbery', silentMode = false, isTestSos = false } = {}) {
  const state = loadState();
  state.currentUser.activeSos = true;
  state.currentUser.isTestSos = isTestSos;
  state.currentUser.emergencyType = silentMode ? 'Silent SOS' : emergencyType;
  state.currentUser.silentMode = silentMode;
  state.currentUser.sosTimestamp = Date.now();
  state.currentUser.dispatchedVehicleId = null;
  saveState(state);
  return state;
}

export function cancelCurrentUserSos() {
  const state = loadState();
  const wasActive = state.currentUser.activeSos;
  state.currentUser.activeSos = false;
  state.currentUser.isTestSos = false;
  state.currentUser.sosTimestamp = null;
  const assignedVeh = state.currentUser.dispatchedVehicleId;
  state.currentUser.dispatchedVehicleId = null;

  if (assignedVeh) {
    const vehicle = state.vehicles.find((v) => v.id === assignedVeh);
    if (vehicle && vehicle.assignedUserId === state.currentUser.id) {
      vehicle.status = 'Available';
      vehicle.assignedUserId = null;
    }
  }

  if (wasActive) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    state.history.unshift({
      id: `hist-${Date.now()}`,
      time: `${hh}:${mm}`,
      user: state.currentUser.registered ? state.currentUser.name : 'Guest User',
      vehicle: assignedVeh || 'Standby',
      responseTime: '2 mins',
      outcome: 'Resolved',
    });
  }

  saveState(state);
  return state;
}

export function registerCurrentUser(details) {
  const state = loadState();
  const technaId =
    state.currentUser.technaId ||
    generateUniqueTechNaId(details.name, state.registeredProfiles);

  const areaCenter = AREA_CENTERS[details.area] || BLOEMFONTEIN_CENTER;

  const updatedProfile = {
    ...state.currentUser,
    ...details,
    technaId,
    address: details.area || details.address || 'Bloemfontein CBD',
    lat: areaCenter[0],
    lng: areaCenter[1],
    tagConnected: details.deviceType === 'TechNa SOS Tag',
    deviceStatus: details.deviceType || 'TechNa SOS Tag',
    registered: true,
  };

  state.currentUser = updatedProfile;
  state.registeredProfiles[technaId] = {
    technaId,
    name: updatedProfile.name,
    phone: updatedProfile.phone,
    emergencyContactName: updatedProfile.emergencyContactName,
    emergencyContactPhone: updatedProfile.emergencyContactPhone,
    medicalInfo: updatedProfile.medicalInfo,
    area: updatedProfile.area,
    deviceType: updatedProfile.deviceType,
    deviceSerial: updatedProfile.deviceSerial,
    lat: updatedProfile.lat,
    lng: updatedProfile.lng,
  };

  saveState(state);
  return state;
}

export function pairUserByUniqueId(inputId) {
  const state = loadState();
  const cleanId = inputId.trim().toUpperCase();
  if (!cleanId) return { ok: false, error: 'Please enter your TechNa ID (e.g. TN-847291).' };

  const saved = state.registeredProfiles?.[cleanId];
  const matchedOther = state.users.find((u) => u.technaId?.toUpperCase() === cleanId);

  if (saved) {
    state.currentUser = {
      ...state.currentUser,
      ...saved,
      technaId: cleanId,
      registered: true,
      gpsPaired: true,
      tagConnected: true,
      deviceStatus: saved.deviceType || 'TechNa SOS Tag',
    };
  } else if (matchedOther) {
    state.currentUser = {
      ...state.currentUser,
      technaId: cleanId,
      name: matchedOther.name,
      phone: matchedOther.phone,
      area: matchedOther.area,
      address: matchedOther.address,
      lat: matchedOther.lat,
      lng: matchedOther.lng,
      deviceType: matchedOther.deviceType || 'TechNa SOS Tag',
      registered: true,
      gpsPaired: true,
      tagConnected: true,
      deviceStatus: matchedOther.deviceType || 'TechNa SOS Tag',
    };
  } else {
    state.currentUser = {
      ...state.currentUser,
      technaId: cleanId,
      registered: true,
      gpsPaired: true,
      tagConnected: true,
      deviceStatus: state.currentUser.deviceType || 'TechNa SOS Tag',
    };
  }

  saveState(state);
  return { ok: true, state };
}

export function setTagPaired(connected) {
  const state = loadState();
  state.currentUser.tagConnected = connected;
  state.currentUser.gpsPaired = connected;
  state.currentUser.deviceStatus = connected ? 'TechNa SOS Tag' : 'My Phone GPS';
  saveState(state);
  return state;
}

export function registerVehicleDevice({ vehicleId, driverName, driverPhone, plateNumber, deviceSerial }) {
  const state = loadState();
  const cleanId = (vehicleId || '').trim() || `Vehicle ${state.vehicles.length + 10}`;
  const existing = state.vehicles.find((v) => v.id.toLowerCase() === cleanId.toLowerCase());

  if (existing) {
    existing.driver = driverName.trim() || existing.driver;
    existing.phone = driverPhone.trim() || existing.phone;
    existing.plateNumber = plateNumber.trim() || existing.plateNumber;
    existing.deviceSerial = deviceSerial.trim() || existing.deviceSerial;
    existing.status = 'Available';
  } else {
    state.vehicles.push({
      id: cleanId,
      driver: driverName.trim() || 'Patrol Officer',
      phone: driverPhone.trim() || '+27 71 800 0012',
      plateNumber: plateNumber.trim() || 'FGT 120 FS',
      deviceSerial: deviceSerial.trim() || `TN-VEH-${Math.floor(1000 + Math.random() * 9000)}`,
      area: 'Bloemfontein CBD',
      lat: -29.1195 + (Math.random() - 0.5) * 0.012,
      lng: 26.2110 + (Math.random() - 0.5) * 0.012,
      speed: 38,
      fuelBattery: '96%',
      status: 'Available',
      assignedUserId: null,
    });
    state.stats.vehiclesOnlineCount = Math.max(state.vehicles.length, state.stats.vehiclesOnlineCount + 1);
  }

  // Also add or update driver in Who Is On Duty roster
  const existingDriver = state.drivers.find(
    (d) => d.name.toLowerCase() === (driverName || '').trim().toLowerCase()
  );
  if (existingDriver) {
    existingDriver.vehicle = cleanId;
    existingDriver.status = 'ON DUTY';
  } else if (driverName && driverName.trim()) {
    state.drivers.unshift({
      id: `drv-${Date.now()}`,
      name: driverName.trim(),
      vehicle: cleanId,
      shift: 'Day (06:00–18:00)',
      status: 'ON DUTY',
    });
  }

  saveState(state);
  return state;
}

export function toggleDriverShift(driverId, targetStatus) {
  const state = loadState();
  const drv = state.drivers.find((d) => d.id === driverId);
  if (drv) {
    drv.status = targetStatus;
    saveState(state);
  }
  return state;
}

export function assignVehicleToDriver(driverId, vehicleId) {
  const state = loadState();
  const drv = state.drivers.find((d) => d.id === driverId);
  if (drv && vehicleId) {
    drv.vehicle = vehicleId;
    const veh = state.vehicles.find((v) => v.id === vehicleId);
    if (veh) {
      veh.driver = drv.name;
    }
    saveState(state);
  }
  return state;
}

export function dispatchVehicleToUser(vehicleId, userId) {
  const state = loadState();
  const vehicle = state.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) return state;

  let targetUser = null;
  if (userId === state.currentUser.id) {
    targetUser = state.currentUser;
  } else {
    targetUser = state.users.find((u) => u.id === userId);
  }
  if (!targetUser) return state;

  vehicle.status = 'On Route';
  vehicle.assignedUserId = targetUser.id;
  targetUser.dispatchedVehicleId = vehicle.id;

  const km = haversineKm(targetUser.lat, targetUser.lng, vehicle.lat, vehicle.lng);
  const eta = calculateEtaMinutes(km);
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  state.history.unshift({
    id: `hist-${Date.now()}`,
    time: `${hh}:${mm}`,
    user: targetUser.name || 'App User',
    vehicle: vehicle.id,
    responseTime: `${eta} mins`,
    outcome: 'Dispatched',
  });

  saveState(state);
  return state;
}

export function resolveHistoryOrAlert(userId, outcome = 'Resolved') {
  const state = loadState();
  if (userId === state.currentUser.id) {
    state.currentUser.activeSos = false;
    state.currentUser.sosTimestamp = null;
    state.currentUser.dispatchedVehicleId = null;
  } else {
    const u = state.users.find((item) => item.id === userId);
    if (u) {
      u.activeSos = false;
      u.emergencyType = 'None';
      u.sosTimestamp = null;
      u.dispatchedVehicleId = null;
    }
  }
  state.vehicles.forEach((v) => {
    if (v.assignedUserId === userId) {
      v.status = 'Available';
      v.assignedUserId = null;
    }
  });
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const target = userId === state.currentUser.id ? state.currentUser : state.users.find((i) => i.id === userId);
  if (target) {
    state.history.unshift({
      id: `hist-${Date.now()}`,
      time: `${hh}:${mm}`,
      user: target.name,
      vehicle: 'Control Room',
      responseTime: '4 mins',
      outcome,
    });
  }
  saveState(state);
  return state;
}

export function triggerGeofenceAlertForUser(user) {
  const state = loadState();
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  state.geofenceAlerts.unshift({
    id: `geo-${Date.now()}`,
    text: `User left Home Zone — ${user.name} (${user.technaId || 'APP'}) left ${user.area || 'Home Zone'} at ${hh}:${mm}`,
    userId: user.id,
    lat: user.lat,
    lng: user.lng,
    checked: false,
  });
  saveState(state);
  return state;
}

/**
 * Simulates real-time movement every 3 seconds around Bloemfontein.
 */
export function tickLiveMovement() {
  const state = loadState();
  const allUsers = getAllDashboardUsers(state);

  state.vehicles.forEach((vehicle, index) => {
    if (vehicle.status === 'On Route' && vehicle.assignedUserId) {
      const target = allUsers.find((u) => u.id === vehicle.assignedUserId);
      if (target) {
        const dLat = target.lat - vehicle.lat;
        const dLng = target.lng - vehicle.lng;
        const dist = Math.sqrt(dLat * dLat + dLng * dLng);
        if (dist > 0.0008) {
          vehicle.lat += dLat * 0.14;
          vehicle.lng += dLng * 0.14;
          vehicle.speed = 52 + (index % 3) * 4;
          return;
        }
      }
    }
    const phase = Date.now() / 6000 + index * 1.7;
    vehicle.lat += Math.sin(phase) * 0.00028;
    vehicle.lng += Math.cos(phase * 0.9) * 0.00032;
    vehicle.speed = Math.max(20, Math.min(62, vehicle.speed + Math.round(Math.sin(phase) * 3)));
  });

  const t = Date.now() / 8000;
  state.currentUser.lat = Number((state.currentUser.lat + Math.sin(t) * 0.00008).toFixed(6));
  state.currentUser.lng = Number((state.currentUser.lng + Math.cos(t) * 0.00008).toFixed(6));

  state.users.forEach((u, idx) => {
    u.lat = Number((u.lat + Math.cos(t + idx) * 0.00009).toFixed(6));
    u.lng = Number((u.lng + Math.sin(t + idx) * 0.00009).toFixed(6));
  });

  saveState(state);
  return state;
}
