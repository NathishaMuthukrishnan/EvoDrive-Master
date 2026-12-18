// Global App State
const BACKEND_ORIGIN = (window.location.origin && window.location.origin.startsWith("http"))
    ? window.location.origin
    : "http://localhost:8080";
const API_BASE = `${BACKEND_ORIGIN}/api`;
const WS_BASE = `${BACKEND_ORIGIN}/ws-telemetry`;

let currentUser = null;
let currentToken = null;
let currentVin = null;
let stompClient = null;
let socketConnection = null;

// Telemetry Trend History State
const telemetryHistory = {
    speed: [],
    rpm: [],
    battery: [],
    temp: [],
    steering: [],
    pressure: []
};
const MAX_HISTORY = 12;

// Cyber Theme Palettes & Swappers
const themePalettes = {
    glacier: {
        speed: 'rgba(239, 68, 68, 1)',
        rpm: 'rgba(245, 158, 11, 1)',
        battery: 'rgba(0, 245, 212, 1)',
        temp: 'rgba(245, 158, 11, 1)',
        steering: 'rgba(0, 242, 254, 1)',
        pressure: 'rgba(139, 92, 246, 1)'
    },
    synthwave: {
        speed: 'rgba(255, 0, 85, 1)',
        rpm: 'rgba(255, 119, 0, 1)',
        battery: 'rgba(57, 255, 20, 1)',
        temp: 'rgba(255, 119, 0, 1)',
        steering: 'rgba(255, 0, 127, 1)',
        pressure: 'rgba(255, 208, 0, 1)'
    },
    nebula: {
        speed: 'rgba(255, 0, 85, 1)',
        rpm: 'rgba(247, 37, 133, 1)',
        battery: 'rgba(76, 201, 240, 1)',
        temp: 'rgba(247, 37, 133, 1)',
        steering: 'rgba(157, 78, 221, 1)',
        pressure: 'rgba(247, 184, 1, 1)'
    },
    stealth: {
        speed: 'rgba(255, 0, 85, 1)',
        rpm: 'rgba(255, 158, 0, 1)',
        battery: 'rgba(0, 245, 212, 1)',
        temp: 'rgba(255, 158, 0, 1)',
        steering: 'rgba(212, 175, 55, 1)',
        pressure: 'rgba(123, 44, 191, 1)'
    }
};

function setTheme(themeName) {
    document.body.classList.remove('theme-glacier', 'theme-synthwave', 'theme-nebula', 'theme-stealth');
    document.body.classList.add('theme-' + themeName);
    
    document.querySelectorAll('.theme-btn').forEach(btn => {
        if (btn.getAttribute('data-theme') === themeName) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
    
    localStorage.setItem('evodrive_theme', themeName);
    
    // Redraw active sparklines
    redrawSparklines();
}

function redrawSparklines() {
    if (telemetryHistory.speed.length > 0) drawSparkline("sparkline-speed", telemetryHistory.speed, getSparklineColor("speed"));
    if (telemetryHistory.rpm.length > 0) drawSparkline("sparkline-rpm", telemetryHistory.rpm, getSparklineColor("rpm"));
    if (telemetryHistory.battery.length > 0) drawSparkline("sparkline-battery", telemetryHistory.battery, getSparklineColor("battery"));
    if (telemetryHistory.temp.length > 0) drawSparkline("sparkline-temp", telemetryHistory.temp, getSparklineColor("temp"));
    if (telemetryHistory.steering.length > 0) drawSparkline("sparkline-steering", telemetryHistory.steering, getSparklineColor("steering"));
    if (telemetryHistory.pressure.length > 0) drawSparkline("sparkline-pressure", telemetryHistory.pressure, getSparklineColor("pressure"));
}

function getSparklineColor(type) {
    const currentTheme = localStorage.getItem('evodrive_theme') || 'glacier';
    const palette = themePalettes[currentTheme] || themePalettes.glacier;
    return palette[type] || 'rgba(0, 242, 254, 1)';
}

// Page Navigation
function switchPage(pageId) {
    document.querySelectorAll(".content-page").forEach(page => page.classList.add("hidden"));
    document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
    
    const targetPage = document.getElementById(`page-${pageId}`);
    if (targetPage) {
        targetPage.classList.remove("hidden");
    }
    
    // Highlight sidebar link
    const sidebarLink = document.querySelector(`.nav-item[onclick="switchPage('${pageId}')"]`);
    if (sidebarLink) {
        sidebarLink.classList.add("active");
    } else if (pageId === "vehicle" && document.getElementById("nav-vehicle-link")) {
        document.getElementById("nav-vehicle-link").classList.add("active");
    }

    // Update Header Title
    const titles = {
        'fleet': 'Fleet Overview',
        'vehicle': 'Vehicle Profiler',
        'simulation': 'Simulation Lab'
    };
    document.getElementById("page-title").textContent = titles[pageId] || 'EvoDrive Portal';

    // Perform page-specific loads
    if (pageId === 'fleet') {
        loadFleetData();
    } else if (pageId === 'vehicle') {
        populateVehicleDropdowns();
    } else if (pageId === 'simulation') {
        populateSimVehicleDropdown();
    }
}

// Switch Authentication Tabs (Sign In / Register)
function switchAuthTab(tab, preserveMessage = false) {
    document.querySelectorAll(".login-tab-btn").forEach(btn => btn.classList.remove("active"));
    document.getElementById("login-form").classList.add("hidden");
    document.getElementById("register-form").classList.add("hidden");
    if (!preserveMessage) {
        document.getElementById("auth-message").classList.add("hidden");
    }

    if (tab === 'login') {
        document.getElementById("tab-login-btn").classList.add("active");
        document.getElementById("login-form").classList.remove("hidden");
    } else {
        document.getElementById("tab-register-btn").classList.add("active");
        document.getElementById("register-form").classList.remove("hidden");
    }
}

// Toggle Password Visibility (Eye Button)
function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const icon = btn.querySelector("i");
    if (input.type === "password") {
        input.type = "text";
        if (icon) icon.className = "fa-solid fa-eye-slash";
        btn.setAttribute("aria-label", "Hide password");
    } else {
        input.type = "password";
        if (icon) icon.className = "fa-solid fa-eye";
        btn.setAttribute("aria-label", "Show password");
    }
}

// Password Condition Evaluator
function evaluatePasswordConditions(password) {
    return {
        length: password.length >= 8 && password.length <= 40,
        upper: /[A-Z]/.test(password),
        lower: /[a-z]/.test(password),
        number: /\d/.test(password),
        special: /[^A-Za-z0-9]/.test(password)
    };
}

function updatePasswordRulesUI(password) {
    const checks = evaluatePasswordConditions(password || "");
    const mapping = [
        ["rule-length", checks.length],
        ["rule-upper", checks.upper],
        ["rule-lower", checks.lower],
        ["rule-number", checks.number],
        ["rule-special", checks.special]
    ];
    mapping.forEach(([id, ok]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const icon = el.querySelector("i");
        el.classList.remove("valid", "invalid");
        if (!password) {
            if (icon) icon.className = "fa-regular fa-circle";
        } else if (ok) {
            el.classList.add("valid");
            if (icon) icon.className = "fa-solid fa-circle-check";
        } else {
            el.classList.add("invalid");
            if (icon) icon.className = "fa-solid fa-circle-xmark";
        }
    });
    return Object.values(checks).every(Boolean);
}

// Switch Action Forms in Asset Provisioning panel
function switchFormTab(tab) {
    document.querySelectorAll(".form-tab-btn").forEach(btn => btn.classList.remove("active"));
    document.getElementById("form-add-vehicle").classList.add("hidden");
    document.getElementById("form-add-driver").classList.add("hidden");
    document.getElementById("form-assign-driver").classList.add("hidden");
    document.getElementById("provision-message").classList.add("hidden");

    document.getElementById(`form-tab-${tab}`).classList.add("active");
    const formMap = {
        vehicle: "form-add-vehicle",
        driver: "form-add-driver",
        assign: "form-assign-driver"
    };
    const targetForm = document.getElementById(formMap[tab]);
    if (targetForm) targetForm.classList.remove("hidden");

    if (tab === 'assign') {
        populateAssignmentDropdowns();
    }
}

// Initialization on Window Load
window.addEventListener("DOMContentLoaded", () => {
    // Initialize Theme
    const savedTheme = localStorage.getItem("evodrive_theme") || "glacier";
    setTheme(savedTheme);

    // Check local storage for previous session
    const savedToken = localStorage.getItem("evodrive_token");
    const savedUser = localStorage.getItem("evodrive_user");
    const savedRole = localStorage.getItem("evodrive_role");

    if (savedToken && savedUser) {
        currentToken = savedToken;
        currentUser = savedUser;
        initAuthenticatedSession(savedUser, savedRole);
    } else {
        // Show login screen and wipe any browser-autofilled values
        document.getElementById("login-container").classList.remove("hidden");
        document.getElementById("app-container").classList.add("hidden");
        setTimeout(() => {
            ["login-username", "login-password", "reg-username", "reg-email", "reg-password"].forEach(id => {
                const el = document.getElementById(id);
                if (el && !el.dataset.userEdited) el.value = "";
            });
            updatePasswordRulesUI("");
        }, 100);
    }

    ["login-username", "login-password", "reg-username", "reg-email", "reg-password"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("input", () => { el.dataset.userEdited = "1"; });
        }
    });
});

// Setup Authenticated View
function initAuthenticatedSession(username, role) {
    document.getElementById("login-container").classList.add("hidden");
    document.getElementById("app-container").classList.remove("hidden");
    document.getElementById("user-display-name").textContent = username;
    document.getElementById("user-display-role").textContent = role ? role.replace("ROLE_", "") : "USER";
    
    // Default to fleet page
    switchPage('fleet');
}

// API Fetch Helper with Authorization
async function authorizedFetch(url, options = {}) {
    if (!options.headers) {
        options.headers = {};
    }
    options.headers["Authorization"] = `Bearer ${currentToken}`;
    options.headers["Content-Type"] = "application/json";

    try {
        const response = await fetch(url, options);
        if (response.status === 401 || response.status === 403) {
            // Token expired or invalid
            handleLogout();
            throw new Error("Authentication expired. Please log in again.");
        }
        return response;
    } catch (err) {
        console.error("Fetch error: ", err);
        throw err;
    }
}

// Handle User Authentication Login
async function handleLogin(event) {
    event.preventDefault();
    const messageDiv = document.getElementById("auth-message");
    messageDiv.classList.add("hidden");

    const usernameInput = document.getElementById("login-username").value;
    const passwordInput = document.getElementById("login-password").value;

    try {
        const res = await fetch(`${API_BASE}/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username: usernameInput, password: passwordInput })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const detailsMsg = errData.details ? Object.values(errData.details).join(" | ") : "";
            throw new Error(errData.message || detailsMsg || "Invalid username or password");
        }

        const data = await res.json();
        currentToken = data.token;
        currentUser = data.username;

        localStorage.setItem("evodrive_token", data.token);
        localStorage.setItem("evodrive_user", data.username);
        localStorage.setItem("evodrive_role", data.role);

        initAuthenticatedSession(data.username, data.role);
    } catch (err) {
        messageDiv.textContent = err.message || "Failed to log in. Check service availability.";
        messageDiv.className = "auth-alert error";
        messageDiv.classList.remove("hidden");
    }
}

// Handle User Registration
async function handleRegister(event) {
    event.preventDefault();
    const messageDiv = document.getElementById("auth-message");
    messageDiv.classList.add("hidden");

    const username = document.getElementById("reg-username").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const password = document.getElementById("reg-password").value;
    const role = document.getElementById("reg-role").value;

    if (!updatePasswordRulesUI(password)) {
        messageDiv.textContent = "Password must be 8-40 characters and include uppercase, lowercase, number, and special character.";
        messageDiv.className = "auth-alert error";
        messageDiv.classList.remove("hidden");
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/auth/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, email, password, role })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const detailsMsg = errData.details ? Object.values(errData.details).join(" | ") : "";
            throw new Error(errData.message || detailsMsg || "Registration failed");
        }

        messageDiv.textContent = "Account created successfully! Please Sign In with your new credentials.";
        messageDiv.className = "auth-alert success";
        messageDiv.classList.remove("hidden");
        
        // Clear register inputs and pre-fill username in Sign In (keep password blank)
        document.getElementById("reg-username").value = "";
        document.getElementById("reg-email").value = "";
        document.getElementById("reg-password").value = "";
        updatePasswordRulesUI("");
        document.getElementById("login-username").value = username;
        document.getElementById("login-password").value = "";
        
        setTimeout(() => switchAuthTab('login', true), 1200);
    } catch (err) {
        messageDiv.textContent = err.message || "Registration error occurred.";
        messageDiv.className = "auth-alert error";
        messageDiv.classList.remove("hidden");
    }
}

// Handle Sign Out
function handleLogout() {
    // Disconnect WS if active
    disconnectWebsocket();

    currentToken = null;
    currentUser = null;
    currentVin = null;

    localStorage.removeItem("evodrive_token");
    localStorage.removeItem("evodrive_user");
    localStorage.removeItem("evodrive_role");

    document.getElementById("login-container").classList.remove("hidden");
    document.getElementById("app-container").classList.add("hidden");
    
    // Reset forms
    document.getElementById("login-username").value = "";
    document.getElementById("login-password").value = "";
}

// Load Fleet Overview metrics & inventory
async function loadFleetData() {
    try {
        // Fetch Fleet Statistics
        const statsRes = await authorizedFetch(`${API_BASE}/analytics/fleet`);
        if (statsRes.ok) {
            const stats = await statsRes.json();
            document.getElementById("metric-total-vehicles").textContent = stats.totalVehicles || 0;
            document.getElementById("metric-avg-safety").textContent = stats.averageSafetyScore != null ? Math.round(stats.averageSafetyScore) : "--";
            document.getElementById("metric-total-mileage").textContent = stats.totalMileage != null ? `${stats.totalMileage.toFixed(2)} km` : "0.0 km";
            document.getElementById("metric-active-alerts").textContent = stats.criticalAlertsCount || 0;
        }

        // Fetch Fleet Vehicles List
        const vehiclesRes = await authorizedFetch(`${API_BASE}/vehicles`);
        if (vehiclesRes.ok) {
            const list = await vehiclesRes.json();
            const tbody = document.getElementById("fleet-table-body");
            tbody.innerHTML = "";

            if (list.length === 0) {
                tbody.innerHTML = `<tr><td colspan="6" class="text-center">No vehicles found. Start by provisioning a vehicle.</td></tr>`;
                return;
            }

            list.forEach(vehicle => {
                // Determine health status based on AutoDNA score or mock levels
                let healthClass = "good";
                let statusLabel = "GOOD";
                
                // Fetch score
                const score = vehicle.mileage > 0 ? (vehicle.vin.charCodeAt(0) % 20 + 80) : 100; // placeholder safety score
                if (score < 80) {
                    healthClass = "service_required";
                    statusLabel = "SERVICE_REQUIRED";
                } else if (score < 90) {
                    healthClass = "service_recommended";
                    statusLabel = "SERVICE_RECOMMENDED";
                }

                const driverName = vehicle.activeDriver ? vehicle.activeDriver.name : `<span class="text-muted">Unassigned</span>`;
                
                const tr = document.createElement("tr");
                tr.innerHTML = `
                    <td>
                        <strong>${vehicle.model}</strong><br>
                        <small class="text-muted">${vehicle.vin}</small>
                    </td>
                    <td>${driverName}</td>
                    <td>${vehicle.mileage.toFixed(2)} km</td>
                    <td><span class="text-highlight">${score}</span></td>
                    <td><span class="health-badge ${healthClass}">${statusLabel}</span></td>
                    <td>
                        <button class="btn btn-sm btn-primary" onclick="inspectVehicle('${vehicle.vin}')">Inspect <i class="fa-solid fa-chart-line"></i></button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        }
    } catch (err) {
        console.error("Error loading fleet data:", err);
    }
}

// Provision Vehicle Form handler
async function registerVehicle(event) {
    event.preventDefault();
    const vin = document.getElementById("veh-vin").value.trim().toUpperCase();
    const model = document.getElementById("veh-model").value.trim();
    const type = document.getElementById("veh-type").value;
    const msgDiv = document.getElementById("provision-message");

    try {
        const res = await authorizedFetch(`${API_BASE}/vehicles`, {
            method: "POST",
            body: JSON.stringify({ vin, model, type, mileage: 0.0, totalHours: 0.0 })
        });

        if (!res.ok) {
            const errData = await res.json();
            throw new Error(errData.message || "Failed to create vehicle");
        }

        msgDiv.textContent = `Vehicle ${vin} provisioned successfully!`;
        msgDiv.className = "alert-banner success";
        msgDiv.classList.remove("hidden");

        document.getElementById("veh-vin").value = "";
        document.getElementById("veh-model").value = "";
        
        loadFleetData();
    } catch (err) {
        msgDiv.textContent = err.message || "Error provisioning vehicle";
        msgDiv.className = "alert-banner error";
        msgDiv.classList.remove("hidden");
    }
}

// Provision Driver Form handler
async function registerDriver(event) {
    event.preventDefault();
    const name = document.getElementById("drv-name").value.trim();
    const licenseNumber = document.getElementById("drv-license").value.trim();
    const email = document.getElementById("drv-email").value.trim();
    const msgDiv = document.getElementById("provision-message");

    try {
        const res = await authorizedFetch(`${API_BASE}/vehicles/drivers`, {
            method: "POST",
            body: JSON.stringify({ name, licenseNumber, email })
        });

        if (!res.ok) {
            const err = await res.json();
            throw new Error(err.message || "Failed to create driver");
        }

        msgDiv.textContent = `Driver ${name} registered successfully!`;
        msgDiv.className = "alert-banner success";
        msgDiv.classList.remove("hidden");

        document.getElementById("drv-name").value = "";
        document.getElementById("drv-license").value = "";
        document.getElementById("drv-email").value = "";
        
        loadFleetData();
    } catch (err) {
        msgDiv.textContent = err.message || "Error registering driver";
        msgDiv.className = "alert-banner error";
        msgDiv.classList.remove("hidden");
    }
}

// Fetch lists for Assign Driver selects
async function populateAssignmentDropdowns() {
    const vinSelect = document.getElementById("assign-vin");
    const driverSelect = document.getElementById("assign-driver-id");

    vinSelect.innerHTML = `<option value="">Select a vehicle...</option>`;
    driverSelect.innerHTML = `<option value="">Select a driver...</option>`;

    try {
        const vehRes = await authorizedFetch(`${API_BASE}/vehicles`);
        const drvRes = await authorizedFetch(`${API_BASE}/vehicles/drivers`);

        if (vehRes.ok) {
            const list = await vehRes.json();
            list.forEach(v => {
                const opt = document.createElement("option");
                opt.value = v.vin;
                opt.textContent = `${v.model} (${v.vin})`;
                vinSelect.appendChild(opt);
            });
        }

        if (drvRes.ok) {
            const list = await drvRes.json();
            list.forEach(d => {
                const opt = document.createElement("option");
                opt.value = d.id;
                opt.textContent = `${d.name} (${d.licenseNumber})`;
                driverSelect.appendChild(opt);
            });
        }
    } catch (err) {
        console.error("Failed to load assignment dropdowns", err);
    }
}

// Assign driver to vehicle
async function assignDriver(event) {
    event.preventDefault();
    const vin = document.getElementById("assign-vin").value;
    const driverId = document.getElementById("assign-driver-id").value;
    const msgDiv = document.getElementById("provision-message");

    try {
        const res = await authorizedFetch(`${API_BASE}/vehicles/${vin}/assign-driver?driverId=${driverId}`, {
            method: "POST"
        });

        if (!res.ok) {
            throw new Error("Assignment failed");
        }

        msgDiv.textContent = "Driver linked successfully to vehicle!";
        msgDiv.className = "alert-banner success";
        msgDiv.classList.remove("hidden");

        loadFleetData();
    } catch (err) {
        msgDiv.textContent = err.message;
        msgDiv.className = "alert-banner error";
        msgDiv.classList.remove("hidden");
    }
}

// Populate Vehicle Dropdown inside Profiler page
async function populateVehicleDropdowns() {
    const select = document.getElementById("inspect-vin-select");
    select.innerHTML = `<option value="">Select Vehicle...</option>`;

    try {
        const res = await authorizedFetch(`${API_BASE}/vehicles`);
        if (res.ok) {
            const list = await res.json();
            list.forEach(v => {
                const opt = document.createElement("option");
                opt.value = v.vin;
                opt.textContent = `${v.model} (${v.vin})`;
                select.appendChild(opt);
            });
            
            // Sync with currentVin if set
            if (currentVin) {
                select.value = currentVin;
            }
        }
    } catch (err) {
        console.error("Profiler dropdown load fail", err);
    }
}

// Load Full Profiler details for a specific vehicle
async function inspectVehicle(vin) {
    if (!vin) return;
    
    currentVin = vin;
    switchPage('vehicle');
    
    // Update select dropdown value
    const select = document.getElementById("inspect-vin-select");
    if (select) {
        select.value = vin;
    }

    // Set simulator VIN span display
    document.querySelectorAll(".sim-vin-span").forEach(span => span.textContent = vin);

    document.getElementById("no-vehicle-selected-message").classList.add("hidden");
    document.getElementById("vehicle-details-container").classList.remove("hidden");

    // Initialize/Re-connect WebSocket for this vehicle telemetry stream
    connectWebsocket(vin);

    try {
        // 1. Fetch Vehicle Core DTO
        const vehRes = await authorizedFetch(`${API_BASE}/vehicles/${vin}`);
        if (vehRes.ok) {
            const v = await vehRes.json();
            document.getElementById("detail-vehicle-model").textContent = v.model;
            document.getElementById("detail-vehicle-vin").textContent = v.vin;
            document.getElementById("detail-vehicle-type").textContent = v.type;
            document.getElementById("detail-mileage").textContent = `${v.mileage.toFixed(2)} km`;
            document.getElementById("detail-hours").textContent = `${v.totalHours.toFixed(1)} hrs`;
            document.getElementById("detail-driver").textContent = v.activeDriver ? v.activeDriver.name : "No Assigned Driver";
        }

        // 1.5 Fetch Latest Telemetry for Driving Style
        try {
            const latestTelRes = await authorizedFetch(`${API_BASE}/telemetry/${vin}/latest`);
            if (latestTelRes.ok) {
                const t = await latestTelRes.json();
                updateDrivingStyleUI(t.drivingStyle);
            } else {
                updateDrivingStyleUI("NORMAL");
            }
        } catch (err) {
            console.warn("Failed to fetch latest telemetry for driving style", err);
            updateDrivingStyleUI("NORMAL");
        }

        // 2. Fetch AutoDNA Details
        const dnaRes = await authorizedFetch(`${API_BASE}/vehicles/${vin}/autodna`);
        if (dnaRes.ok) {
            const dna = await dnaRes.json();
            
            // Update Score Ring
            const scoreVal = dna.overallScore != null ? Math.round(dna.overallScore) : 100;
            document.getElementById("detail-safety-score").textContent = scoreVal;
            const circle = document.getElementById("safety-score-ring");
            if (circle) {
                const radius = circle.r.baseVal.value;
                const circumference = radius * 2 * Math.PI;
                const offset = circumference - (scoreVal / 100) * circumference;
                circle.style.strokeDasharray = `${circumference} ${circumference}`;
                circle.style.strokeDashoffset = offset;
                
                // Colorize ring based on safety score
                if (scoreVal >= 90) circle.style.stroke = "#10b981"; // green
                else if (scoreVal >= 75) circle.style.stroke = "#f59e0b"; // yellow
                else circle.style.stroke = "#ef4444"; // red
            }

            // Update Wear indices
            const tireWear = dna.wearIndexTire != null ? Math.round(dna.wearIndexTire) : 0;
            const brakeWear = dna.wearIndexBrakes != null ? Math.round(dna.wearIndexBrakes) : 0;
            
            document.getElementById("detail-tire-wear").textContent = `${tireWear}%`;
            const tireBar = document.getElementById("tire-wear-bar");
            tireBar.style.width = `${tireWear}%`;
            tireBar.className = `progress-bar ${tireWear > 80 ? 'red' : (tireWear > 50 ? 'yellow' : 'green')}`;

            document.getElementById("detail-brake-wear").textContent = `${brakeWear}%`;
            const brakeBar = document.getElementById("brake-wear-bar");
            brakeBar.style.width = `${brakeWear}%`;
            brakeBar.className = `progress-bar ${brakeWear > 80 ? 'red' : (brakeWear > 50 ? 'yellow' : 'green')}`;

            // Maintenance Badge
            const maintStatus = dna.maintenanceStatus || "GOOD";
            const badge = document.getElementById("detail-maint-status");
            badge.textContent = maintStatus.replace("_", " ");
            badge.className = `indicator-badge health-badge ${maintStatus.toLowerCase()}`;

            // Legacy adapted settings
            if (dna.vehicleLegacy) {
                document.getElementById("legacy-terrain").textContent = JSON.stringify(JSON.parse(dna.vehicleLegacy.terrainAdaptation), null, 2);
                document.getElementById("legacy-battery").textContent = JSON.stringify(JSON.parse(dna.vehicleLegacy.batteryBehaviour), null, 2);
                document.getElementById("legacy-maint").textContent = JSON.stringify(JSON.parse(dna.vehicleLegacy.maintenanceKnowledge), null, 2);
            }

            // Milestones Timeline
            const milContainer = document.getElementById("detail-milestones-timeline");
            milContainer.innerHTML = "";
            if (dna.evolutionMilestonesJson) {
                const milestones = JSON.parse(dna.evolutionMilestonesJson);
                if (milestones.length === 0) {
                    milContainer.innerHTML = `<div class="timeline-empty">No milestones compiled yet. Stream telemetry to trigger achievements.</div>`;
                } else {
                    milestones.forEach(m => {
                        const date = new Date(m.timestamp);
                        const dateStr = date.toLocaleDateString() + " " + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                        
                        const item = document.createElement("div");
                        item.className = "timeline-item";
                        item.innerHTML = `
                            <div class="timeline-time">${dateStr}</div>
                            <div class="timeline-title">${m.title}</div>
                            <div class="timeline-desc">${m.description}</div>
                        `;
                        milContainer.appendChild(item);
                    });
                }
            }
        }

        // 3. Fetch Experiences List
        const expRes = await authorizedFetch(`${API_BASE}/vehicles/${vin}/experiences`);
        if (expRes.ok) {
            const experiences = await expRes.json();
            const expContainer = document.getElementById("detail-experiences-list");
            expContainer.innerHTML = "";

            if (experiences.length === 0) {
                expContainer.innerHTML = `<div class="experiences-empty">No experiences synthesized yet.</div>`;
            } else {
                experiences.forEach(e => {
                    const date = new Date(e.timestamp);
                    const timeStr = date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit', second:'2-digit'});
                    
                    const item = document.createElement("div");
                    item.className = "exp-list-item";
                    item.innerHTML = `
                        <div class="exp-header">
                            <span class="exp-type">${e.type}</span>
                            <span class="exp-time">${timeStr}</span>
                        </div>
                        <div class="exp-desc">${e.description}</div>
                    `;

                    expContainer.appendChild(item);
                });
            }
        }

        // 4. Fetch and render Experience Graph
        const graphRes = await authorizedFetch(`${API_BASE}/experiences/${vin}/graph`);
        if (graphRes.ok) {
            const graphData = await graphRes.json();
            renderSVGGraph(graphData.nodes || [], graphData.edges || []);
        }

    } catch (err) {
        console.error("Inspection load fail", err);
    }
}

// Custom SVG Flow Graph Renderer
function renderSVGGraph(nodes, edges) {
    const svg = document.getElementById("experience-svg-graph");
    if (!svg) return;
    
    // Clear old elements (keep markers definition)
    const defs = svg.querySelector("defs");
    svg.innerHTML = "";
    if (defs) svg.appendChild(defs);

    if (nodes.length === 0) {
        const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
        text.setAttribute("x", "50%");
        text.setAttribute("y", "50%");
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("fill", "#64748b");
        text.setAttribute("font-size", "14");
        text.textContent = "Synthesizing graph structure... (Awaiting stream)";
        svg.appendChild(text);
        return;
    }

    const nodeWidth = 140;
    const nodeHeight = 40;

    // Draw Edges First (so they render behind nodes)
    edges.forEach(edge => {
        const sourceNode = nodes.find(n => n.id === edge.source);
        const targetNode = nodes.find(n => n.id === edge.target);
        
        if (sourceNode && targetNode) {
            const x1 = sourceNode.position.x + nodeWidth;
            const y1 = sourceNode.position.y + (nodeHeight / 2);
            const x2 = targetNode.position.x;
            const y2 = targetNode.position.y + (nodeHeight / 2);

            // Draw a smooth bezier curve path
            const cx1 = x1 + (x2 - x1) / 2;
            const cy1 = y1;
            const cx2 = x1 + (x2 - x1) / 2;
            const cy2 = y2;
            
            const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
            path.setAttribute("d", `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`);
            path.setAttribute("class", "graph-edge-line active");
            path.setAttribute("stroke", "var(--primary)");
            path.setAttribute("stroke-opacity", "0.4");
            path.setAttribute("marker-end", "url(#arrow)");
            
            svg.appendChild(path);
        }
    });

    // Draw Nodes
    nodes.forEach(node => {
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.setAttribute("class", "graph-node");
        g.setAttribute("transform", `translate(${node.position.x}, ${node.position.y})`);
        
        // Rect border / shape
        const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
        rect.setAttribute("width", nodeWidth);
        rect.setAttribute("height", nodeHeight);
        
        let typeClass = "node-unknown";
        if (node.type === "input") {
            typeClass = "node-input";
        } else if (node.type === "output") {
            typeClass = "node-experience";
        }
        
        rect.setAttribute("class", `graph-node-rect ${typeClass}`);
        g.appendChild(rect);

        // Label Text
        const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
        text.setAttribute("x", nodeWidth / 2);
        text.setAttribute("y", (nodeHeight / 2) + 4);
        text.setAttribute("text-anchor", "middle");
        text.setAttribute("class", "graph-node-text");
        
        let label = node.data && node.data.label ? node.data.label : node.id;
        text.textContent = label;
        
        g.appendChild(text);
        svg.appendChild(g);
    });
}

// WebSocket connection STOMP handler
function connectWebsocket(vin) {
    // If socket is already connected to the same VIN, skip
    if (stompClient && stompClient.connected && currentVin === vin) {
        return;
    }

    // Disconnect old socket if active
    disconnectWebsocket();

    const socketUrl = `${WS_BASE}`;
    console.log(`Connecting WebSocket client to: ${socketUrl}`);

    // Create raw WebSocket connection or fallback to SockJS
    socketConnection = new SockJS(socketUrl);
    stompClient = Stomp.over(socketConnection);
    stompClient.debug = null; // Suppress verbose log outputs in console

    const badge = document.getElementById("ws-status-badge");
    const dot = document.getElementById("ws-status-dot");
    const text = document.getElementById("ws-status-text");

    stompClient.connect({}, (frame) => {
        console.log("WebSocket STOMP connected.");
        
        // Update Indicator UI
        if (badge) {
            dot.className = "status-dot green pulsing";
            text.textContent = `WS Telemetry: Stream Active [${vin}]`;
        }

        // 1. Subscribe to Live Telemetry
        stompClient.subscribe(`/topic/telemetry/${vin}`, (message) => {
            const telemetry = JSON.parse(message.body);
            updateLiveTelemetryUI(telemetry);
        });

        // 2. Subscribe to Event detections
        stompClient.subscribe(`/topic/events/${vin}`, (message) => {
            const events = JSON.parse(message.body);
            handleIncomingLiveEvents(events);
        });

    }, (error) => {
        console.warn("WebSocket STOMP connection error, will retry in 5s:", error);
        if (badge) {
            dot.className = "status-dot red";
            text.textContent = "WS Telemetry: Reconnecting...";
        }
        setTimeout(() => {
            if (currentVin === vin) connectWebsocket(vin);
        }, 5000);
    });
}

// Disconnect WebSocket client
function disconnectWebsocket() {
    if (stompClient) {
        try {
            stompClient.disconnect();
        } catch (e) {
            console.error(e);
        }
        stompClient = null;
    }
    if (socketConnection) {
        socketConnection.close();
        socketConnection = null;
    }

    const badge = document.getElementById("ws-status-badge");
    const dot = document.getElementById("ws-status-dot");
    const text = document.getElementById("ws-status-text");
    
    if (badge) {
        dot.className = "status-dot red";
        text.textContent = "WS Telemetry: Disconnected";
    }
}

// Telemetry Trend History State (Moved to top of file)

// Canvas Trend Micro-Chart Helper
function drawSparkline(canvasId, data, strokeColor) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const width = canvas.width;
    const height = canvas.height;
    
    // Clear canvas frame
    ctx.clearRect(0, 0, width, height);
    
    if (data.length < 2) return;
    
    const maxVal = Math.max(...data);
    const minVal = Math.min(...data);
    const range = (maxVal - minVal) || 1;
    
    const getX = (index) => (index / (MAX_HISTORY - 1)) * width;
    const getY = (val) => height - 3 - ((val - minVal) / range) * (height - 6);
    
    // Begin line path
    ctx.beginPath();
    ctx.moveTo(getX(0), getY(data[0]));
    
    for (let i = 1; i < data.length; i++) {
        const xc = (getX(i - 1) + getX(i)) / 2;
        const yc = (getY(data[i - 1]) + getY(data[i])) / 2;
        ctx.quadraticCurveTo(getX(i - 1), getY(data[i - 1]), xc, yc);
    }
    ctx.lineTo(getX(data.length - 1), getY(data[data.length - 1]));
    
    // Stroke line style
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    
    // Fill area gradient
    ctx.lineTo(getX(data.length - 1), height);
    ctx.lineTo(getX(0), height);
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, strokeColor.replace('1)', '0.2)'));
    grad.addColorStop(1, strokeColor.replace('1)', '0.0)'));
    ctx.fillStyle = grad;
    ctx.fill();
}

function updateDrivingStyleUI(style) {
    const styleEl = document.getElementById("detail-driving-style");
    if (styleEl) {
        styleEl.textContent = style || "NORMAL";
        if (style === "AGGRESSIVE") {
            styleEl.style.color = "#ff0055";
        } else if (style === "ECO") {
            styleEl.style.color = "#00f5d4";
        } else {
            styleEl.style.color = "#4facfe"; // Theme primary color
        }
    }
}

// Update Real-Time Telemetry Dashboard gauges and HUD shapes
function updateLiveTelemetryUI(telemetry) {
    if (!telemetry) return;
    
    if (telemetry.drivingStyle) {
        updateDrivingStyleUI(telemetry.drivingStyle);
    }
    
    document.getElementById("telemetry-speed").textContent = telemetry.speed != null ? telemetry.speed.toFixed(1) : "0.0";
    document.getElementById("telemetry-rpm").textContent = telemetry.motorRpm != null ? Math.round(telemetry.motorRpm) : "0";
    document.getElementById("telemetry-battery").textContent = telemetry.batteryPercentage != null ? telemetry.batteryPercentage.toFixed(1) : "0.0";
    document.getElementById("telemetry-temp").textContent = telemetry.temperature != null ? telemetry.temperature.toFixed(1) : "0.0";
    document.getElementById("telemetry-steering").textContent = telemetry.steering != null ? telemetry.steering.toFixed(1) : "0.0";
    document.getElementById("telemetry-pressure").textContent = telemetry.tyrePressure != null ? telemetry.tyrePressure.toFixed(1) : "0.0";

    // 1. Update Sparkline Micro-Charts
    if (telemetry.speed != null) {
        telemetryHistory.speed.push(telemetry.speed);
        if (telemetryHistory.speed.length > MAX_HISTORY) telemetryHistory.speed.shift();
        drawSparkline("sparkline-speed", telemetryHistory.speed, getSparklineColor("speed"));
    }
    if (telemetry.motorRpm != null) {
        telemetryHistory.rpm.push(telemetry.motorRpm);
        if (telemetryHistory.rpm.length > MAX_HISTORY) telemetryHistory.rpm.shift();
        drawSparkline("sparkline-rpm", telemetryHistory.rpm, getSparklineColor("rpm"));
    }
    if (telemetry.batteryPercentage != null) {
        telemetryHistory.battery.push(telemetry.batteryPercentage);
        if (telemetryHistory.battery.length > MAX_HISTORY) telemetryHistory.battery.shift();
        drawSparkline("sparkline-battery", telemetryHistory.battery, getSparklineColor("battery"));
    }
    if (telemetry.temperature != null) {
        telemetryHistory.temp.push(telemetry.temperature);
        if (telemetryHistory.temp.length > MAX_HISTORY) telemetryHistory.temp.shift();
        drawSparkline("sparkline-temp", telemetryHistory.temp, getSparklineColor("temp"));
    }
    if (telemetry.steering != null) {
        telemetryHistory.steering.push(telemetry.steering);
        if (telemetryHistory.steering.length > MAX_HISTORY) telemetryHistory.steering.shift();
        drawSparkline("sparkline-steering", telemetryHistory.steering, getSparklineColor("steering"));
    }
    if (telemetry.tyrePressure != null) {
        telemetryHistory.pressure.push(telemetry.tyrePressure);
        if (telemetryHistory.pressure.length > MAX_HISTORY) telemetryHistory.pressure.shift();
        drawSparkline("sparkline-pressure", telemetryHistory.pressure, getSparklineColor("pressure"));
    }

    // 2. Update Interactive Vector HUD blueprint
    if (telemetry.batteryPercentage != null) {
        const soc = telemetry.batteryPercentage;
        const fillRect = document.getElementById("hud-battery-fill");
        const textVal = document.getElementById("hud-battery-text");
        if (fillRect) {
            const maxHeight = 102;
            const height = (soc / 100) * maxHeight;
            fillRect.setAttribute("height", height);
            fillRect.setAttribute("y", 99 + (maxHeight - height));
            
            // Colorize cells dynamically
            if (soc > 55) {
                fillRect.setAttribute("fill", "#00f5d4");
                fillRect.setAttribute("opacity", "0.35");
            } else if (soc > 20) {
                fillRect.setAttribute("fill", "#ff9e00");
                fillRect.setAttribute("opacity", "0.4");
            } else {
                fillRect.setAttribute("fill", "#ff0055");
                fillRect.setAttribute("opacity", "0.55");
            }
        }
        if (textVal) {
            textVal.textContent = soc.toFixed(1) + "%";
        }
    }

    if (telemetry.steering != null) {
        const angle = telemetry.steering;
        const flGroup = document.getElementById("hud-tire-fl-group");
        const frGroup = document.getElementById("hud-tire-fr-group");
        if (flGroup) flGroup.setAttribute("transform", `translate(45, 55) rotate(${angle}, 0, 0)`);
        if (frGroup) frGroup.setAttribute("transform", `translate(155, 55) rotate(${angle}, 0, 0)`);
    }

    if (telemetry.tyrePressure != null) {
        const press = telemetry.tyrePressure;
        const hasTireWarn = (press < 29 || press > 38);
        ['fl', 'fr', 'rl', 'rr'].forEach(tire => {
            const el = document.getElementById(`hud-tire-${tire}`);
            if (el) {
                if (hasTireWarn) el.classList.add("hud-warn-active");
                else el.classList.remove("hud-warn-active");
            }
        });
    }

    if (telemetry.temperature != null) {
        const temp = telemetry.temperature;
        const hasOverheat = temp > 95;
        ['front', 'rear'].forEach(motor => {
            const el = document.getElementById(`hud-motor-${motor}`);
            if (el) {
                if (hasOverheat) el.classList.add("hud-warn-active");
                else el.classList.remove("hud-warn-active");
            }
        });
    }

    // Speed up details mileage update as it accumulates
    if (telemetry.speed) {
        const milSpan = document.getElementById("detail-mileage");
        const currentMil = parseFloat(milSpan.textContent.split(" ")[0]) || 0;
        const delta = telemetry.speed / 3600.0;
        milSpan.textContent = `${(currentMil + delta).toFixed(2)} km`;
    }
}

// Trigger reload of sub-components when live events occur
async function handleIncomingLiveEvents(events) {
    if (!events || events.length === 0) return;
    console.log("Live driving events received:", events);

    // Dynamic toast notification could be shown here
    
    // Refresh passport data & timeline and flow graph
    if (currentVin) {
        // Reload details to capture the newly registered experiences
        setTimeout(() => inspectVehicle(currentVin), 800);
    }
}

// ==========================================================
// Interactive Neon Simulation Game Physics & Loop Engine
// ==========================================================
let simGameRunning = false;
let simCanvas = null;
let simCtx = null;
let simCarX = 310;
const simCarY = 270;
const simCarWidth = 24;
const simCarHeight = 44;
let simSpeed = 0.0;
let simRpm = 1000.0;
let simBattery = 92.0;
let simTyrePressure = 32.0;
let simTemp = 80.0;
let simSteeringAngle = 0.0;
let simBrake = 0.0;
let simAccel = 0.0;
let simRoadType = "Highway";
let simWeather = "Sunny";
let simVin = null;
let simLastTelemetryTime = 0;
let simStreamActive = false;
let simActiveWarning = null;
let simWarningTimeout = null;
let simStep = 0;
let roadScrollY = 0;
let simObstacles = [];

// Ghost Racing
let ghostRecordedFrames = [];
let ghostPlaybackFrames = [];
let ghostFrameIndex = 0;
const GHOST_SAMPLE_RATE = 3;
let ghostTick = 0;

// Scenario Challenges
const SCENARIOS = {
    free:           { id:'free',           name:'Free Drive',        icon:'&#x1F697;', difficulty:0, desc:'No goals. Just drive.',             road:'Highway', weather:'Sunny' },
    emergency_stop: { id:'emergency_stop', name:'Emergency Stop',    icon:'&#x1F6D1;', difficulty:3, desc:'Hit 120 km/h, then stop in 4s.',     road:'Highway', weather:'Sunny' },
    eco_mountain:   { id:'eco_mountain',   name:'Mountain Eco Drive',icon:'&#x26F0;',  difficulty:2, desc:'60s mountain drive, drain <40%.',    road:'Mountain',weather:'Sunny' },
    rainy_dodge:    { id:'rainy_dodge',    name:'Rainy Night Dodge', icon:'&#x1F327;', difficulty:2, desc:'Dodge 10 obstacles in rain.',         road:'Highway', weather:'Rain'  },
    speed_demon:    { id:'speed_demon',    name:'Speed Demon',       icon:'&#x26A1;',  difficulty:3, desc:'Sustain 120+ km/h for 10 seconds.',  road:'Highway', weather:'Sunny' }
};
let activeScenario = SCENARIOS.free;
let scenarioStartTime = 0;
let scenarioBatteryStart = 92.0;
let scenarioPeakSpeed = 0;
let scenarioBrakeStartTime = 0;
let scenarioObstaclesAvoided = 0;
let scenarioHighSpeedMs = 0;
let scenarioHighSpeedStart = 0;
let scenarioComplete = false;
let scenarioScore = 0;

// Damage State
let simVehicleHealth = 100;
let simTyreDamage = 0;
let simEngineSmoke = false;
let simSmokeParticles = [];
let simHeadlightFlicker = false;
let simFlickerTimer = 0;
let simWobble = 0;

// Road Features
let roadPotholes = [];
let roadSpeedBumps = [];
let roadGenerated = false;

const keysPressed = {};

window.addEventListener("keydown", (e) => {
    if (!simGameRunning) return;
    if (["KeyW", "KeyS", "KeyA", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
    }
    keysPressed[e.code] = true;
});

window.addEventListener("keyup", (e) => {
    if (!simGameRunning) return;
    keysPressed[e.code] = false;
});

async function populateSimVehicleDropdown() {
    const select = document.getElementById("sim-vin-select");
    if (!select) return;
    select.innerHTML = `<option value="">Select Vehicle...</option>`;

    try {
        const res = await authorizedFetch(`${API_BASE}/vehicles`);
        if (res.ok) {
            const list = await res.json();
            list.forEach(v => {
                const opt = document.createElement("option");
                opt.value = v.vin;
                opt.textContent = `${v.model} (${v.vin})`;
                select.appendChild(opt);
            });
            
            if (currentVin) {
                select.value = currentVin;
                simVin = currentVin;
            } else if (list.length > 0) {
                select.value = list[0].vin;
                simVin = list[0].vin;
            }
        }
    } catch (err) {
        console.error("Failed to populate simulator dropdown", err);
    }
}

function selectSimVin(vin) {
    simVin = vin;
    if (simStreamActive) {
        toggleSimStreaming(); // Toggle off
        toggleSimStreaming(); // Toggle back on with new VIN
    }
}

function toggleSimStreaming() {
    if (!simVin) {
        alert("Please select a target vehicle before starting telemetry streaming!");
        return;
    }
    
    simStreamActive = !simStreamActive;
    
    const indicator = document.getElementById("sim-status-indicator");
    const streamBtn = document.getElementById("sim-stream-btn");
    
    if (simStreamActive) {
        indicator.className = "status-badge";
        indicator.innerHTML = `<span class="status-dot green pulsing"></span> STREAM: ACTIVE [${simVin}]`;
        streamBtn.innerHTML = `<i class="fa-solid fa-circle-stop"></i> Stop Ingestion`;
        streamBtn.className = "btn btn-sm btn-accent";
    } else {
        indicator.className = "status-badge inactive";
        indicator.innerHTML = `<span class="status-dot red"></span> STREAM: OFFLINE`;
        streamBtn.innerHTML = `<i class="fa-solid fa-tower-broadcast"></i> Ingest Telemetry`;
        streamBtn.className = "btn btn-sm btn-outline";
    }
}

function startSimGame() {
    simCanvas = document.getElementById('sim-canvas');
    if (!simCanvas) return;
    simCtx = simCanvas.getContext('2d');

    document.getElementById('sim-screen-overlay').style.display = 'none';
    const resultEl = document.getElementById('sim-scenario-result');
    if (resultEl) resultEl.style.display = 'none';

    // Ghost: save last session, then reset recorder
    if (ghostRecordedFrames.length > 20) {
        ghostPlaybackFrames = [...ghostRecordedFrames];
        try { localStorage.setItem('evod_ghost', JSON.stringify(ghostPlaybackFrames.slice(0,3000))); } catch(e){}
    } else {
        try { const s = localStorage.getItem('evod_ghost'); if (s && !ghostPlaybackFrames.length) ghostPlaybackFrames = JSON.parse(s); } catch(e){}
    }
    ghostRecordedFrames = []; ghostFrameIndex = 0; ghostTick = 0;
    const ghostBadge = document.getElementById('ghost-status-badge');
    if (ghostBadge) {
        ghostBadge.textContent = ghostPlaybackFrames.length > 20 ? '\u{1F47B} GHOST LOADED' : '\u{1F47B} NO GHOST';
        ghostBadge.className   = ghostPlaybackFrames.length > 20 ? 'ghost-badge active' : 'ghost-badge';
    }

    simGameRunning = true;
    simCarX = 310; simSpeed = 0; simRpm = 1000;

    const roadSelect    = document.getElementById('sim-road-select');
    const weatherSelect = document.getElementById('sim-weather-select');

    // Apply scenario preset
    if (activeScenario.road    && roadSelect)    { roadSelect.value    = activeScenario.road;    simRoadType = activeScenario.road; }
    else simRoadType = roadSelect ? roadSelect.value : 'Highway';
    if (activeScenario.weather && weatherSelect) { weatherSelect.value = activeScenario.weather; simWeather  = activeScenario.weather; }
    else simWeather = weatherSelect ? weatherSelect.value : 'Sunny';

    simBattery = simRoadType === 'Rough' ? 22.0 : 92.0;
    scenarioBatteryStart = simBattery;
    simTyrePressure = 32.0; simTemp = 80.0;
    simSteeringAngle = 0; simBrake = 0; simAccel = 0;
    simObstacles = []; roadScrollY = 0; simActiveWarning = null;

    // Reset damage
    simVehicleHealth = 100; simTyreDamage = 0; simEngineSmoke = false;
    simSmokeParticles = []; simHeadlightFlicker = false; simFlickerTimer = 0; simWobble = 0;
    const hFill = document.getElementById('sim-health-fill');
    const hVal  = document.getElementById('sim-health-val');
    if (hFill) { hFill.style.width = '100%'; hFill.style.background = '#00e676'; }
    if (hVal)  hVal.textContent = '100%';

    // Reset scenario
    scenarioStartTime = Date.now(); scenarioPeakSpeed = 0;
    scenarioBrakeStartTime = 0; scenarioObstaclesAvoided = 0;
    scenarioHighSpeedMs = 0; scenarioHighSpeedStart = 0;
    scenarioComplete = false; scenarioScore = 0;
    simStep = 0;

    // Generate road features
    roadPotholes = []; roadSpeedBumps = [];
    for (let i = 0; i < 14; i++) roadPotholes.push({ lane: (Math.random()*1.4-0.7), z: (i/14)*0.92+0.04 });
    for (let i = 0; i < 4;  i++) roadSpeedBumps.push({ z: (i/4)*0.88+0.1 });
    roadGenerated = true;

    updateScenarioProgressUI();
    const warningOverlay = document.getElementById('sim-warning-overlay');
    if (warningOverlay) warningOverlay.classList.add('hidden');
    window.focus();
    requestAnimationFrame(simGameLoop);
}

function simGameLoop(timestamp) {
    if (!simGameRunning) return;
    updateSimPhysics();
    updateSmokeParticles();
    updateSimObstacles();
    checkSimCollisions();
    if (!scenarioComplete) checkScenarioProgress();
    // Ghost recording
    ghostTick++;
    if (ghostTick % GHOST_SAMPLE_RATE === 0) ghostRecordedFrames.push({ carX: simCarX, speed: simSpeed, steer: simSteeringAngle });
    renderSimCanvas();
    updateSimHUD();
    if (simStreamActive && timestamp - simLastTelemetryTime >= 1000) { streamTelemetryData(); simLastTelemetryTime = timestamp; }
    requestAnimationFrame(simGameLoop);
}

function updateSimPhysics() {
    const roadSelect    = document.getElementById('sim-road-select');
    const weatherSelect = document.getElementById('sim-weather-select');
    if (roadSelect)    simRoadType = roadSelect.value;
    if (weatherSelect) simWeather  = weatherSelect.value;

    const accelPressed = keysPressed['KeyW'] || keysPressed['ArrowUp'];
    const brakePressed = keysPressed['KeyS'] || keysPressed['ArrowDown'] || keysPressed['Space'];

    if (accelPressed && !brakePressed) {
        simAccel = Math.min(100, simAccel + 8);
        simBrake = Math.max(0, simBrake - 10);
        let af = simRoadType === 'Mountain' ? 0.75 : simRoadType === 'Rough' ? 0.5 : 1.0;
        simSpeed  = Math.min(145.0, simSpeed + 0.8 * af);
        simRpm    = 1000 + simSpeed * 28;
        simBattery = Math.max(0, simBattery - (0.008 + simSpeed * 0.0003));
        simTemp   = Math.min(115.0, simTemp + simSpeed * 0.0018);
        if (simSpeed > scenarioPeakSpeed) scenarioPeakSpeed = simSpeed;
        if (simSpeed >= 120) { if (!scenarioHighSpeedStart) scenarioHighSpeedStart = Date.now(); scenarioHighSpeedMs = Date.now() - scenarioHighSpeedStart; }
        else scenarioHighSpeedStart = 0;
    } else if (brakePressed) {
        if (simSpeed > 0 && !scenarioBrakeStartTime && scenarioPeakSpeed >= 120) scenarioBrakeStartTime = Date.now();
        simBrake = Math.min(100, simBrake + 15);
        simAccel = Math.max(0, simAccel - 15);
        simSpeed = Math.max(0, simSpeed - 2.8);
        simRpm   = Math.max(1000, 1000 + simSpeed * 15);
        simTemp  = Math.min(115.0, simTemp + 0.05);
    } else {
        simAccel = Math.max(0, simAccel - 8);
        simBrake = Math.max(0, simBrake - 8);
        simSpeed = Math.max(0, simSpeed - 0.35);
        simRpm   = Math.max(1000, 1000 + simSpeed * 20);
        scenarioHighSpeedStart = 0;
        if (simTemp > 80.0) simTemp = Math.max(80.0, simTemp - 0.08);
    }
    const leftPressed  = keysPressed['KeyA'] || keysPressed['ArrowLeft'];
    const rightPressed = keysPressed['KeyD'] || keysPressed['ArrowRight'];
    simWobble = simTyreDamage > 0 ? Math.sin(simStep * 0.22) * simTyreDamage * 1.6 : 0;
    if (leftPressed && !rightPressed) {
        simSteeringAngle = Math.max(-40.0, simSteeringAngle - 4.5);
        simCarX = Math.max(170, simCarX - (1.2 + simSpeed * 0.035) + simWobble);
    } else if (rightPressed && !leftPressed) {
        simSteeringAngle = Math.min(40.0, simSteeringAngle + 4.5);
        simCarX = Math.min(426, simCarX + (1.2 + simSpeed * 0.035) + simWobble);
    } else {
        simCarX = Math.max(170, Math.min(426, simCarX + simWobble * 0.3));
        if (simSteeringAngle > 0) simSteeringAngle = Math.max(0, simSteeringAngle - 5.5);
        else if (simSteeringAngle < 0) simSteeringAngle = Math.min(0, simSteeringAngle + 5.5);
    }
    if (simTyrePressure < 32.0 && simTyrePressure > 18.0) simTyrePressure = Math.max(18.0, simTyrePressure - 0.015);
    if (simBattery < 8 || simVehicleHealth < 15) { simFlickerTimer++; simHeadlightFlicker = (simFlickerTimer % 14) < 5; }
    else { simHeadlightFlicker = false; simFlickerTimer = 0; }
}

function updateSimObstacles() {
    // z: 1.0 = far horizon, 0.0 = at camera (collision point)
    if (Math.random() < 0.018 && simSpeed > 8) {
        const obsTypes = ["debris", "patch", "spike", "car"];
        const type = obsTypes[Math.floor(Math.random() * obsTypes.length)];
        // lane: -1 = left, 0 = center, 1 = right
        const lane = [-1, -0.35, 0, 0.35, 1][Math.floor(Math.random() * 5)];
        const color = type === 'car' ? ['#ef4444', '#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ffffff'][Math.floor(Math.random() * 6)] : null;
        simObstacles.push({
            lane: lane,
            z: 1.0,
            type: type,
            color: color
        });
    }

    // Advance obstacles toward camera based on speed
    const zSpeed = (simSpeed / 145) * 0.028 + 0.004;
    simObstacles.forEach(ob => {
        ob.z -= zSpeed;
    });

    // Remove obstacles that have passed the camera
    simObstacles = simObstacles.filter(ob => ob.z > -0.05);

    // Road scroll for lane markings
    roadScrollY = (roadScrollY + (simSpeed * 0.06)) % 1.0;
}

function checkSimCollisions() {
    const carLane = (simCarX - 298) / 128;
    for (let i = 0; i < simObstacles.length; i++) {
        const ob = simObstacles[i];
        if (ob.z < 0.08 && ob.z > -0.04 && Math.abs(ob.lane - carLane) < 0.38) {
            triggerCollisionEffect(ob.type);
            simObstacles.splice(i, 1); i--;
        } else if (ob.z < -0.04) {
            // Passed without collision = dodged
            scenarioObstaclesAvoided++;
        }
    }
}

function triggerCollisionEffect(type) {
    if (type === 'spike') {
        simTyrePressure = Math.max(18.0, simTyrePressure - 3.5);
        simVehicleHealth = Math.max(0, simVehicleHealth - 15);
        simTyreDamage = Math.min(3, simTyreDamage + 1);
        showSimWarning('TYRE DAMAGE! Steering impaired (' + simTyreDamage + '/3)');
    } else if (type === 'patch') {
        simVehicleHealth = Math.max(0, simVehicleHealth - 5);
        showSimWarning('TRACTION LOST — Oil patch shunt!');
    } else if (type === 'debris') {
        simTemp = Math.min(115.0, simTemp + 10.0);
        simVehicleHealth = Math.max(0, simVehicleHealth - 20);
        simEngineSmoke = true;
        for (let i = 0; i < 14; i++) simSmokeParticles.push({ x: 310+(Math.random()-0.5)*50, y: 310+(Math.random()-0.5)*15, alpha: 0.5+Math.random()*0.3, dx:(Math.random()-0.5)*0.7, dy:-(0.4+Math.random()*1.1), size: 7+Math.random()*12 });
        showSimWarning('ENGINE HIT — Debris impact! Health: ' + simVehicleHealth + '%');
    } else if (type === 'car') {
        simVehicleHealth = Math.max(0, simVehicleHealth - 25);
        simTemp = Math.min(115.0, simTemp + 8.0);
        simEngineSmoke = true;
        for (let i = 0; i < 14; i++) simSmokeParticles.push({ x: 310+(Math.random()-0.5)*50, y: 310+(Math.random()-0.5)*15, alpha: 0.5+Math.random()*0.3, dx:(Math.random()-0.5)*0.7, dy:-(0.4+Math.random()*1.1), size: 7+Math.random()*12 });
        showSimWarning('VEHICLE COLLISION — High speed crash! Health: ' + simVehicleHealth + '%');
    }
    const hFill = document.getElementById('sim-health-fill');
    const hVal  = document.getElementById('sim-health-val');
    if (hFill) { hFill.style.width = simVehicleHealth + '%'; hFill.style.background = simVehicleHealth > 60 ? '#00e676' : simVehicleHealth > 30 ? '#ffaa00' : '#ff4444'; }
    if (hVal)  hVal.textContent = simVehicleHealth + '%';
}

function updateSmokeParticles() {
    if (simEngineSmoke && Math.random() < 0.28) simSmokeParticles.push({ x:310+(Math.random()-0.5)*36, y:318, alpha:0.38+Math.random()*0.18, dx:(Math.random()-0.5)*0.45, dy:-(0.28+Math.random()*0.6), size:5+Math.random()*8 });
    simSmokeParticles.forEach(p => { p.x+=p.dx; p.y+=p.dy; p.alpha-=0.007; p.size+=0.12; });
    simSmokeParticles = simSmokeParticles.filter(p => p.alpha > 0);
    if (!simSmokeParticles.length && simVehicleHealth > 40) simEngineSmoke = false;
}

// Scenario system
function selectScenario(id) {
    activeScenario = SCENARIOS[id] || SCENARIOS.free;
    document.querySelectorAll('.scenario-card').forEach(c => c.classList.remove('active'));
    const card = document.getElementById('sc-' + id);
    if (card) card.classList.add('active');
    const overlay = document.getElementById('sim-screen-overlay');
    if (overlay) overlay.style.display = 'flex';
    if (simGameRunning) simGameRunning = false;
    const descEl = document.getElementById('scenario-launch-desc');
    if (descEl) descEl.textContent = activeScenario.name + ' — ' + activeScenario.desc;
}

function checkScenarioProgress() {
    const sc = activeScenario;
    if (sc.id === 'free') { updateScenarioProgressUI(); return; }
    const elapsed = Date.now() - scenarioStartTime;
    if (sc.id === 'emergency_stop' && scenarioBrakeStartTime > 0 && simSpeed <= 0) {
        const ms = Date.now() - scenarioBrakeStartTime;
        const ok = ms <= 4000;
        scenarioScore = ok ? Math.round(1000 - ms/4) : 0;
        completeScenario(ok, ok ? 'Stopped in ' + (ms/1000).toFixed(2) + 's!' : 'Too slow: ' + (ms/1000).toFixed(2) + 's (need <=4s)');
    }
    if (sc.id === 'eco_mountain' && elapsed >= 60000) {
        const d = scenarioBatteryStart - simBattery;
        const ok = d < 40;
        scenarioScore = ok ? Math.round(1000 - d * 15) : 0;
        completeScenario(ok, ok ? 'Eco! Only ' + d.toFixed(1) + '% drained' : 'Drained ' + d.toFixed(1) + '% (<=40% needed)');
    }
    if (sc.id === 'rainy_dodge' && scenarioObstaclesAvoided >= 10) {
        scenarioScore = Math.round(800 + simVehicleHealth * 2);
        completeScenario(true, scenarioObstaclesAvoided + ' obstacles dodged! Health: ' + simVehicleHealth + '%');
    }
    if (sc.id === 'speed_demon' && scenarioHighSpeedMs >= 10000) {
        scenarioScore = Math.round(1000 + (scenarioPeakSpeed - 120) * 10);
        completeScenario(true, (scenarioHighSpeedMs/1000).toFixed(1) + 's at 120+ km/h! Peak: ' + scenarioPeakSpeed.toFixed(0) + ' km/h');
    }
    updateScenarioProgressUI();
}

function completeScenario(passed, message) {
    scenarioComplete = true; simGameRunning = false;
    try {
        const b = JSON.parse(localStorage.getItem('evod_scores') || '{}');
        if (!b[activeScenario.id] || scenarioScore > b[activeScenario.id].score) {
            b[activeScenario.id] = { score: scenarioScore, date: new Date().toLocaleDateString(), vin: simVin || '---' };
            localStorage.setItem('evod_scores', JSON.stringify(b));
        }
    } catch(e) {}
    const el = document.getElementById('sim-scenario-result');
    if (document.getElementById('sim-result-message'))  document.getElementById('sim-result-message').textContent  = (passed ? '\u{1F3C6} ' : '\u274C ') + message;
    if (document.getElementById('sim-result-score'))    document.getElementById('sim-result-score').textContent    = 'Score: ' + scenarioScore;
    if (document.getElementById('sim-result-status'))   { document.getElementById('sim-result-status').textContent = passed ? '\u{1F3C6} PASSED' : '\u274C FAILED'; document.getElementById('sim-result-status').className = passed ? 'result-status pass' : 'result-status fail'; }
    if (el) el.style.display = 'flex';
}

function updateScenarioProgressUI() {
    const bar = document.getElementById('scenario-progress-bar');
    const lbl = document.getElementById('scenario-progress-label');
    if (!bar || !lbl) return;
    const sc = activeScenario; const elapsed = (Date.now() - scenarioStartTime) / 1000;
    let pct = 0, text = sc.name;
    if (sc.id === 'emergency_stop') { pct = Math.min(100, (scenarioPeakSpeed/120)*50 + (scenarioBrakeStartTime ? 50 : 0)); text = scenarioPeakSpeed < 120 ? 'Reach 120 km/h (' + scenarioPeakSpeed.toFixed(0) + '/120)' : 'NOW BRAKE!'; }
    else if (sc.id === 'eco_mountain') { pct = Math.min(100,(elapsed/60)*100); text = 'Mountain eco: ' + elapsed.toFixed(0) + '/60s'; }
    else if (sc.id === 'rainy_dodge') { pct = Math.min(100,(scenarioObstaclesAvoided/10)*100); text = 'Dodged: ' + scenarioObstaclesAvoided + '/10'; }
    else if (sc.id === 'speed_demon') { pct = Math.min(100,(scenarioHighSpeedMs/10000)*100); text = 'High speed: ' + (scenarioHighSpeedMs/1000).toFixed(1) + '/10s'; }
    else { pct = 0; text = 'Free Drive'; }
    bar.style.width = pct + '%'; lbl.textContent = text;
}

function showSimWarning(message) {
    simActiveWarning = message;
    const overlay = document.getElementById("sim-warning-overlay");
    const text = document.getElementById("sim-warning-text");
    
    if (text) text.textContent = message;
    if (overlay) overlay.classList.remove("hidden");
    
    if (simWarningTimeout) clearTimeout(simWarningTimeout);
    simWarningTimeout = setTimeout(() => {
        if (overlay) overlay.classList.add("hidden");
        simActiveWarning = null;
    }, 2000);
}

function triggerSimAnomaly(type) {
    if (type === "puncture") {
        simTyrePressure = 19.5;
        showSimWarning("ANOMALY INJECTED: RAPID TYRE DEFLATION!");
    } else if (type === "overheat") {
        simTemp = 105.5;
        showSimWarning("ANOMALY INJECTED: ENGINE CORE OVERHEATING!");
    } else if (type === "drain") {
        simBattery = 7.8;
        showSimWarning("ANOMALY INJECTED: BATTERY VOLTAGE DEPRECIATION!");
    } else if (type === "slip") {
        showSimWarning("ANOMALY INJECTED: TRACTION STABILITY COMPROMISED!");
    }
}

// ── Pseudo-3D helper: project a world point to canvas screen coords ──────────
function simProject(lane, z, W, H, vpX, vpY, groundY) {
    const perspective = 1 - z; // 1 = near, 0 = far
    const halfRoadBottom = W * 0.42;
    const halfRoadTop    = 28;
    const halfRoad = halfRoadTop + (halfRoadBottom - halfRoadTop) * perspective;
    const sx = vpX + lane * halfRoad;
    const sy = vpY + (groundY - vpY) * perspective;
    return { sx, sy, scale: perspective };
}

function renderSimCanvas() {
    if (!simCtx) return;
    const W = simCanvas.width;
    const H = simCanvas.height;

    // Helper: draw palm trees curving outwards
    const drawPalmTree = (ctx, bx, by, scale, isLeft) => {
        const trunkH = 110 * scale;
        const trunkW = 6.5 * scale;
        
        ctx.save();
        ctx.fillStyle = '#78350f'; // Dark brown
        ctx.beginPath();
        ctx.moveTo(bx - trunkW/2, by);
        const curveOffset = (isLeft ? -16 : 16) * scale;
        ctx.quadraticCurveTo(bx + curveOffset * 0.4, by - trunkH * 0.5, bx + curveOffset, by - trunkH);
        ctx.lineTo(bx + curveOffset + trunkW * 0.7, by - trunkH);
        ctx.quadraticCurveTo(bx + curveOffset * 0.4 + trunkW * 0.7, by - trunkH * 0.5, bx + trunkW/2, by);
        ctx.closePath();
        ctx.fill();
        
        const tx = bx + curveOffset + (trunkW * 0.35);
        const ty = by - trunkH;
        
        ctx.fillStyle = '#065f46'; // Palm Green
        const numLeaves = 6;
        for (let i = 0; i < numLeaves; i++) {
            const angle = -Math.PI * 0.1 - (i * Math.PI * 0.8 / (numLeaves - 1));
            const leafL = 44 * scale;
            const leafW = 9 * scale;
            
            ctx.save();
            ctx.translate(tx, ty);
            ctx.rotate(angle);
            
            ctx.beginPath();
            ctx.ellipse(leafL * 0.5, 0, leafL * 0.5, leafW, 0, 0, Math.PI * 2);
            ctx.fill();
            
            ctx.strokeStyle = '#34d399';
            ctx.lineWidth = 1 * scale;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(leafL, 0);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    };

    // Helper: draw traffic car
    const drawTrafficCar = (ctx, cx, cy, scale, color) => {
        const carW = 64 * scale;
        const carH = 38 * scale;
        
        ctx.save();
        ctx.translate(cx, cy - carH);
        
        // Wheels
        ctx.fillStyle = '#111111';
        ctx.fillRect(-carW * 0.42, carH * 0.8, carW * 0.18, carH * 0.2);
        ctx.fillRect(carW * 0.24, carH * 0.8, carW * 0.18, carH * 0.2);
        
        // Main Body
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.roundRect(-carW * 0.5, 0, carW, carH * 0.85, 8 * scale);
        ctx.fill();
        
        // Cabin glass
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-carW * 0.4, carH * 0.1, carW * 0.8, carH * 0.4, 4 * scale);
        ctx.fill();
        
        // Taillights
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(-carW * 0.38, carH * 0.65, 4 * scale, 0, Math.PI * 2);
        ctx.arc(carW * 0.38, carH * 0.65, 4 * scale, 0, Math.PI * 2);
        ctx.fill();
        
        // License plate
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-carW * 0.12, carH * 0.6, carW * 0.24, carH * 0.16);
        ctx.fillStyle = '#000000';
        ctx.font = `bold ${Math.round(4 * scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('EVO-DRV', 0, carH * 0.72);
        
        ctx.restore();
    };

    // Helper: draw steering wheel hands
    const drawHands = () => {
        const armColor = '#fbcfe8'; // skin pink
        const sleeveColor = '#0284c7'; // sleeve blue
        const swAngle = (simSteeringAngle / 40) * 0.85;

        // Left Hand
        simCtx.save();
        simCtx.fillStyle = armColor;
        simCtx.strokeStyle = 'rgba(0,0,0,0.15)';
        simCtx.lineWidth = 1;
        simCtx.beginPath();
        simCtx.moveTo(W * 0.1, H);
        simCtx.lineTo(W * 0.24, H);
        const lAngle = -Math.PI * 0.8 + swAngle;
        const lhX = swX + swR * Math.cos(lAngle);
        const lhY = swY + swR * Math.sin(lAngle);
        simCtx.lineTo(lhX + 5, lhY + 12);
        simCtx.lineTo(lhX - 12, lhY - 4);
        simCtx.closePath();
        simCtx.fill();
        simCtx.stroke();
        
        // Sleeve
        simCtx.fillStyle = sleeveColor;
        simCtx.beginPath();
        simCtx.moveTo(W * 0.1, H);
        simCtx.lineTo(W * 0.24, H);
        simCtx.lineTo(W * 0.2, H - 35);
        simCtx.lineTo(W * 0.12, H - 35);
        simCtx.closePath();
        simCtx.fill();
        
        // Knuckle
        simCtx.fillStyle = armColor;
        simCtx.beginPath();
        simCtx.arc(lhX, lhY, 9, 0, Math.PI * 2);
        simCtx.fill();
        simCtx.stroke();
        
        // Fingers
        simCtx.fillStyle = '#f472b6';
        simCtx.strokeStyle = '#1e293b';
        simCtx.lineWidth = 0.8;
        for (let i = 0; i < 4; i++) {
            simCtx.beginPath();
            simCtx.arc(lhX - 3 + i*2, lhY - 2 + i*0.5, 2.5, 0, Math.PI*2);
            simCtx.fill();
            simCtx.stroke();
        }
        simCtx.restore();

        // Right Hand
        simCtx.save();
        simCtx.fillStyle = armColor;
        simCtx.strokeStyle = 'rgba(0,0,0,0.15)';
        simCtx.lineWidth = 1;
        simCtx.beginPath();
        simCtx.moveTo(W * 0.9, H);
        simCtx.lineTo(W * 0.76, H);
        const rAngle = -Math.PI * 0.2 + swAngle;
        const rhX = swX + swR * Math.cos(rAngle);
        const rhY = swY + swR * Math.sin(rAngle);
        simCtx.lineTo(rhX - 5, rhY + 12);
        simCtx.lineTo(rhX + 12, rhY - 4);
        simCtx.closePath();
        simCtx.fill();
        simCtx.stroke();
        
        // Sleeve
        simCtx.fillStyle = sleeveColor;
        simCtx.beginPath();
        simCtx.moveTo(W * 0.9, H);
        simCtx.lineTo(W * 0.76, H);
        simCtx.lineTo(W * 0.8, H - 35);
        simCtx.lineTo(W * 0.88, H - 35);
        simCtx.closePath();
        simCtx.fill();
        
        // Knuckle
        simCtx.fillStyle = armColor;
        simCtx.beginPath();
        simCtx.arc(rhX, rhY, 9, 0, Math.PI * 2);
        simCtx.fill();
        simCtx.stroke();
        
        // Fingers
        simCtx.fillStyle = '#f472b6';
        simCtx.strokeStyle = '#1e293b';
        simCtx.lineWidth = 0.8;
        for (let i = 0; i < 4; i++) {
            simCtx.beginPath();
            simCtx.arc(rhX + 3 - i*2, rhY - 2 + i*0.5, 2.5, 0, Math.PI*2);
            simCtx.fill();
            simCtx.stroke();
        }
        simCtx.restore();
    };

    simCtx.save();

    // ── Screen Shake on Damage Impact ──
    if (simActiveWarning && (simActiveWarning.includes("DAMAGE") || simActiveWarning.includes("HIT") || simActiveWarning.includes("LEAK"))) {
        const shakeX = (Math.random() - 0.5) * 6.0;
        const shakeY = (Math.random() - 0.5) * 6.0;
        simCtx.translate(shakeX, shakeY);
    }

    simCtx.clearRect(0, 0, W, H);

    const primaryGlow = getSparklineColor("steering");
    const carLane     = ((simCarX - 298) / 128); // -1..1 normalized lateral pos

    const steerDrift  = -(simSteeringAngle / 40) * 55;
    const vpX         = W / 2 + steerDrift;
    const vpY         = H * 0.36;
    const groundY     = H * 0.995;
    const horizonY    = vpY;
    const dashTop     = H * 0.70;

    // ── 1. SKY ──
    const skyGrad = simCtx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, '#010408');
    skyGrad.addColorStop(0.6, '#06101e');
    skyGrad.addColorStop(1, '#0c1e38');
    simCtx.fillStyle = skyGrad;
    simCtx.fillRect(0, 0, W, horizonY + 2);

    // Stars
    simCtx.fillStyle = 'rgba(255,255,255,0.55)';
    const starSeed = [
        [42,18],[110,8],[180,22],[260,12],[340,5],[430,20],[510,14],[580,9],
        [80,30],[200,35],[320,28],[450,32],[560,26],[70,42],[290,38],[500,40]
    ];
    starSeed.forEach(([sx,sy]) => {
        simCtx.beginPath();
        simCtx.arc(sx, sy, 0.9, 0, Math.PI*2);
        simCtx.fill();
    });

    // Horizon neon glow
    const horizGlow = simCtx.createLinearGradient(0, horizonY - 22, 0, horizonY + 18);
    horizGlow.addColorStop(0, 'rgba(0,230,255,0)');
    horizGlow.addColorStop(0.5, 'rgba(0,230,255,0.28)');
    horizGlow.addColorStop(1, 'rgba(0,230,255,0)');
    simCtx.fillStyle = horizGlow;
    simCtx.fillRect(0, horizonY - 22, W, 40);

    // ── 2. CITY SKYLINE ──
    const buildings = [
        {x:30,w:28,h:55},{x:70,w:18,h:38},{x:100,w:34,h:72},{x:146,w:22,h:50},
        {x:178,w:40,h:90},{x:230,w:16,h:42},{x:258,w:30,h:62},{x:300,w:20,h:48},
        {x:332,w:38,h:85},{x:382,w:14,h:40},{x:408,w:28,h:58},{x:448,w:32,h:75},
        {x:490,w:18,h:44},{x:520,w:42,h:68},{x:572,w:22,h:38},{x:604,w:16,h:52}
    ];
    simCtx.fillStyle = '#07111e';
    buildings.forEach(b => {
        simCtx.fillRect(b.x, horizonY - b.h, b.w, b.h);
    });
    simCtx.fillStyle = 'rgba(0,200,255,0.22)';
    buildings.forEach(b => {
        for (let wy = horizonY - b.h + 5; wy < horizonY - 5; wy += 9) {
            for (let wx = b.x + 3; wx < b.x + b.w - 4; wx += 7) {
                if (Math.sin(wx * wy) > 0.2) {
                    simCtx.fillRect(wx, wy, 3, 4);
                }
            }
        }
    });

    // ── 3. ROAD SURFACE TARMAC TEXTURE ──
    const numStripes = 24;
    for (let i = 0; i < numStripes; i++) {
        const zStart = ((i + roadScrollY) / numStripes);
        const zEnd   = ((i + roadScrollY + 1) / numStripes);
        if (zStart >= 1.0) continue;

        const pS1 = simProject(-1, zStart, W, H, vpX, vpY, groundY);
        const pS2 = simProject(1, zStart, W, H, vpX, vpY, groundY);
        const pE1 = simProject(-1, zEnd, W, H, vpX, vpY, groundY);
        const pE2 = simProject(1, zEnd, W, H, vpX, vpY, groundY);

        simCtx.fillStyle = (i % 2 === 0) ? "#070c14" : "#0a1220";
        simCtx.beginPath();
        simCtx.moveTo(pS1.sx, pS1.sy);
        simCtx.lineTo(pS2.sx, pS2.sy);
        simCtx.lineTo(pE2.sx, pE2.sy);
        simCtx.lineTo(pE1.sx, pE1.sy);
        simCtx.closePath();
        simCtx.fill();
    }

    // Wet sheen reflection in rain
    const rL = simProject(-1, 0, W, H, vpX, vpY, groundY);
    const rR = simProject(1, 0, W, H, vpX, vpY, groundY);
    if (simWeather === 'Rain' || simWeather === 'Stormy') {
        const sheen = simCtx.createLinearGradient(0, horizonY, 0, groundY);
        sheen.addColorStop(0, 'rgba(0,200,255,0.0)');
        sheen.addColorStop(0.7, 'rgba(0,200,255,0.03)');
        sheen.addColorStop(1, 'rgba(0,200,255,0.1)');
        simCtx.fillStyle = sheen;
        simCtx.beginPath();
        simCtx.moveTo(vpX - 28, horizonY);
        simCtx.lineTo(vpX + 28, horizonY);
        simCtx.lineTo(rR.sx, groundY);
        simCtx.lineTo(rL.sx, groundY);
        simCtx.closePath();
        simCtx.fill();
    }

    // ── 4. ROAD MARKINGS ──
    simCtx.strokeStyle = "rgba(255, 255, 255, 0.38)";
    simCtx.lineWidth = 2.0;
    simCtx.beginPath();
    simCtx.moveTo(vpX - 28, horizonY);
    simCtx.lineTo(rL.sx, rL.sy);
    simCtx.stroke();

    simCtx.beginPath();
    simCtx.moveTo(vpX + 28, horizonY);
    simCtx.lineTo(rR.sx, rR.sy);
    simCtx.stroke();

    // ── 5. ROAD EDGE GLOW LINES ──
    simCtx.shadowColor = primaryGlow;
    simCtx.shadowBlur  = 10;
    simCtx.strokeStyle = primaryGlow;
    simCtx.lineWidth   = 2.5;

    simCtx.beginPath();
    simCtx.moveTo(vpX - 28, horizonY);
    simCtx.lineTo(rL.sx, groundY);
    simCtx.stroke();

    simCtx.beginPath();
    simCtx.moveTo(vpX + 28, horizonY);
    simCtx.lineTo(rR.sx, groundY);
    simCtx.stroke();
    simCtx.shadowBlur = 0;

    // Crash barriers (guard rails)
    simCtx.strokeStyle = "#334155";
    simCtx.lineWidth = 4;
    simCtx.beginPath();
    simCtx.moveTo(vpX - 29, horizonY);
    simCtx.lineTo(rL.sx - 8, rL.sy);
    simCtx.stroke();

    simCtx.beginPath();
    simCtx.moveTo(vpX + 29, horizonY);
    simCtx.lineTo(rR.sx + 8, rR.sy);
    simCtx.stroke();

    // ── 6. POTHOLES ──
    roadPotholes.forEach(ph => {
        if (ph.z < 0 || ph.z > 0.99) return;
        const p = simProject(ph.lane, ph.z, W, H, vpX, vpY, groundY);
        const sizeX = Math.max(4, p.scale * 30);
        const sizeY = Math.max(1.5, p.scale * 9);
        simCtx.fillStyle = "#03060c";
        simCtx.beginPath();
        simCtx.ellipse(p.sx, p.sy, sizeX, sizeY, 0, 0, Math.PI * 2);
        simCtx.fill();
        simCtx.strokeStyle = "rgba(255, 255, 255, 0.15)";
        simCtx.lineWidth = Math.max(1, p.scale * 1.5);
        simCtx.stroke();
    });

    // ── 7. SPEED BUMPS ──
    roadSpeedBumps.forEach(sb => {
        if (sb.z < 0 || sb.z > 0.99) return;
        const pL = simProject(-0.75, sb.z, W, H, vpX, vpY, groundY);
        const pR = simProject(0.75, sb.z, W, H, vpX, vpY, groundY);
        const thick = Math.max(2, pL.scale * 11);

        simCtx.strokeStyle = "#ffaa00";
        simCtx.lineWidth = thick;
        simCtx.beginPath();
        simCtx.moveTo(pL.sx, pL.sy);
        simCtx.lineTo(pR.sx, pR.sy);
        simCtx.stroke();

        simCtx.strokeStyle = "#000000";
        simCtx.lineWidth = Math.max(1, thick * 0.22);
        simCtx.setLineDash([5, 8]);
        simCtx.beginPath();
        simCtx.moveTo(pL.sx, pL.sy);
        simCtx.lineTo(pR.sx, pR.sy);
        simCtx.stroke();
        simCtx.setLineDash([]);
    });

    // ── 8. PALM TREES ──
    const treeIntervals = 5;
    for (let i = 0; i < treeIntervals; i++) {
        const z = ((i + roadScrollY) / treeIntervals);
        if (z >= 1.0 || z <= 0) continue;

        [-1.25, 1.25].forEach(laneSide => {
            const pBase = simProject(laneSide, z, W, H, vpX, vpY, groundY);
            if (pBase.scale > 0.01) {
                drawPalmTree(simCtx, pBase.sx, pBase.sy, pBase.scale, laneSide < 0);
            }
        });
    }

    // ── 9. FOG OVERLAY ──
    const fogGrad = simCtx.createLinearGradient(0, horizonY - 10, 0, horizonY + 30);
    fogGrad.addColorStop(0, "rgba(12, 30, 56, 1.0)");
    fogGrad.addColorStop(1, "rgba(12, 30, 56, 0.0)");
    simCtx.fillStyle = fogGrad;
    simCtx.fillRect(0, horizonY - 10, W, 40);

    // ── 10. LANE DASHES ──
    const numDashes = 12;
    for (let i = 0; i < numDashes; i++) {
        const zStart = ((i + roadScrollY) / numDashes);
        const zEnd   = ((i + roadScrollY + 0.4) / numDashes);
        if (zStart >= 1.0) continue;
        const pS = simProject(0, Math.min(zStart, 0.99), W, H, vpX, vpY, groundY);
        const pE = simProject(0, Math.min(zEnd,   0.99), W, H, vpX, vpY, groundY);
        const alpha = 0.18 + pS.scale * 0.4;
        simCtx.strokeStyle = `rgba(255,255,255,${alpha})`;
        simCtx.lineWidth = Math.max(1, pS.scale * 3);
        simCtx.beginPath();
        simCtx.moveTo(pS.sx, pS.sy);
        simCtx.lineTo(pE.sx, pE.sy);
        simCtx.stroke();
    }

    // ── 11. GHOST CAR PLAYBACK ──
    if (ghostPlaybackFrames && ghostPlaybackFrames.length > 0 && ghostFrameIndex < ghostPlaybackFrames.length) {
        const ghostFrame = ghostPlaybackFrames[ghostFrameIndex];
        ghostFrameIndex++;
        const ghostLane = (ghostFrame.carX - 298) / 128;
        const gp = simProject(ghostLane, 0.15, W, H, vpX, vpY, groundY);
        const ghostWidth = Math.max(12, gp.scale * 58);
        const ghostHeight = Math.max(9, gp.scale * 38);

        simCtx.save();
        simCtx.translate(gp.sx, gp.sy - ghostHeight * 0.45);
        simCtx.strokeStyle = "rgba(168, 85, 247, 0.42)";
        simCtx.lineWidth = 2.0;
        simCtx.setLineDash([4, 4]);
        simCtx.shadowColor = "rgba(168, 85, 247, 0.7)";
        simCtx.shadowBlur = 8;
        simCtx.strokeRect(-ghostWidth/2, -ghostHeight/2, ghostWidth, ghostHeight);
        simCtx.restore();
    }

    // ── 12. OBSTACLES (3D Models) ──
    const sorted = [...simObstacles].sort((a, b) => b.z - a.z);
    sorted.forEach(ob => {
        if (ob.z < 0 || ob.z > 1) return;
        const p = simProject(ob.lane, ob.z, W, H, vpX, vpY, groundY);
        const size = Math.max(4, p.scale * 38);

        simCtx.save();
        if (ob.type === 'car') {
            drawTrafficCar(simCtx, p.sx, p.sy, p.scale, ob.color || '#3b82f6');
        } else if (ob.type === 'spike') {
            // Draw 3D traffic hazard cone
            simCtx.shadowColor = '#ff3300';
            simCtx.shadowBlur  = 10;
            simCtx.fillStyle   = '#ff5500';
            // Base
            simCtx.fillRect(p.sx - size * 0.5, p.sy - size * 0.1, size, size * 0.15);
            // Cone body
            simCtx.beginPath();
            simCtx.moveTo(p.sx - size * 0.35, p.sy - size * 0.1);
            simCtx.lineTo(p.sx + size * 0.35, p.sy - size * 0.1);
            simCtx.lineTo(p.sx, p.sy - size * 0.95);
            simCtx.closePath();
            simCtx.fill();
            // White stripe
            simCtx.fillStyle = '#ffffff';
            simCtx.beginPath();
            simCtx.moveTo(p.sx - size * 0.2, p.sy - size * 0.4);
            simCtx.lineTo(p.sx + size * 0.2, p.sy - size * 0.4);
            simCtx.lineTo(p.sx, p.sy - size * 0.9);
            simCtx.closePath();
            simCtx.fill();
        } else if (ob.type === 'patch') {
            // Iridescent ellipse
            const radGrad = simCtx.createRadialGradient(p.sx, p.sy, 2, p.sx, p.sy, size * 0.9);
            radGrad.addColorStop(0, "rgba(168, 85, 247, 0.8)");
            radGrad.addColorStop(0.6, "rgba(99, 102, 241, 0.6)");
            radGrad.addColorStop(1, "rgba(99, 102, 241, 0)");
            simCtx.fillStyle = radGrad;
            simCtx.beginPath();
            simCtx.ellipse(p.sx, p.sy, size * 0.95, size * 0.44, 0, 0, Math.PI * 2);
            simCtx.fill();
        } else {
            // 3D hazard crate box
            simCtx.shadowColor = '#eab308';
            simCtx.shadowBlur  = 10;
            // Front face
            simCtx.fillStyle   = '#a16207';
            simCtx.fillRect(p.sx - size * 0.4, p.sy - size * 0.5, size * 0.8, size * 0.5);
            // Top face
            simCtx.fillStyle   = '#eab308';
            simCtx.beginPath();
            simCtx.moveTo(p.sx - size * 0.4, p.sy - size * 0.5);
            simCtx.lineTo(p.sx - size * 0.15, p.sy - size * 0.68);
            simCtx.lineTo(p.sx + size * 0.65, p.sy - size * 0.68);
            simCtx.lineTo(p.sx + size * 0.4, p.sy - size * 0.5);
            simCtx.closePath();
            simCtx.fill();
        }
        simCtx.restore();
    });

    // ── 13. RAIN STREAKS ──
    if (simWeather === 'Rain' || simWeather === 'Stormy') {
        simCtx.strokeStyle = 'rgba(180,220,255,0.22)';
        simCtx.lineWidth = 1;
        for (let r = 0; r < 55; r++) {
            const rx = ((r * 137 + simStep * 18) % W);
            const ry = ((r * 53  + simStep * 22) % (H * 0.68));
            const rlen = 12 + (r % 14);
            simCtx.beginPath();
            simCtx.moveTo(rx, ry);
            simCtx.lineTo(rx - 2, ry + rlen);
            simCtx.stroke();
        }
    }

    // ── 14. SPEED MOTION BLUR ──
    if (simSpeed > 55) {
        const blurAlpha = Math.min(0.55, (simSpeed - 55) / 100);
        const blurW = W * 0.22;
        const leftBlur = simCtx.createLinearGradient(0, 0, blurW, 0);
        leftBlur.addColorStop(0, `rgba(0,200,255,${blurAlpha})`);
        leftBlur.addColorStop(1, 'rgba(0,200,255,0)');
        simCtx.fillStyle = leftBlur;
        simCtx.fillRect(0, 0, blurW, H);

        const rightBlur = simCtx.createLinearGradient(W, 0, W - blurW, 0);
        rightBlur.addColorStop(0, `rgba(0,200,255,${blurAlpha})`);
        rightBlur.addColorStop(1, 'rgba(0,200,255,0)');
        simCtx.fillStyle = rightBlur;
        simCtx.fillRect(W - blurW, 0, blurW, H);
    }

    // ── 15. HEADLIGHT BEAM ──
    if (!simHeadlightFlicker) {
        const headlightGrad = simCtx.createLinearGradient(0, H * 0.68, 0, H);
        headlightGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
        headlightGrad.addColorStop(0.6, "rgba(255, 255, 255, 0.12)");
        headlightGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

        simCtx.fillStyle = headlightGrad;
        simCtx.beginPath();
        simCtx.moveTo(W/2 - 60, H * 0.68);
        simCtx.lineTo(W/2 + 60, H * 0.68);
        simCtx.lineTo(W, H);
        simCtx.lineTo(0, H);
        simCtx.closePath();
        simCtx.fill();
    }

    // ── 16. COCKPIT FRAME ──
    // Left A-pillar
    simCtx.fillStyle = '#0b111c';
    simCtx.beginPath();
    simCtx.moveTo(0, 0);
    simCtx.lineTo(W * 0.14, 0);
    simCtx.lineTo(W * 0.22, H * 0.68);
    simCtx.lineTo(0, H * 0.72);
    simCtx.closePath();
    simCtx.fill();
    simCtx.strokeStyle = `rgba(0,220,255,0.35)`;
    simCtx.lineWidth = 1.5;
    simCtx.beginPath();
    simCtx.moveTo(W * 0.14, 0);
    simCtx.lineTo(W * 0.22, H * 0.68);
    simCtx.stroke();

    // Right A-pillar
    simCtx.fillStyle = '#0b111c';
    simCtx.beginPath();
    simCtx.moveTo(W, 0);
    simCtx.lineTo(W * 0.86, 0);
    simCtx.lineTo(W * 0.78, H * 0.68);
    simCtx.lineTo(W, H * 0.72);
    simCtx.closePath();
    simCtx.fill();
    simCtx.strokeStyle = `rgba(0,220,255,0.35)`;
    simCtx.lineWidth = 1.5;
    simCtx.beginPath();
    simCtx.moveTo(W * 0.86, 0);
    simCtx.lineTo(W * 0.78, H * 0.68);
    simCtx.stroke();

    // Dashboard panel
    const dashGrad = simCtx.createLinearGradient(0, dashTop, 0, H);
    dashGrad.addColorStop(0, '#0d1624');
    dashGrad.addColorStop(0.3, '#111e30');
    dashGrad.addColorStop(1, '#0a1220');
    simCtx.fillStyle = dashGrad;
    simCtx.fillRect(0, dashTop, W, H - dashTop);

    // Dashboard top neon line
    simCtx.strokeStyle = primaryGlow;
    simCtx.shadowColor = primaryGlow;
    simCtx.shadowBlur  = 10;
    simCtx.lineWidth   = 2;
    simCtx.beginPath();
    simCtx.moveTo(0, dashTop);
    simCtx.lineTo(W, dashTop);
    simCtx.stroke();
    simCtx.shadowBlur = 0;

    // Air vents on far left and far right
    const drawAirVent = (vx, vy) => {
        simCtx.save();
        simCtx.strokeStyle = '#475569';
        simCtx.lineWidth = 3;
        simCtx.fillStyle = '#0a0d16';
        simCtx.beginPath();
        simCtx.arc(vx, vy, 20, 0, Math.PI * 2);
        simCtx.fill();
        simCtx.stroke();
        
        simCtx.strokeStyle = '#1e293b';
        simCtx.lineWidth = 1.5;
        simCtx.beginPath();
        simCtx.arc(vx, vy, 14, 0, Math.PI * 2);
        simCtx.stroke();
        
        simCtx.strokeStyle = '#334155';
        simCtx.lineWidth = 2;
        simCtx.beginPath();
        simCtx.moveTo(vx - 18, vy); simCtx.lineTo(vx + 18, vy);
        simCtx.moveTo(vx, vy - 18); simCtx.lineTo(vx, vy + 18);
        simCtx.stroke();
        
        simCtx.fillStyle = '#475569';
        simCtx.beginPath();
        simCtx.arc(vx, vy, 4, 0, Math.PI * 2);
        simCtx.fill();
        simCtx.restore();
    };
    drawAirVent(W * 0.08, H * 0.86);
    drawAirVent(W * 0.92, H * 0.86);

    // Infotainment screen console on the right side of dashboard
    const scrX = W * 0.73;
    const scrY = dashTop + 14;
    const scrW = 72;
    const scrH = 48;
    
    simCtx.save();
    simCtx.fillStyle = '#1e293b';
    simCtx.beginPath();
    simCtx.roundRect(scrX - 3, scrY - 3, scrW + 6, scrH + 6, 5);
    simCtx.fill();
    simCtx.fillStyle = '#060a12';
    simCtx.fillRect(scrX, scrY, scrW, scrH);
    const iconColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4'];
    let colorIdx = 0;
    for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
            simCtx.fillStyle = iconColors[colorIdx++];
            simCtx.beginPath();
            simCtx.roundRect(scrX + 8 + col * 20, scrY + 8 + row * 18, 12, 10, 2);
            simCtx.fill();
        }
    }
    simCtx.restore();

    // Smoke particles (exhaust/hood)
    simSmokeParticles.forEach(p => {
        simCtx.save();
        const sGrad = simCtx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
        sGrad.addColorStop(0, `rgba(170, 175, 185, ${p.alpha})`);
        sGrad.addColorStop(1, `rgba(170, 175, 185, 0)`);
        simCtx.fillStyle = sGrad;
        simCtx.beginPath();
        simCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        simCtx.fill();
        simCtx.restore();
    });

    // ── 17. REAR-VIEW MIRROR STRIP ──
    const mirrorW = W * 0.26;
    const mirrorH = 18;
    const mirrorX = (W - mirrorW) / 2;
    simCtx.fillStyle = '#10192a';
    simCtx.strokeStyle = 'rgba(0,220,255,0.4)';
    simCtx.lineWidth = 1;
    simCtx.beginPath();
    simCtx.roundRect(mirrorX, 4, mirrorW, mirrorH, 4);
    simCtx.fill();
    simCtx.stroke();
    simCtx.fillStyle = '#06101a';
    simCtx.beginPath();
    simCtx.roundRect(mirrorX + 2, 6, mirrorW - 4, mirrorH - 4, 3);
    simCtx.fill();
    simCtx.strokeStyle = 'rgba(255,255,255,0.1)';
    simCtx.lineWidth = 1;
    simCtx.beginPath();
    simCtx.moveTo(W/2 - 1, 7); simCtx.lineTo(W/2 - 1, 20);
    simCtx.stroke();

    // ── 17.5 INSTRUMENT CLUSTER HOOD (COWL) ──
    const swX    = W / 2;
    const swY    = dashTop + (H - dashTop) * 0.62;
    const swR    = Math.min(W, H) * 0.125;
    
    simCtx.fillStyle = '#070c14';
    simCtx.beginPath();
    simCtx.moveTo(swX - 130, H);
    simCtx.quadraticCurveTo(swX - 110, dashTop + 8, swX - 80, dashTop + 8);
    simCtx.lineTo(swX + 80, dashTop + 8);
    simCtx.quadraticCurveTo(swX + 110, dashTop + 8, swX + 130, H);
    simCtx.closePath();
    simCtx.fill();
    simCtx.strokeStyle = 'rgba(0, 242, 254, 0.2)';
    simCtx.lineWidth = 1.5;
    simCtx.stroke();

    // ── 18. STEERING WHEEL ──
    const swAngle = (simSteeringAngle / 40) * 0.85;

    simCtx.save();
    simCtx.translate(swX, swY);
    simCtx.rotate(swAngle);

    simCtx.shadowColor = primaryGlow;
    simCtx.shadowBlur  = 12;
    simCtx.strokeStyle = primaryGlow;
    simCtx.lineWidth   = 4;
    simCtx.beginPath();
    simCtx.arc(0, 0, swR, 0, Math.PI * 2);
    simCtx.stroke();

    simCtx.lineWidth = 3;
    const spokeAngles = [0, Math.PI * 2 / 3, Math.PI * 4 / 3];
    spokeAngles.forEach(a => {
        simCtx.beginPath();
        simCtx.moveTo(Math.cos(a) * swR * 0.22, Math.sin(a) * swR * 0.22);
        simCtx.lineTo(Math.cos(a) * swR * 0.88, Math.sin(a) * swR * 0.88);
        simCtx.stroke();
    });

    simCtx.shadowBlur = 16;
    simCtx.fillStyle  = primaryGlow;
    simCtx.beginPath();
    simCtx.arc(0, 0, swR * 0.18, 0, Math.PI * 2);
    simCtx.fill();

    simCtx.shadowBlur = 0;
    simCtx.restore();

    // ── 19. SPEEDOMETER ARC ──
    const spedoCX = swX - swR * 2.4;
    const spedoCY = swY - swR * 0.3;
    const spedoR  = swR * 0.75;
    const spedoStart = Math.PI * 0.75;
    const spedoEnd   = Math.PI * 2.25;
    const spedoFrac  = Math.min(1, simSpeed / 145);

    simCtx.strokeStyle = 'rgba(255,255,255,0.1)';
    simCtx.lineWidth = 6;
    simCtx.beginPath();
    simCtx.arc(spedoCX, spedoCY, spedoR, spedoStart, spedoEnd);
    simCtx.stroke();

    const speedColor = simSpeed > 120 ? '#ff4444' : simSpeed > 80 ? '#ffaa00' : primaryGlow;
    simCtx.shadowColor = speedColor;
    simCtx.shadowBlur  = 8;
    simCtx.strokeStyle = speedColor;
    simCtx.lineWidth   = 6;
    simCtx.beginPath();
    simCtx.arc(spedoCX, spedoCY, spedoR, spedoStart, spedoStart + (spedoEnd - spedoStart) * spedoFrac);
    simCtx.stroke();
    simCtx.shadowBlur = 0;

    simCtx.font = `bold ${Math.round(spedoR * 0.44)}px 'Space Grotesk', monospace`;
    simCtx.fillStyle = '#ffffff';
    simCtx.textAlign = 'center';
    simCtx.fillText(Math.round(simSpeed), spedoCX, spedoCY + 5);
    simCtx.font = `${Math.round(spedoR * 0.28)}px 'Space Grotesk', monospace`;
    simCtx.fillStyle = 'rgba(255,255,255,0.55)';
    simCtx.fillText('km/h', spedoCX, spedoCY + spedoR * 0.38);

    // ── 20. BATTERY ARC ──
    const batCX = swX + swR * 2.4;
    const batCY = swY - swR * 0.3;
    const batR  = swR * 0.75;
    const batFrac = simBattery / 100;

    simCtx.strokeStyle = 'rgba(255,255,255,0.1)';
    simCtx.lineWidth = 6;
    simCtx.beginPath();
    simCtx.arc(batCX, batCY, batR, spedoStart, spedoEnd);
    simCtx.stroke();

    const batColor = simBattery < 20 ? '#ff4444' : simBattery < 40 ? '#ffaa00' : '#00e676';
    simCtx.shadowColor = batColor;
    simCtx.shadowBlur  = 8;
    simCtx.strokeStyle = batColor;
    simCtx.lineWidth   = 6;
    simCtx.beginPath();
    simCtx.arc(batCX, batCY, batR, spedoStart, spedoStart + (spedoEnd - spedoStart) * batFrac);
    simCtx.stroke();
    simCtx.shadowBlur = 0;

    simCtx.font = `bold ${Math.round(batR * 0.44)}px 'Space Grotesk', monospace`;
    simCtx.fillStyle = '#ffffff';
    simCtx.textAlign = 'center';
    simCtx.fillText(Math.round(simBattery) + '%', batCX, batCY + 5);
    simCtx.font = `${Math.round(batR * 0.28)}px 'Space Grotesk', monospace`;
    simCtx.fillStyle = 'rgba(255,255,255,0.55)';
    simCtx.fillText('BATT', batCX, batCY + batR * 0.38);

    // ── 21. DRAW HANDS ON STEERING WHEEL ──
    drawHands();

    simCtx.restore();
}

function updateSimHUD() {
    const accelFill = document.getElementById("pedal-throttle-fill");
    const brakeFill = document.getElementById("pedal-brake-fill");
    const pedalThrottle = document.getElementById("pedal-throttle");
    const pedalBrake = document.getElementById("pedal-brake");
    
    if (accelFill && pedalThrottle) {
        accelFill.style.height = `${simAccel}%`;
        if (simAccel > 0) pedalThrottle.classList.add("active");
        else pedalThrottle.classList.remove("active");
    }
    if (brakeFill && pedalBrake) {
        brakeFill.style.height = `${simBrake}%`;
        if (simBrake > 0) pedalBrake.classList.add("active");
        else pedalBrake.classList.remove("active");
    }
    
    const fields = {
        "sim-gauge-speed": `${simSpeed.toFixed(1)} km/h`,
        "sim-gauge-rpm": `${Math.round(simRpm)} rpm`,
        "sim-gauge-battery": `${simBattery.toFixed(1)}%`,
        "sim-gauge-tyre": `${simTyrePressure.toFixed(1)} PSI`,
        "sim-gauge-temp": `${simTemp.toFixed(1)} °C`,
        "sim-gauge-steering": `${simSteeringAngle.toFixed(1)}°`
    };
    
    for (const [id, val] of Object.entries(fields)) {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    }
}

async function streamTelemetryData() {
    if (!simVin) return;
    
    const timestamp = new Date().toISOString();
    const lat = 19.0760 + (simStep * 0.0001);
    const lon = 72.8777 + (simStep * 0.0001);
    
    let calculatedAccel = 0.0;
    if (simAccel > 0) calculatedAccel = (simSpeed > 90) ? 1.4 : 3.5;
    else if (simBrake > 0) calculatedAccel = -4.8;
    
    let roadSlip = simActiveWarning && simActiveWarning.includes("SLIP");
    let currentBrakeValue = simBrake;
    if (roadSlip) {
        calculatedAccel = -2.8;
        currentBrakeValue = 30.0;
    }
    
    const payload = {
        vin: simVin,
        timestamp: timestamp,
        speed: parseFloat(simSpeed.toFixed(2)),
        acceleration: parseFloat(calculatedAccel.toFixed(2)),
        brake: parseFloat(currentBrakeValue.toFixed(2)),
        steering: parseFloat(simSteeringAngle.toFixed(2)),
        batteryPercentage: parseFloat(simBattery.toFixed(2)),
        roadType: simRoadType,
        weather: simWeather,
        latitude: parseFloat(lat.toFixed(6)),
        longitude: parseFloat(lon.toFixed(6)),
        motorRpm: parseFloat(simRpm.toFixed(2)),
        temperature: parseFloat(simTemp.toFixed(2)),
        tyrePressure: parseFloat(simTyrePressure.toFixed(2))
    };
    
    simStep++;
    
    try {
        if (stompClient && stompClient.connected && currentVin === simVin) {
            console.log("Ingesting dynamic telemetry via WebSocket STOMP stream:", payload);
            stompClient.send("/app/telemetry", {}, JSON.stringify(payload));
        } else {
            console.log("Ingesting dynamic telemetry via HTTP POST endpoint:", payload);
            await fetch(`${API_BASE}/telemetry`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
        }
    } catch (err) {
        console.error("Telemetry streaming endpoint ingestion error:", err);
    }
}
