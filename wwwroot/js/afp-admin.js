// ?? Admin Screens & State ?????????????????????????????????????????????????????
// Covers: admin panel, reports, billing, analytics, geo manager.
// Extracted from afp-screens.js for maintainability.
// All functions remain global so inline onclick= attributes in Index.cshtml work unchanged.

// ?? State (namespaced; legacy globals aliased for inline onclick= compatibility) ??
const AdminState = (() => {
    let _adminTab     = "overview";
    let _adminPending = [];
    let _adminAllPets = [];
    let _adminStats   = null;
    let _geoView      = "cities";
    let _selCity      = null;
    let _selNigam     = null;
    let _selZone      = null;
    let _geoCities    = [];
    let _geoNigams    = [];
    let _geoZones     = [];
    let _geoWards     = [];
    let _rcReportId   = null;
    let _rcEditId     = null;
    let _rcComments   = [];
    let _lastBilling  = null;

    return {
        get adminTab()      { return _adminTab; },      set adminTab(v)      { _adminTab = v; },
        get adminPending()  { return _adminPending; },  set adminPending(v)  { _adminPending = v; },
        get adminAllPets()  { return _adminAllPets; },  set adminAllPets(v)  { _adminAllPets = v; },
        get adminStats()    { return _adminStats; },    set adminStats(v)    { _adminStats = v; },
        get geoView()       { return _geoView; },       set geoView(v)       { _geoView = v; },
        get selCity()       { return _selCity; },       set selCity(v)       { _selCity = v; },
        get selNigam()      { return _selNigam; },      set selNigam(v)      { _selNigam = v; },
        get selZone()       { return _selZone; },       set selZone(v)       { _selZone = v; },
        get geoCities()     { return _geoCities; },     set geoCities(v)     { _geoCities = v; },
        get geoNigams()     { return _geoNigams; },     set geoNigams(v)     { _geoNigams = v; },
        get geoZones()      { return _geoZones; },      set geoZones(v)      { _geoZones = v; },
        get geoWards()      { return _geoWards; },      set geoWards(v)      { _geoWards = v; },
        get rcReportId()    { return _rcReportId; },    set rcReportId(v)    { _rcReportId = v; },
        get rcEditId()      { return _rcEditId; },      set rcEditId(v)      { _rcEditId = v; },
        get rcComments()    { return _rcComments; },    set rcComments(v)    { _rcComments = v; },
        get lastBilling()   { return _lastBilling; },   set lastBilling(v)   { _lastBilling = v; },
        resetAdmin() {
            _adminTab = "overview"; _adminPending = []; _adminAllPets = []; _adminStats = null;
            _geoView = "cities"; _selCity = null; _selNigam = null; _selZone = null;
            _geoCities = []; _geoNigams = []; _geoZones = []; _geoWards = [];
        },
    };
})();

// Legacy global aliases — keep inline onclick= handlers working without any HTML changes
Object.defineProperty(window, "_adminTab",      { get: () => AdminState.adminTab,     set: v => { AdminState.adminTab = v; } });
Object.defineProperty(window, "_adminPending",  { get: () => AdminState.adminPending, set: v => { AdminState.adminPending = v; } });
Object.defineProperty(window, "_adminAllPets",  { get: () => AdminState.adminAllPets, set: v => { AdminState.adminAllPets = v; } });
Object.defineProperty(window, "_adminStats",    { get: () => AdminState.adminStats,   set: v => { AdminState.adminStats = v; } });
Object.defineProperty(window, "_geoView",       { get: () => AdminState.geoView,      set: v => { AdminState.geoView = v; } });
Object.defineProperty(window, "_selCity",       { get: () => AdminState.selCity,      set: v => { AdminState.selCity = v; } });
Object.defineProperty(window, "_selNigam",      { get: () => AdminState.selNigam,     set: v => { AdminState.selNigam = v; } });
Object.defineProperty(window, "_selZone",       { get: () => AdminState.selZone,      set: v => { AdminState.selZone = v; } });
Object.defineProperty(window, "_geoCities",     { get: () => AdminState.geoCities,    set: v => { AdminState.geoCities = v; } });
Object.defineProperty(window, "_geoNigams",     { get: () => AdminState.geoNigams,    set: v => { AdminState.geoNigams = v; } });
Object.defineProperty(window, "_geoZones",      { get: () => AdminState.geoZones,     set: v => { AdminState.geoZones = v; } });
Object.defineProperty(window, "_geoWards",      { get: () => AdminState.geoWards,     set: v => { AdminState.geoWards = v; } });
Object.defineProperty(window, "_rcReportId",    { get: () => AdminState.rcReportId,   set: v => { AdminState.rcReportId = v; } });
Object.defineProperty(window, "_rcEditId",      { get: () => AdminState.rcEditId,     set: v => { AdminState.rcEditId = v; } });
Object.defineProperty(window, "_rcComments",    { get: () => AdminState.rcComments,   set: v => { AdminState.rcComments = v; } });
Object.defineProperty(window, "_lastBillingData",{ get: () => AdminState.lastBilling, set: v => { AdminState.lastBilling = v; } });

// ?? SCREEN: ADMIN ?????????????????????????????????????????????????????????????
async function loadAdmin() {
    const user = AFP.getUser();
    if (!user) { AFP.go("splash"); return; }
    AdminState.resetAdmin();
    document.getElementById("admin-role-badge").innerHTML =
        badgeHTML((user.role || "").replace("_", " "), "or");
    renderAdminTabBar(user);
    await renderAdminTab(AdminState.adminTab);
}

function renderAdminTabBar(user) {
const isSA           = user?.role === "super_admin";
const canManageUsers = ["super_admin","city_admin","nigam_admin","zone_admin","ward_admin"].includes(user?.role);
// The Fees tab is visible to whoever can actually edit them:
//   • super_admin  — can edit any nigam's fees
//   • nigam_admin  — can edit their own nigam's fees only
// (See PUT /api/geo/nigams/:id in the Node backend for the auth check.)
const canEditFees    = isSA || user?.role === "nigam_admin";
const tabs = [
    { key: "overview",   label: "Overview" },
    { key: "pending",    label: `Pending (${AdminState.adminPending.length})` },
    { key: "pets",       label: "Pets" },
    { key: "insights",   label: "\ud83d\udcca Insights" },
    ...(canManageUsers ? [{ key: "users",     label: "\ud83d\udc65 Users"     }] : []),
    ...(canManageUsers ? [{ key: "reports",   label: "\ud83d\udccb Reports"   }] : []),
    ...(canManageUsers ? [{ key: "billing",   label: "&#x1F4B3; Billing"     }] : []),
    ...(canEditFees    ? [{ key: "fees",      label: "&#x1F4B0; Fees"        }] : []),
    ...(canManageUsers ? [{ key: "feedback",  label: "&#x2B50; Feedback"     }] : []),
    ...(isSA ? [{ key: "cities",    label: "Cities"       }] : []),
    ...(isSA ? [{ key: "routing",   label: "\ud83d\udcb3 Routing" }] : []),
    ...(isSA ? [{ key: "listings",  label: "\ud83d\udccb Listings" }] : []),
    ...(isSA ? [{ key: "doctors",   label: "+ Doctors"    }] : []),
    ...(isSA ? [{ key: "shops",     label: "+ Shops"      }] : []),
    ...(isSA ? [{ key: "analytics", label: "&#x1F4CA; Stats" }] : []),
    ...(isSA ? [{ key: "logs",      label: "&#x1F4DC; Logs"  }] : []),
];
    document.getElementById("admin-tabs").innerHTML = tabs.map(t =>
        `<button class="tab${AdminState.adminTab === t.key ? " active" : ""}"
             data-tab="${t.key}"
             onclick="adminSetTab('${t.key}')">${t.label}</button>`
    ).join("");
}

async function adminSetTab(tab) {
    AdminState.adminTab = tab;
    document.querySelectorAll("#admin-tabs .tab").forEach(t =>
        t.classList.toggle("active", t.dataset.tab === tab));
    await renderAdminTab(tab);
}

async function renderAdminTab(tab) {
    const body = document.getElementById("admin-body");
    const user = AFP.getUser();

    if (tab === "overview") {
        try {
            if (!AdminState.adminStats) {
                const [s, p] = await Promise.all([
                    AFP.GET("/api/admin/stats"),
                    AFP.GET("/api/pets/pending"),
                ]);
                AdminState.adminStats   = s;
                AdminState.adminPending = p;
                renderAdminTabBar(user);
            }
            const s = AdminState.adminStats;
            const geoLabel = user?.role === "super_admin"
                ? `&#x2B50; Super Admin`
                : user?.role === "city_admin"
                ? `&#x1F3D9;&#xFE0F; ${escHtml(user?.city_name || "")} &mdash; City Admin`
                : user?.role === "nigam_admin"
                ? `&#x1F3DB;&#xFE0F; ${escHtml(user?.nigam_name || "")} &mdash; Nigam Admin`
                : user?.role === "zone_admin"
                ? `&#x1F5FA;&#xFE0F; ${escHtml(user?.zone_name || "")} &mdash; ${escHtml(user?.nigam_name || "")}`
                : `&#x1F3DB;&#xFE0F; ${escHtml(user?.ward_number || "")} &mdash; ${escHtml(user?.nigam_name || "")}`;
            const panelLabel = user?.role === "super_admin" ? "System Overview"
                : user?.role === "city_admin"  ? "City dashboard"
                : user?.role === "nigam_admin" ? "Nigam dashboard"
                : user?.role === "zone_admin"  ? "Zone dashboard" : "Ward dashboard";
            body.innerHTML = `
                <div style="margin-bottom:15px">
                    <div class="cpill"><span class="cpill-tx">${geoLabel}</span></div>
                    <div style="font-size:20px;font-weight:700">${panelLabel}</div>
                </div>
                <div style="display:flex;gap:9px;margin-bottom:18px">
                    <div class="scard" style="flex:1">
                        <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Total</div>
                        <div style="font-size:26px;font-weight:700">${s?.total || 0}</div>
                    </div>
                    <div class="scard" style="flex:1">
                        <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Pending</div>
                        <div style="font-size:26px;font-weight:700;color:var(--wn)">${s?.pending || 0}</div>
                    </div>
                    <div class="scard" style="flex:1">
                        <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Approved</div>
                        <div style="font-size:26px;font-weight:700;color:var(--ok)">${s?.approved || 0}</div>
                    </div>
                </div>
                ${alertBoxHTML("info", `${AdminState.adminPending.length} application${AdminState.adminPending.length !== 1 ? "s" : ""} pending review.`)}
                <div id="admin-analytics" style="margin-top:8px"></div>`;
            // Async: load Chart.js (once) and analytics data, then render charts
            renderAnalyticsDashboard();
        } catch (ex) {
            body.innerHTML = alertBoxHTML("err", "Failed to load stats: " + ex.message);
        }

    } else if (tab === "pending") {
        renderLoading(body);
        try {
            AdminState.adminPending = await AFP.GET("/api/pets/pending");
            renderAdminTabBar(user);
            if (AdminState.adminPending.length === 0) {
                renderEmpty(body, "&#x2705;", "All caught up! No pending applications.");
                return;
            }
            body.innerHTML = `
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;align-items:center">
                    <label class="checkbox-row" style="cursor:pointer;background:var(--sf2);padding:8px 12px;border-radius:9px;margin:0">
                        <input type="checkbox" id="pending-select-all" style="width:16px;height:16px;margin-right:8px;accent-color:var(--or);cursor:pointer"
                            onchange="pendingToggleSelectAll(this.checked)" />
                        <span class="checkbox-lbl" style="font-size:13px;font-weight:600">Select all</span>
                    </label>
                    <button id="pending-bulk-approve"
                        class="btn btn-success btn-small btn-w-auto"
                        style="padding:8px 14px;font-size:12px;display:none"
                        onclick="pendingBulkApprove()">
                        &#x2705; Approve Selected (<span id="pending-sel-count">0</span>)
                    </button>
                </div>
                ${AdminState.adminPending.map(p => `
                <div class="card" style="margin-bottom:11px" id="pending-card-${p.id}">
                    <div style="display:flex;gap:11px;align-items:center;margin-bottom:11px">
                        <input type="checkbox" class="pending-chk" data-id="${p.id}"
                            style="width:18px;height:18px;accent-color:var(--or);cursor:pointer"
                            onchange="pendingUpdateSelCount()" />
                        <div style="width:44px;height:44px;background:var(--or-p);border-radius:11px;
                                    display:flex;align-items:center;justify-content:center;font-size:22px">
                            ${AFP.spIco(p.species)}
                        </div>
                        <div style="flex:1">
                            <div style="font-size:14px;font-weight:600">${escHtml(p.name)}</div>
                            <div style="font-size:12px;color:var(--tx2)">${escHtml(p.breed || "")} &middot; ${escHtml(p.owner_name || "")}</div>
                            <div style="font-size:11px;color:var(--tx3)">${AFP.fmt(p.created_at)}</div>
                        </div>
                        ${badgeHTML("Pending", "pn")}
                    </div>
                    <div style="background:var(--sf2);border-radius:8px;padding:9px;margin-bottom:11px;font-size:12px;color:var(--tx2)">
                        Species: ${escHtml(p.species)} &middot; Colour: ${escHtml(p.colour || "")} &middot; DOB: ${AFP.fmt(p.date_of_birth)}
                    </div>
                    <div class="d-row">
                        <button id="approve-btn-${p.id}" class="btn btn-success btn-small" onclick="adminApprove(${p.id})">&#x2705; Approve</button>
                        <button id="reject-btn-${p.id}"  class="btn btn-danger  btn-small" onclick="adminReject(${p.id})">&#x274C; Reject</button>
                    </div>
                </div>`).join("")}`;
        } catch (ex) {
            body.innerHTML = alertBoxHTML("err", "Failed to load pending: " + ex.message);
        }

    } else if (tab === "pets") {
        renderLoading(body);
        try {
            AdminState.adminAllPets = await AFP.GET("/api/admin/pets");
            if (AdminState.adminAllPets.length === 0) { renderEmpty(body, "&#x1F43E;", "No pets found"); return; }
            body.innerHTML = AdminState.adminAllPets.map(p => petCardHTML(p, `openPet(${p.id})`)).join("");
        } catch (ex) {
            body.innerHTML = alertBoxHTML("err", "Failed to load pets: " + ex.message);
        }

    } else if (tab === "users") {
        await UserMgmt.loadUserMgmt(body);

    } else if (tab === "insights") {
        await renderAdminInsights(body);


    } else if (tab === "reports") {
        await renderAdminReports(body);

    } else if (tab === "cities") {
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await renderGeoManager(body);

    } else if (tab === "routing") {
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await renderPaymentRoutingHealth(body);

    } else if (tab === "listings") {
        // Vet / shop application queue — super_admin only. The BusinessMgmt
        // module gates access again server-side; this is just the UI shortcut.
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await BusinessMgmt.loadBusinessMgmt(body);

    } else if (tab === "doctors") {
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await DoctorMgmt.loadDoctorMgmt(body);

    } else if (tab === "shops") {
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await ShopMgmt.loadShopMgmt(body);

    } else if (tab === "billing") {
        await renderAdminBilling(body);

    } else if (tab === "fees") {
        // Fee editor is shared between super_admin (any nigam) and nigam_admin
        // (their own nigam). The FeeMgmt module gates each action on the
        // caller's role and returns the same UI in both cases.
        if (!["super_admin", "nigam_admin"].includes(user?.role)) {
            body.innerHTML = alertBoxHTML("warn", "Super Admin or Nigam Admin access required.");
            return;
        }
        await FeeMgmt.loadFeeMgmt(body);
    } else if (tab === "feedback") {
        await renderAdminFeedback(body);
    } else if (tab === "analytics") {
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await renderAnalyticsDashboard(body);
    } else if (tab === "logs") {
        if (user?.role !== "super_admin") { body.innerHTML = alertBoxHTML("warn", "Super admin access required."); return; }
        await AuditLogs.loadLogs(body);
    }
}

async function adminApprove(id) {
    const btn = document.getElementById(`approve-btn-${id}`);
    if (btn) btn.classList.add("loading");
    try {
        await AFP.PATCH(`/api/pets/${id}/approve`, { note: "" });
        AFP.tst("Pet approved!");
        AdminState.adminStats = null;
        await renderAdminTab("pending");
    } catch (ex) { AFP.tst("Failed: " + ex.message); }
    finally { if (btn) btn.classList.remove("loading"); }
}

async function adminReject(id) {
    const btn = document.getElementById(`reject-btn-${id}`);
    if (btn) btn.classList.add("loading");
    try {
        await AFP.PATCH(`/api/pets/${id}/reject`, { note: "Rejected by ward admin" });
        AFP.tst("Pet rejected.");
        AdminState.adminStats = null;
        await renderAdminTab("pending");
    } catch (ex) { AFP.tst("Failed: " + ex.message); }
    finally { if (btn) btn.classList.remove("loading"); }
}

// ?? Pending bulk approve helpers ?????????????????????????????????????????????
function pendingUpdateSelCount() {
    const boxes = document.querySelectorAll(".pending-chk");
    const sel   = Array.from(boxes).filter(b => b.checked).length;
    const cnt   = document.getElementById("pending-sel-count");
    const btn   = document.getElementById("pending-bulk-approve");
    if (cnt) cnt.textContent = sel;
    if (btn) btn.style.display = sel > 0 ? "" : "none";
    const all = document.getElementById("pending-select-all");
    if (all) all.checked = (sel > 0 && sel === boxes.length);
}
function pendingToggleSelectAll(checked) {
    document.querySelectorAll(".pending-chk").forEach(b => { b.checked = !!checked; });
    pendingUpdateSelCount();
}
async function pendingBulkApprove() {
    const ids = Array.from(document.querySelectorAll(".pending-chk"))
        .filter(b => b.checked).map(b => +b.dataset.id);
    if (ids.length === 0) return;
    if (!confirm(`Approve ${ids.length} pet${ids.length === 1 ? "" : "s"}?`)) return;
    const btn = document.getElementById("pending-bulk-approve");
    if (btn) btn.classList.add("loading");
    try {
        const res = await AFP.POST("/api/pets/bulk-approve", { ids, note: "Bulk approved" });
        AFP.tst(`Approved ${res.approved || 0} of ${res.requested || ids.length}.`);
        AdminState.adminStats = null;
        await renderAdminTab("pending");
    } catch (ex) {
        AFP.tst("Bulk approve failed: " + ex.message);
        if (btn) btn.classList.remove("loading");
    }
}

// ?? Billing CSV export ???????????????????????????????????????????????????????
function exportBillingCSV() {
    if (!AdminState.lastBilling) { AFP.tst("No billing data to export."); return; }
    const { data, from, to, groupBy } = AdminState.lastBilling;
    const { rows = [], summary = {} } = data;
    const grpLabel = { ward:"Ward", zone:"Zone", nigam:"Nigam", city:"City" }[groupBy] || "Group";
    const showCity = groupBy !== "city";
    const q = (v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = [grpLabel, ...(showCity ? ["City"] : []), "Total", "Approved", "Pending", "Estimated Revenue (INR)"];
    const lines  = [header.join(",")];
    rows.forEach(r => {
        const cells = [
            r.group_label || "",
            ...(showCity ? [r.city_name || ""] : []),
            r.total || 0, r.approved || 0, r.pending || 0, Number(r.estimated_revenue || 0),
        ];
        lines.push(cells.map(q).join(","));
    });
    lines.push("");
    lines.push([`TOTAL`, ...(showCity ? [""] : []),
        summary.total || 0, summary.approved || 0, summary.pending || 0, Number(summary.revenue || 0),
    ].map(q).join(","));
    const csv  = "\uFEFF" + lines.join("\r\n"); // BOM for Excel
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `billing-${from}_to_${to}-${groupBy}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    AFP.tst("CSV exported.");
}

// ?? Global search ?????????????????????????????????????????????????????????????
let _globalSearchTimer = null;
function openGlobalSearch() {
    const modal = document.getElementById("gs-modal");
    if (!modal) return;
    const inp = document.getElementById("gs-input");
    const res = document.getElementById("gs-results");
    if (inp) inp.value = "";
    if (res) res.innerHTML = `<div style="text-align:center;color:var(--tx3);padding:20px;font-size:13px">Type 2+ characters to search across users, pets, doctors and shops.</div>`;
    modal.style.display = "flex";
    setTimeout(() => inp?.focus(), 50);
}
function closeGlobalSearch() {
    const modal = document.getElementById("gs-modal");
    if (modal) modal.style.display = "none";
}
function globalSearchOnInput(val) {
    clearTimeout(_globalSearchTimer);
    _globalSearchTimer = setTimeout(() => _runGlobalSearch(val), 300);
}
async function _runGlobalSearch(q) {
    const res = document.getElementById("gs-results");
    if (!res) return;
    q = (q || "").trim();
    if (q.length < 2) {
        res.innerHTML = `<div style="text-align:center;color:var(--tx3);padding:20px;font-size:13px">Type 2+ characters to search across users, pets, doctors and shops.</div>`;
        return;
    }
    renderLoading(res);
    try {
        const data = await AFP.GET(`/api/admin/search?q=${encodeURIComponent(q)}&limit=6`);
        const section = (title, icon, rows, renderRow, emptyMsg) => {
            const inner = (rows && rows.length)
                ? rows.map(renderRow).join("")
                : `<div style="font-size:12px;color:var(--tx3);padding:6px 10px">${escHtml(emptyMsg)}</div>`;
            return `
                <div style="margin-bottom:14px">
                    <div style="font-size:10px;font-weight:700;color:var(--tx2);text-transform:uppercase;
                                letter-spacing:.5px;padding:0 4px;margin-bottom:6px">
                        ${icon} ${escHtml(title)} <span style="color:var(--tx3)">(${rows?.length || 0})</span>
                    </div>
                    <div style="display:flex;flex-direction:column;gap:6px">${inner}</div>
                </div>`;
        };
        const row = (icon, title, subtitle) => `
            <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--sf2);border-radius:8px">
                <div style="font-size:18px;flex-shrink:0">${icon}</div>
                <div style="min-width:0;flex:1">
                    <div style="font-size:13px;font-weight:600;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${title}</div>
                    <div style="font-size:11px;color:var(--tx2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${subtitle}</div>
                </div>
            </div>`;
        res.innerHTML =
            section("Users", "&#x1F464;", data.users, u => row(
                "&#x1F464;",
                `${escHtml(u.name || "")} <span style="font-size:10px;color:var(--tx3);font-weight:400;text-transform:uppercase">${escHtml((u.role || "").replace("_", " "))}</span>`,
                `${escHtml(u.mobile || "")}${u.email ? " &middot; " + escHtml(u.email) : ""}`,
            ), "No matching users.") +
            section("Pets", "&#x1F43E;", data.pets, p => row(
                AFP.spIco(p.species),
                `${escHtml(p.name || "")} <span style="font-size:10px;color:var(--tx3);font-family:monospace">${escHtml(p.pet_id || "")}</span>`,
                `${escHtml(p.owner_name || "\u2014")} &middot; ${escHtml(p.registration_status || "")}`,
            ), "No matching pets.") +
            section("Doctors", "&#x1F468;&#x200D;&#x2695;&#xFE0F;", data.doctors, d => row(
                "&#x1FA7A;",
                escHtml(d.name || ""),
                `${escHtml(d.clinic_name || "")}${d.mobile ? " &middot; " + escHtml(d.mobile) : ""}`,
            ), "No matching doctors.") +
            section("Shops", "&#x1F6D2;", data.shops, s => row(
                "&#x1F6D2;",
                escHtml(s.name || ""),
                `${escHtml(s.owner_name || "")}${s.mobile ? " &middot; " + escHtml(s.mobile) : ""}`,
            ), "No matching shops.");
    } catch (ex) {
        res.innerHTML = alertBoxHTML("err", "Search failed: " + ex.message);
    }
}

// ?? Reports ???????????????????????????????????????????????????????????????????
async function renderAdminReports(body) {
    renderLoading(body);
    const REPORT_LABELS = {
        stray:      "&#x1F43E; Stray / Abandoned",
        lost:       "&#x1F50D; Lost Pet",
        unlicensed: "&#x1F4CB; Unlicensed Pet",
        cruelty:    "&#x26A0;&#xFE0F; Animal Cruelty",
    };
    try {
        const reports = await AFP.GET("/api/reports");
        if (!Array.isArray(reports) || reports.length === 0) {
            const user = AFP.getUser();
            const emptyMsg = user?.role === "super_admin" ? "No reports submitted yet."
                : user?.role === "city_admin"  ? "No reports in your city yet."
                : user?.role === "nigam_admin" ? "No reports in your nigam yet."
                : user?.role === "zone_admin"  ? "No reports in your zone yet."
                : "No reports in your ward yet.";
            renderEmpty(body, "&#x1F4CB;", emptyMsg);
            return;
        }
        body._reports = reports;
        const open     = reports.filter(r => r.status === "open").length;
        const resolved = reports.filter(r => r.status !== "open").length;
        body.innerHTML = `
            <div class="chips" style="margin-bottom:13px">
                <button class="chip report-filter-chip active" data-flt="all"
                    onclick="filterReports(this,'all')">All (${reports.length})</button>
                <button class="chip report-filter-chip" data-flt="open"
                    onclick="filterReports(this,'open')">&#x1F7E1; Open (${open})</button>
                <button class="chip report-filter-chip" data-flt="resolved"
                    onclick="filterReports(this,'resolved')">&#x2705; Resolved (${resolved})</button>
            </div>
            <div id="reports-list"></div>`;
        _renderReportsList(reports, "all");
    } catch (ex) {
        body.innerHTML = alertBoxHTML("err", "Failed to load reports: " + ex.message);
    }
}

function filterReports(btn, filter) {
    document.querySelectorAll(".report-filter-chip").forEach(c => c.classList.remove("active"));
    btn.classList.add("active");
    const body    = document.getElementById("admin-body");
    const reports = body?._reports || [];
    _renderReportsList(reports, filter);
}

function _renderReportsList(reports, filter) {
    const listEl = document.getElementById("reports-list");
    if (!listEl) return;
    const REPORT_LABELS = {
        stray:      "&#x1F43E; Stray / Abandoned",
        lost:       "&#x1F50D; Lost Pet",
        unlicensed: "&#x1F4CB; Unlicensed Pet",
        cruelty:    "&#x26A0;&#xFE0F; Animal Cruelty",
    };
    const filtered = filter === "all" ? reports
        : filter === "open" ? reports.filter(r => r.status === "open")
        : reports.filter(r => r.status !== "open");
    if (filtered.length === 0) {
        renderEmpty(listEl, "&#x1F4CB;", filter === "open" ? "No open reports." : "No resolved reports yet.");
        return;
    }
    listEl.innerHTML = filtered.map(r => {
        const isOpen = r.status === "open";
        return `
        <div class="card" style="margin-bottom:11px" id="report-card-${r.id}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <div style="font-size:14px;font-weight:600">${REPORT_LABELS[r.report_type] || escHtml(r.report_type)}</div>
                ${badgeHTML(isOpen ? "Open" : "Resolved", isOpen ? "pn" : "ok")}
            </div>
            <div style="font-size:12px;color:var(--tx2);margin-bottom:4px">&#x1F4CD; ${escHtml(r.last_seen_address || "No address given")}</div>
            <div style="font-size:11px;color:var(--tx3);margin-bottom:${isOpen ? "10px" : "6px"}">
                Reporter: ${escHtml(r.reporter_name || "Anonymous")} &middot;
                Mobile: ${escHtml(r.reporter_mobile || "\u2014")} &middot; ${AFP.fmt(r.created_at)}
            </div>
            ${!isOpen && r.resolution_note ? `
            <div style="font-size:11px;color:var(--ok);margin-top:4px;padding:6px 10px;
                        background:var(--ok-p);border-radius:7px;margin-bottom:6px">
                &#x2705; ${escHtml(r.resolution_note)}
            </div>` : ""}
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
                <button class="btn btn-outline btn-small btn-w-auto" style="padding:7px 12px;font-size:12px"
                    data-report-json="${escHtml(JSON.stringify(r))}"
                    onclick="openReportCommentsModal(${r.id}, this.dataset.reportJson)">
                    &#x1F4AC; Comments
                </button>
                ${isOpen ? `
                <input id="resolve-note-${r.id}" class="field-input"
                    style="flex:1;min-width:120px;font-size:12px;padding:7px 10px"
                    placeholder="Resolution note (optional)&hellip;" />
                <button id="resolve-btn-${r.id}" class="btn btn-success btn-small btn-w-auto"
                    style="padding:8px 14px;white-space:nowrap" onclick="resolveReport(${r.id})">
                    &#x2714;&#xFE0F; Resolve
                </button>` : ""}
            </div>
        </div>`;
    }).join("");
}

async function resolveReport(id) {
    const noteEl = document.getElementById(`resolve-note-${id}`);
    const btn    = document.getElementById(`resolve-btn-${id}`);
    const note   = noteEl?.value.trim() || "";
    if (btn) { btn.classList.add("loading"); btn.disabled = true; }
    try {
        await AFP.PATCH(`/api/reports/${id}/resolve`, { note });
        AFP.tst("Report marked as resolved!");
        const body = document.getElementById("admin-body");
        await renderAdminReports(body);
    } catch (ex) {
        AFP.tst("\u26A0\uFE0F Failed: " + ex.message);
        if (btn) { btn.classList.remove("loading"); btn.disabled = false; }
    }
}

// ?? Report Comments Modal ?????????????????????????????????????????????????????
async function openReportCommentsModal(reportId, reportJson) {
    AdminState.rcReportId = reportId;
    AdminState.rcEditId   = null;
    AdminState.rcComments = [];
    const modal     = document.getElementById("rc-modal");
    const summary   = document.getElementById("rc-report-summary");
    const input     = document.getElementById("rc-comment-input");
    const errEl     = document.getElementById("rc-comment-err");
    const lbl       = document.getElementById("rc-form-label");
    const cancelBtn = document.getElementById("rc-cancel-edit-btn");
    if (!modal) return;
    let report = {};
    try {
        const raw = reportJson;
        report = (typeof raw === "string" && raw.length > 0) ? JSON.parse(raw) : (raw || {});
    } catch { }
    const REPORT_LABELS = { stray:"Stray / Abandoned", lost:"Lost Pet", unlicensed:"Unlicensed Pet", cruelty:"Animal Cruelty" };
    summary.innerHTML = `
        <strong>${escHtml(REPORT_LABELS[report.report_type] || report.report_type || "")}</strong>
        &nbsp;&middot;&nbsp; ${escHtml(report.last_seen_address || "No address")}
        &nbsp;&middot;&nbsp; Reporter: ${escHtml(report.reporter_name || "Anonymous")}
        &nbsp;&middot;&nbsp; ${AFP.fmt(report.created_at)}`;
    input.value          = "";
    errEl.style.display  = "none";
    lbl.textContent      = "Add Comment";
    cancelBtn.style.display = "none";
    modal.style.display = "flex";
    await _rcLoadComments();
}

async function _rcLoadComments() {
    const listEl = document.getElementById("rc-comments-list");
    if (!listEl || !AdminState.rcReportId) return;
    renderLoading(listEl);
    try {
        const data = await AFP.GET(`/api/reports/${AdminState.rcReportId}/comments`);
        AdminState.rcComments = Array.isArray(data) ? data : [];
        _rcRenderComments();
    } catch (ex) {
        listEl.innerHTML = `<div style="color:var(--er);font-size:12px;padding:8px">Failed to load comments: ${escHtml(ex.message)}</div>`;
    }
}

function _rcRenderComments() {
    const listEl = document.getElementById("rc-comments-list");
    const user   = AFP.getUser();
    if (!listEl) return;
    if (AdminState.rcComments.length === 0) {
        listEl.innerHTML = `<div style="text-align:center;padding:16px;color:var(--tx3);font-size:12px">No comments yet. Be the first to add one.</div>`;
        return;
    }
    listEl.innerHTML = AdminState.rcComments.map(c => {
        const isMine    = (c.admin_name === user?.name) || false;
        const isEditing = AdminState.rcEditId === c.id;
        return `
        <div id="rc-comment-row-${c.id}"
             style="background:${isEditing ? "var(--or-p)" : "var(--sf2)"};
                    border-radius:9px;padding:10px 12px;border:1px solid ${isEditing ? "var(--or)" : "var(--bd)"}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
                <div style="flex:1">
                    <div style="font-size:13px;line-height:19px;color:var(--tx);white-space:pre-wrap">${escHtml(c.comment)}</div>
                </div>
                ${isMine ? `
                <button class="icon-btn" style="background:var(--bl-p);flex-shrink:0;width:30px;height:30px;font-size:14px"
                    title="Edit comment" onclick="rcStartEdit(${c.id})">&#x270F;&#xFE0F;</button>` : ""}
            </div>
            <div style="font-size:10px;color:var(--tx3);margin-top:5px">
                ${escHtml(c.admin_name || "")}
                ${c.admin_role ? `&middot; ${escHtml(c.admin_role.replace("_"," "))}` : ""}
                &middot; ${AFP.fmt(c.created_at)}
                ${c.updated_at !== c.created_at ? " (edited)" : ""}
            </div>
        </div>`;
    }).join("");
    listEl.scrollTop = listEl.scrollHeight;
}

function rcStartEdit(commentId) {
    const c = AdminState.rcComments.find(x => x.id === commentId);
    if (!c) return;
    AdminState.rcEditId = commentId;
    const input     = document.getElementById("rc-comment-input");
    const lbl       = document.getElementById("rc-form-label");
    const cancelBtn = document.getElementById("rc-cancel-edit-btn");
    const errEl     = document.getElementById("rc-comment-err");
    if (input)     { input.value = c.comment; input.focus(); }
    if (lbl)       lbl.textContent = "Edit Comment";
    if (cancelBtn) cancelBtn.style.display = "";
    if (errEl)     { errEl.textContent = ""; errEl.style.display = "none"; }
    _rcRenderComments();
}

function rcCancelEdit() {
    AdminState.rcEditId = null;
    const input     = document.getElementById("rc-comment-input");
    const lbl       = document.getElementById("rc-form-label");
    const cancelBtn = document.getElementById("rc-cancel-edit-btn");
    const errEl     = document.getElementById("rc-comment-err");
    if (input)     input.value = "";
    if (lbl)       lbl.textContent = "Add Comment";
    if (cancelBtn) cancelBtn.style.display = "none";
    if (errEl)     { errEl.textContent = ""; errEl.style.display = "none"; }
    _rcRenderComments();
}

async function rcSaveComment() {
    const input   = document.getElementById("rc-comment-input");
    const errEl   = document.getElementById("rc-comment-err");
    const btn     = document.getElementById("rc-save-btn");
    const comment = input?.value.trim() || "";
    if (!comment) {
        if (errEl) { errEl.textContent = "Comment cannot be empty."; errEl.style.display = "block"; }
        input?.focus(); return;
    }
    if (errEl) { errEl.textContent = ""; errEl.style.display = "none"; }
    if (btn) { btn.classList.add("loading"); btn.disabled = true; }
    try {
        if (AdminState.rcEditId) {
            await AFP.PUT(`/api/reports/${AdminState.rcReportId}/comments/${AdminState.rcEditId}`, { comment });
            AFP.tst("Comment updated!");
            rcCancelEdit();
        } else {
            await AFP.POST(`/api/reports/${AdminState.rcReportId}/comments`, { comment });
            AFP.tst("Comment added!");
            if (input) input.value = "";
        }
        await _rcLoadComments();
    } catch (ex) {
        if (errEl) { errEl.textContent = ex.message || "Failed to save comment."; errEl.style.display = "block"; }
    } finally {
        if (btn) { btn.classList.remove("loading"); btn.disabled = false; }
    }
}

function closeReportCommentsModal() {
    const modal = document.getElementById("rc-modal");
    if (modal) modal.style.display = "none";
    AdminState.rcReportId = null;
    AdminState.rcEditId   = null;
    AdminState.rcComments = [];
}

// ?? Billing ???????????????????????????????????????????????????????????????????
async function renderAdminBilling(body) {
    renderLoading(body);
    const user = AFP.getUser();
    const now  = new Date();
    const y    = now.getFullYear();
    const m    = String(now.getMonth() + 1).padStart(2, "0");
    const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
    const fromD = `${y}-${m}-01`;
    const toD   = `${y}-${m}-${String(lastDay).padStart(2, "0")}`;
    const role  = user?.role;
    const groupByOptions = (role === "super_admin" || role === "city_admin")
        ? [["ward","By Ward"],["zone","By Zone"],["nigam","By Nigam"],["city","By City"]]
        : role === "nigam_admin" ? [["ward","By Ward"],["zone","By Zone"]]
        : [["ward","By Ward"]];
    body.innerHTML = `
        <div style="font-size:17px;font-weight:700;margin-bottom:13px">&#x1F4B3; Billing &amp; Revenue Report</div>
        <div class="card" style="margin-bottom:14px">
            <div class="d-row" style="flex-wrap:wrap;gap:10px">
                <div class="field" style="margin-bottom:0;flex:1;min-width:120px">
                    <label class="field-label">From</label>
                    <input id="billing-from" type="date" class="field-input" value="${fromD}">
                </div>
                <div class="field" style="margin-bottom:0;flex:1;min-width:120px">
                    <label class="field-label">To</label>
                    <input id="billing-to" type="date" class="field-input" value="${toD}">
                </div>
                <div class="field" style="margin-bottom:0;flex:1;min-width:120px">
                    <label class="field-label">Group by</label>
                    <select id="billing-groupby" class="field-input">
                        ${groupByOptions.map(([v, l]) => `<option value="${v}">${l}</option>`).join("")}
                    </select>
                </div>
            </div>
            <div class="d-row" style="margin-top:12px;gap:8px;flex-wrap:wrap">
                <button class="btn btn-primary btn-small btn-w-auto" style="padding:9px 16px"
                    onclick="loadBillingReport()">&#x1F50D; Generate</button>
                <button class="btn btn-ghost btn-small btn-w-auto" style="padding:9px 14px"
                    onclick="billingSetQuick('month')">This Month</button>
                <button class="btn btn-ghost btn-small btn-w-auto" style="padding:9px 14px"
                    onclick="billingSetQuick('quarter')">This Quarter</button>
                <button class="btn btn-ghost btn-small btn-w-auto" style="padding:9px 14px"
                    onclick="billingSetQuick('year')">This Year</button>
            </div>
        </div>
        <div id="billing-result"></div>`;
    await loadBillingReport();
}

function billingSetQuick(period) {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    let from, to;
    if (period === "month")   { from = new Date(y, m, 1);               to = new Date(y, m + 1, 0); }
    else if (period === "quarter") { const qs = Math.floor(m/3)*3; from = new Date(y, qs, 1); to = new Date(y, qs+3, 0); }
    else                      { from = new Date(y, 0, 1);               to = new Date(y, 11, 31); }
    const fmt = d => d.toISOString().split("T")[0];
    const fEl = document.getElementById("billing-from");
    const tEl = document.getElementById("billing-to");
    if (fEl) fEl.value = fmt(from);
    if (tEl) tEl.value = fmt(to);
    loadBillingReport();
}

async function loadBillingReport() {
    const resultEl = document.getElementById("billing-result");
    if (!resultEl) return;
    renderLoading(resultEl);
    const from    = document.getElementById("billing-from")?.value    || "";
    const to      = document.getElementById("billing-to")?.value      || "";
    const groupBy = document.getElementById("billing-groupby")?.value || "ward";
    try {
        const data = await AFP.GET(`/api/admin/billing?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&groupBy=${groupBy}`);
        AdminState.lastBilling = { data, from, to, groupBy };
        const { rows, summary } = data;
        if (!rows || rows.length === 0) { renderEmpty(resultEl, "&#x1F4B3;", "No registrations in this period."); return; }
        const fmtINR   = n => `\u20B9\u00A0${Number(n || 0).toLocaleString("en-IN")}`;
        const grpLabel = { ward:"Ward", zone:"Zone", nigam:"Nigam", city:"City" }[groupBy] || "Group";
        const showCity = groupBy !== "city";
        const rowsHTML = rows.map(r => `
            <tr style="border-bottom:1px solid var(--bd)">
                <td style="padding:8px 10px;font-weight:600">${escHtml(r.group_label || "\u2014")}</td>
                ${showCity ? `<td style="padding:8px 10px;font-size:11px;color:var(--tx2)">${escHtml(r.city_name || "")}</td>` : ""}
                <td style="padding:8px 10px;text-align:center">${r.total || 0}</td>
                <td style="padding:8px 10px;text-align:center;color:var(--ok);font-weight:600">${r.approved || 0}</td>
                <td style="padding:8px 10px;text-align:center;color:var(--wn)">${r.pending || 0}</td>
                <td style="padding:8px 10px;text-align:right;font-weight:700;color:var(--or)">${fmtINR(r.estimated_revenue)}</td>
            </tr>`).join("");
        resultEl.innerHTML = `
            <div class="sgrid" style="margin-bottom:13px">
                <div class="scard" style="flex:1">
                    <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Total Pets</div>
                    <div style="font-size:24px;font-weight:700">${summary.total}</div>
                </div>
                <div class="scard" style="flex:1">
                    <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Approved</div>
                    <div style="font-size:24px;font-weight:700;color:var(--ok)">${summary.approved}</div>
                </div>
                <div class="scard" style="flex:1;background:var(--or-p);border:1.5px solid var(--or)">
                    <div style="font-size:10px;color:var(--or);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Est. Revenue</div>
                    <div style="font-size:20px;font-weight:700;color:var(--or)">${fmtINR(summary.revenue)}</div>
                </div>
            </div>
            <div style="overflow-x:auto;margin-bottom:12px;border:1px solid var(--bd);border-radius:10px">
                <table style="width:100%;border-collapse:collapse;font-size:13px">
                    <thead><tr style="background:var(--sf2)">
                        <th style="text-align:left;padding:9px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2)">${grpLabel}</th>
                        ${showCity ? `<th style="text-align:left;padding:9px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2)">City</th>` : ""}
                        <th style="text-align:center;padding:9px 8px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2)">Total</th>
                        <th style="text-align:center;padding:9px 8px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2)">Approved</th>
                        <th style="text-align:center;padding:9px 8px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2)">Pending</th>
                        <th style="text-align:right;padding:9px 10px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2)">Revenue</th>
                    </tr></thead>
                    <tbody>${rowsHTML}</tbody>
                    <tfoot><tr style="background:var(--or-p);font-weight:700;border-top:2px solid var(--or)">
                        <td style="padding:9px 10px" colspan="${showCity ? 2 : 1}">TOTAL</td>
                        <td style="text-align:center;padding:9px 8px">${summary.total}</td>
                        <td style="text-align:center;padding:9px 8px;color:var(--ok)">${summary.approved}</td>
                        <td style="text-align:center;padding:9px 8px;color:var(--wn)">${summary.pending}</td>
                        <td style="text-align:right;padding:9px 10px;color:var(--or)">${fmtINR(summary.revenue)}</td>
                    </tr></tfoot>
                </table>
            </div>
            <button class="btn btn-outline" style="width:auto;padding:10px 20px"
                onclick="printBillingInvoice()">&#x1F5A8;&#xFE0F; Print / Export Invoice</button>
            <button class="btn btn-ghost" style="width:auto;padding:10px 20px;margin-left:8px"
                onclick="exportBillingCSV()">&#x1F4C4; Export CSV</button>`;
    } catch (ex) {
        resultEl.innerHTML = alertBoxHTML("err", "Failed to load billing data: " + ex.message);
    }
}

function printBillingInvoice() {
    if (!AdminState.lastBilling) { AFP.tst("No billing data to print."); return; }
    const { data, from, to, groupBy } = AdminState.lastBilling;
    const user     = AFP.getUser();
    const { rows = [], summary = {} } = data;
    const e        = s => String(s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
    const fmtINR   = n => `\u20B9\u00A0${Number(n || 0).toLocaleString("en-IN")}`;
    const fmtDate  = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "\u2014";
    const issuedOn = new Date().toLocaleDateString("en-IN",{day:"2-digit",month:"long",year:"numeric"});
    const grpLabel = { ward:"Ward", zone:"Zone", nigam:"Nigam", city:"City" }[groupBy] || "Group";
    const showCity = groupBy !== "city";
    const invoiceNo= `AFP-BILL-${new Date().getFullYear()}-${String(new Date().getMonth()+1).padStart(2,"0")}-${String(Date.now()).slice(-4)}`;
    const rowsHTML = rows.map(r => `
        <tr>
            <td style="padding:6px 10px;border-bottom:1px solid #f0ebe0;font-weight:600">${e(r.group_label || "\u2014")}</td>
            ${showCity ? `<td style="padding:6px 10px;border-bottom:1px solid #f0ebe0;color:#666;font-size:11px">${e(r.city_name || "")}</td>` : ""}
            <td style="padding:6px 10px;border-bottom:1px solid #f0ebe0;text-align:center">${r.total || 0}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #f0ebe0;text-align:center;color:#065F46;font-weight:600">${r.approved || 0}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #f0ebe0;text-align:center;color:#92400E">${r.pending || 0}</td>
            <td style="padding:6px 10px;border-bottom:1px solid #f0ebe0;text-align:right;font-weight:700;color:#E8670A">${fmtINR(r.estimated_revenue)}</td>
        </tr>`).join("");
    const win = window.open("","_blank","width=900,height=700,scrollbars=yes");
    if (!win) { AFP.tst("\u26A0\uFE0F Please allow pop-ups to print."); return; }
    win.document.write(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">
<title>Billing Report \u2013 ${e(from)} to ${e(to)}</title>
<style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:-apple-system,sans-serif;background:#f0ebe0;padding:20px}
.actions{display:flex;gap:10px;justify-content:center;margin-bottom:16px}
.bp{padding:10px 26px;border-radius:8px;font-size:14px;font-weight:700;cursor:pointer;background:#E8670A;color:#fff;border:none}
.bg{padding:10px 26px;border-radius:8px;font-size:14px;font-weight:600;cursor:pointer;background:transparent;color:#5A564F;border:2px solid #c5bdb0}
.inv{width:100%;max-width:800px;margin:0 auto;background:#fff;border:2px solid #D4AF37}
.hdr{background:linear-gradient(135deg,#1A1814,#3A3228);color:#fff;padding:22px 28px;display:flex;align-items:center;gap:18px}
.emblem{width:60px;height:60px;border-radius:50%;background:rgba(212,175,55,.15);border:2px solid rgba(212,175,55,.5);display:flex;align-items:center;justify-content:center;font-size:28px;flex-shrink:0}
.hdr-mid{flex:1}.hdr-gov{font-size:9px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,.5);margin-bottom:2px}
.hdr-title{font-size:18px;font-weight:700;color:#F5D87A;margin-bottom:2px}.hdr-sub{font-size:11px;color:rgba(255,255,255,.6)}
.hdr-right{text-align:right;flex-shrink:0}.inv-lbl{font-size:9px;color:rgba(255,255,255,.4);letter-spacing:1px;font-family:monospace;margin-bottom:4px}
.inv-no{background:#E8670A;color:#fff;padding:4px 12px;border-radius:5px;font-size:11px;font-weight:700;font-family:monospace}
.band{background:#D4AF37;padding:8px 28px;display:flex;align-items:center;justify-content:center;gap:14px}
.band-title{font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#1A1814}
.band-deco{font-size:9px;color:rgba(0,0,0,.35);letter-spacing:3px}
.body{padding:20px 28px}.meta{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:18px}
.meta-box{background:#f7f3ec;border:1px solid #D4AF37;border-radius:7px;padding:10px 14px;min-width:130px;flex:1}
.meta-lbl{font-size:9px;text-transform:uppercase;letter-spacing:.8px;color:#8B6914;font-weight:600;margin-bottom:3px}
.meta-val{font-size:13px;font-weight:700;color:#1A1814}
.summary{display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px}
.scard{flex:1;min-width:100px;background:linear-gradient(135deg,#FFF3E8,#fff);border:1.5px solid #D4AF37;border-radius:9px;padding:12px;text-align:center}
.scard-icon{font-size:20px;margin-bottom:4px}.scard-val{font-size:20px;font-weight:700;color:#1A1814}
.scard-lbl{font-size:9px;text-transform:uppercase;letter-spacing:.5px;color:#8B6914;margin-top:2px}
.sec{font-size:9px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;color:#8B6914;border-bottom:1px solid #D4AF37;padding-bottom:5px;margin-bottom:11px}
table{width:100%;border-collapse:collapse;font-size:12px}thead tr{background:#f7f3ec}
th{text-align:left;padding:8px 10px;font-size:9px;text-transform:uppercase;letter-spacing:.5px;color:#8B6914;font-weight:700;border-bottom:2px solid #D4AF37}
tfoot tr{background:#FFF3E8;border-top:2px solid #E8670A}tfoot td{font-weight:700;padding:9px 10px;color:#1A1814}
.note{margin-top:14px;padding:10px 14px;background:#f7f3ec;border-radius:7px;border:1px solid #D4AF37;font-size:10px;color:#666;line-height:16px}
.ftr{background:#1A1814;color:rgba(255,255,255,.4);padding:8px 28px;display:flex;justify-content:space-between;font-size:9px;letter-spacing:.3px}
@media print{body{background:#fff;padding:0}.actions{display:none!important}.inv{max-width:100%}@page{size:A4;margin:12mm}}</style>
</head><body>
<div class="actions">
  <button class="bp" onclick="window.print()">&#x1F5A8;&#xFE0F;&nbsp; Print / Save as PDF</button>
  <button class="bg" onclick="window.close()">&#x2715; Close</button>
</div>
<div class="inv">
  <div class="hdr">
    <div class="emblem">&#x1F3DB;&#xFE0F;</div>
    <div class="hdr-mid">
      <div class="hdr-gov">Government of India \u2014 Municipal Corporation</div>
      <div class="hdr-title">Pet Registration Billing Statement</div>
      <div class="hdr-sub">${e(user?.nigam_name || user?.city_name || "All For Pets \u2014 Municipal Portal")}</div>
    </div>
    <div class="hdr-right"><div class="inv-lbl">INVOICE NO.</div><div class="inv-no">${e(invoiceNo)}</div></div>
  </div>
  <div class="band"><span class="band-deco">&#x25C6; &#x25C6; &#x25C6;</span><span class="band-title">Revenue &amp; Registration Summary</span><span class="band-deco">&#x25C6; &#x25C6; &#x25C6;</span></div>
  <div class="body">
    <div class="meta">
      <div class="meta-box"><div class="meta-lbl">Period From</div><div class="meta-val">${e(fmtDate(from))}</div></div>
      <div class="meta-box"><div class="meta-lbl">Period To</div><div class="meta-val">${e(fmtDate(to))}</div></div>
      <div class="meta-box"><div class="meta-lbl">Grouped By</div><div class="meta-val">${e(grpLabel)}</div></div>
      <div class="meta-box"><div class="meta-lbl">Prepared By</div><div class="meta-val">${e(user?.name || "Admin")} \u2014 ${e((user?.role||"").replace("_"," "))}</div></div>
      <div class="meta-box"><div class="meta-lbl">Issued On</div><div class="meta-val">${e(issuedOn)}</div></div>
    </div>
    <div class="summary">
      <div class="scard"><div class="scard-icon">&#x1F43E;</div><div class="scard-val">${summary.total||0}</div><div class="scard-lbl">Total Pets</div></div>
      <div class="scard"><div class="scard-icon">&#x2705;</div><div class="scard-val">${summary.approved||0}</div><div class="scard-lbl">Approved</div></div>
      <div class="scard"><div class="scard-icon">&#x23F3;</div><div class="scard-val">${summary.pending||0}</div><div class="scard-lbl">Pending</div></div>
      <div class="scard" style="border-color:#E8670A">
        <div class="scard-icon">&#x1F4B0;</div>
        <div class="scard-val" style="color:#E8670A">${fmtINR(summary.revenue)}</div>
        <div class="scard-lbl" style="color:#E8670A">Est. Revenue</div>
      </div>
    </div>
    <div class="sec">Registration Breakdown by ${e(grpLabel)}</div>
    <table>
      <thead><tr>
        <th>${e(grpLabel)}</th>${showCity ? "<th>City</th>" : ""}
        <th style="text-align:center">Total</th><th style="text-align:center">Approved</th>
        <th style="text-align:center">Pending</th><th style="text-align:right">Est. Revenue</th>
      </tr></thead>
      <tbody>${rowsHTML}</tbody>
      <tfoot><tr>
        <td colspan="${showCity?2:1}">TOTAL</td>
        <td style="text-align:center">${summary.total||0}</td>
        <td style="text-align:center;color:#065F46">${summary.approved||0}</td>
        <td style="text-align:center;color:#92400E">${summary.pending||0}</td>
        <td style="text-align:right;color:#E8670A">${fmtINR(summary.revenue)}</td>
      </tr></tfoot>
    </table>
    <div class="note"><strong style="color:#8B6914">Note:</strong> Estimated revenue = Approved Pets \u00D7 Nigam Registration Fee. Renewal and transfer revenues are not included.</div>
  </div>
  <div class="ftr">
    <span>Issued: ${e(issuedOn)}</span><span>allforpets.nagarnigam.gov.in</span><span>Period: ${e(from)} to ${e(to)}</span>
  </div>
</div></body></html>`);
    win.document.close();
}

// ?? Geo Manager ???????????????????????????????????????????????????????????????
async function renderGeoManager(container) {
    AdminState.geoView = "cities"; AdminState.selCity = null; AdminState.selNigam = null; AdminState.selZone = null;
    await renderGeoView(container);
}

// ?? Payment Routing Health (super_admin) ?????????????????????????????????????
// Small readiness board for municipal payment routing:
//   • Nigam linked account present?
//   • Platform linked account configured?
//   • Commission percent configured?
// Helps ops verify whether pet registration/renewal payments will route
// directly to Nigam accounts (with or without platform commission split).
async function renderPaymentRoutingHealth(body) {
    renderLoading(body);
    try {
        const [health, nigams] = await Promise.all([
            AFP.GET("/api/payment?handler=RoutingHealth"),
            AFP.GET("/api/geo/nigams/all"),
        ]);

        const commissionPct = Number(health.platformFeePct || 0);
        const platformOk    = !!health.platformLinkedAccountConfigured;
        const municipalOk   = !!health.municipalKeysConfigured;

        const rows = (nigams || []).map(n => {
            const linked = !!(n.razorpay_account_id && String(n.razorpay_account_id).trim());
            const directReady = linked && municipalOk;
            const splitReady  = directReady && platformOk && commissionPct > 0;
            return { n, linked, directReady, splitReady };
        });

        const linkedCount = rows.filter(r => r.linked).length;
        const directCount = rows.filter(r => r.directReady).length;
        const splitCount  = rows.filter(r => r.splitReady).length;

        body.innerHTML = `
            <div style="font-size:17px;font-weight:700;margin-bottom:4px">&#x1F4B3; Payment Routing Health</div>
            <div style="font-size:12px;color:var(--tx2);margin-bottom:13px">
                Readiness check for direct Nigam credit via Razorpay Route.
            </div>

            <div class="sgrid" style="padding:0;margin-bottom:12px">
                <div class="scard">
                    <div class="scard-lbl">Nigams (total)</div>
                    <div class="scard-val">${rows.length}</div>
                </div>
                <div class="scard">
                    <div class="scard-lbl">Linked account set</div>
                    <div class="scard-val">${linkedCount}</div>
                </div>
                <div class="scard">
                    <div class="scard-lbl">Direct credit ready</div>
                    <div class="scard-val" style="color:var(--ok)">${directCount}</div>
                </div>
                <div class="scard">
                    <div class="scard-lbl">Split-ready</div>
                    <div class="scard-val" style="color:var(--or)">${splitCount}</div>
                </div>
            </div>

            <div class="card" style="margin-bottom:12px">
                <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
                    ${badgeHTML(municipalOk ? "Municipal keys configured" : "Municipal keys missing", municipalOk ? "ok" : "rj")}
                    ${badgeHTML(platformOk ? "Platform linked account configured" : "Platform linked account missing", platformOk ? "ok" : "wn")}
                    ${badgeHTML(`Commission: ${commissionPct}%`, commissionPct > 0 ? "in" : "pn")}
                </div>
                <div style="font-size:11px;color:var(--tx3);margin-top:8px;line-height:1.55">
                    Direct-credit works when a Nigam has a linked account and municipal Razorpay keys are configured.
                    Commission split additionally needs platform linked account + commission percent &gt; 0.
                </div>
            </div>

            <div style="display:flex;flex-direction:column;gap:8px">
                ${rows.map(({ n, linked, directReady, splitReady }) => `
                    <div class="card" style="margin:0">
                        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
                            <div style="min-width:0;flex:1">
                                <div style="font-weight:700;font-size:14px">${escHtml(n.name || "")}</div>
                                <div style="font-size:11px;color:var(--tx3);margin-top:2px">
                                    City ID: ${escHtml(String(n.city_id || "—"))}
                                    ${n.razorpay_account_id ? ` &middot; <code style="font-size:11px">${escHtml(n.razorpay_account_id)}</code>` : ""}
                                </div>
                            </div>
                            <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">
                                ${badgeHTML(linked ? "Linked" : "Not linked", linked ? "ok" : "rj")}
                                ${badgeHTML(directReady ? "Direct ready" : "Direct not ready", directReady ? "ok" : "wn")}
                                ${badgeHTML(splitReady ? "Split ready" : "Split not ready", splitReady ? "in" : "pn")}
                            </div>
                        </div>
                    </div>`).join("")}
            </div>

            <div style="margin-top:12px;display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn-outline btn-small btn-w-auto" style="padding:9px 14px"
                        onclick="adminSetTab('cities')">
                    &#x1F3DB;&#xFE0F; Manage Nigams
                </button>
                <button class="btn btn-ghost btn-small btn-w-auto" style="padding:9px 14px"
                        onclick="renderPaymentRoutingHealth(document.getElementById('admin-body'))">
                    &#x1F504; Refresh
                </button>
            </div>`;
    } catch (ex) {
        body.innerHTML = alertBoxHTML("err", "Failed to load routing health: " + ex.message);
    }
}

function geoBreadcrumb() {
    let html = `<div class="breadcrumb">
        <button class="${AdminState.geoView === "cities" ? "active" : ""}" onclick="geoGoCity()">Cities</button>`;
    if (AdminState.selCity) {
        html += `<span class="breadcrumb-sep">&#8250;</span>
            <button class="${AdminState.geoView === "nigams" ? "active" : ""}" onclick="geoGoNigam()">${escHtml(AdminState.selCity.name)}</button>`;
    }
    if (AdminState.selNigam) {
        html += `<span class="breadcrumb-sep">&#8250;</span>
            <button class="${AdminState.geoView === "zones" ? "active" : ""}" onclick="geoGoZone()">${escHtml(AdminState.selNigam.name)}</button>`;
    }
    if (AdminState.selZone) {
        html += `<span class="breadcrumb-sep">&#8250;</span>
            <span style="font-size:13px;font-weight:700">${escHtml(AdminState.selZone.name)}</span>`;
    }
    return html + `</div>`;
}

async function renderGeoView(container) {
    const body = container || document.getElementById("admin-body");
    renderLoading(body);

    if (AdminState.geoView === "cities") {
        try { AdminState.geoCities = (await AFP.GET("/api/geo/cities/all")) || []; } catch { AdminState.geoCities = []; }
        body.innerHTML = geoBreadcrumb() + `
            <button class="btn btn-primary btn-small" style="margin-bottom:14px" onclick="openGeoModal('addCity')">+ Add New City</button>
            ${AdminState.geoCities.length === 0
                ? `<div class="center"><div class="center-icon">&#x1F3D9;&#xFE0F;</div><div class="center-text">No cities yet</div></div>`
                : AdminState.geoCities.map(c => `
                    <div class="card" style="margin-bottom:10px">
                        <div style="display:flex;align-items:center;gap:10px">
                            <div style="flex:1;cursor:pointer" onclick="geoOpenCity(${c.id})">
                                <div style="font-weight:600;font-size:14px">${escHtml(c.name)}</div>
                                <div style="font-size:12px;color:var(--tx2);margin-top:2px">${escHtml(c.state || "")}</div>
                                <div style="font-size:11px;color:var(--tx3);margin-top:3px">
                                    ${c.nigam_count||0} nigams &middot; ${c.zone_count||0} zones &middot;
                                    ${c.ward_count||0} wards &middot; ${c.pet_count||0} pets
                                </div>
                            </div>
                            ${badgeHTML(c.is_active ? "Active" : "Inactive", c.is_active ? "ok" : "rj")}
                            <button class="icon-btn" style="background:var(--bl-p)" title="Edit" onclick='openGeoModal("editCity",${c.id})'>&#x270F;&#xFE0F;</button>
                            ${geoActionButtons("city", c, "name")}
                        </div>
                        <button style="background:none;border:none;margin-top:10px;font-size:12px;color:var(--or);font-weight:600;cursor:pointer;padding:0"
                            onclick="geoOpenCity(${c.id})">View nigams &#8594;</button>
                    </div>`).join("")}`;

    } else if (AdminState.geoView === "nigams" && AdminState.selCity) {
        try { AdminState.geoNigams = (await AFP.GET(`/api/geo/nigams/all?cityId=${AdminState.selCity.id}`)) || []; } catch { AdminState.geoNigams = []; }
        body.innerHTML = geoBreadcrumb() + `
            <div class="d-row" style="margin-bottom:14px">
                <button class="btn btn-ghost btn-small" onclick="geoGoCity()">&#8592; Back</button>
                <button class="btn btn-primary btn-small" onclick="openGeoModal('addNigam')">+ Add Nigam</button>
            </div>
            ${AdminState.geoNigams.length === 0
                ? `<div class="center"><div class="center-icon">&#x1F3DB;&#xFE0F;</div><div class="center-text">No nigams in ${escHtml(AdminState.selCity.name)}</div></div>`
                : AdminState.geoNigams.map(n => `
                    <div class="card" style="margin-bottom:10px">
                        <div style="display:flex;align-items:center;gap:10px">
                            <div style="flex:1;cursor:pointer" onclick="geoOpenNigam(${n.id})">
                                <div style="font-weight:600;font-size:13px">${escHtml(n.name)}</div>
                                <div style="font-size:11px;color:var(--tx3);margin-top:3px">${n.zone_count||0} zones &middot; ${n.ward_count||0} wards</div>
                                <div style="font-size:11px;color:var(--tx2);margin-top:4px">
                                    &#x1F4B3; Reg: &#x20B9;${n.registration_fee??200} &middot;
                                    Renew: &#x20B9;${n.renewal_fee??150} &middot;
                                    Transfer: &#x20B9;${n.transfer_fee??100}
                                </div>
                                <div style="font-size:11px;color:var(--tx2);margin-top:3px">
                                    &#x1F517; Razorpay linked account:
                                    ${n.razorpay_account_id
                                        ? `<code style="font-size:11px">${escHtml(n.razorpay_account_id)}</code>`
                                        : "<span style='color:var(--wn)'>Not set (falls back to single-account capture)</span>"}
                                </div>
                            </div>
                            ${badgeHTML(n.is_active ? "Active" : "Inactive", n.is_active ? "ok" : "rj")}
                            <button class="icon-btn" style="background:var(--bl-p)" title="Edit" onclick='openGeoModal("editNigam",${n.id})'>&#x270F;&#xFE0F;</button>
                            ${geoActionButtons("nigam", n, "name")}
                        </div>
                        <button style="background:none;border:none;margin-top:8px;font-size:12px;color:var(--or);font-weight:600;cursor:pointer;padding:0"
                            onclick="geoOpenNigam(${n.id})">View zones &#8594;</button>
                    </div>`).join("")}`;

    } else if (AdminState.geoView === "zones" && AdminState.selNigam) {
        try { AdminState.geoZones = (await AFP.GET(`/api/geo/zones/all?nigamId=${AdminState.selNigam.id}`)) || []; } catch { AdminState.geoZones = []; }
        body.innerHTML = geoBreadcrumb() + `
            <div class="d-row" style="margin-bottom:14px">
                <button class="btn btn-ghost btn-small" onclick="geoGoNigam()">&#8592; Back</button>
                <button class="btn btn-primary btn-small" onclick="openGeoModal('addZone')">+ Add Zone</button>
            </div>
            ${AdminState.geoZones.length === 0
                ? `<div class="center"><div class="center-icon">&#x1F5FA;&#xFE0F;</div><div class="center-text">No zones in ${escHtml(AdminState.selNigam.name)}</div></div>`
                : AdminState.geoZones.map(z => `
                    <div class="card" style="margin-bottom:10px">
                        <div style="display:flex;align-items:center;gap:10px">
                            <div style="flex:1;cursor:pointer" onclick="geoOpenZone(${z.id})">
                                <div style="font-weight:600;font-size:13px">${escHtml(z.name)}</div>
                                <div style="font-size:11px;color:var(--tx3);margin-top:3px">${z.ward_count||0} wards &middot; ${z.pet_count||0} pets</div>
                            </div>
                            ${badgeHTML(z.is_active ? "Active" : "Inactive", z.is_active ? "ok" : "rj")}
                            <button class="icon-btn" style="background:var(--bl-p)" title="Edit" onclick='openGeoModal("editZone",${z.id})'>&#x270F;&#xFE0F;</button>
                            ${geoActionButtons("zone", z, "name")}
                        </div>
                        <button style="background:none;border:none;margin-top:8px;font-size:12px;color:var(--or);font-weight:600;cursor:pointer;padding:0"
                            onclick="geoOpenZone(${z.id})">View wards &#8594;</button>
                    </div>`).join("")}`;

    } else if (AdminState.geoView === "wards" && AdminState.selZone) {
        try { AdminState.geoWards = (await AFP.GET(`/api/geo/wards/all?zoneId=${AdminState.selZone.id}`)) || []; } catch { AdminState.geoWards = []; }
        body.innerHTML = geoBreadcrumb() + `
            <div class="d-row" style="margin-bottom:14px">
                <button class="btn btn-ghost btn-small" onclick="geoGoZone()">&#8592; Back</button>
                <button class="btn btn-primary btn-small" onclick="openGeoModal('addWard')">+ Add Ward</button>
            </div>
            ${AdminState.geoWards.length === 0
                ? `<div class="center"><div class="center-icon">&#x1F4CD;</div><div class="center-text">No wards in ${escHtml(AdminState.selZone.name)}</div></div>`
                : AdminState.geoWards.map(w => `
                    <div class="card" style="display:flex;align-items:center;gap:10px;margin-bottom:8px">
                        <div style="flex:1">
                            <div style="font-weight:600;font-size:13px">${escHtml(w.ward_number)}</div>
                            <div style="font-size:11px;color:var(--tx3);margin-top:2px">${w.pet_count||0} pets</div>
                        </div>
                        ${badgeHTML(w.is_active ? "Active" : "Inactive", w.is_active ? "ok" : "rj")}
                        <button class="icon-btn" style="background:var(--bl-p)" title="Edit" onclick='openGeoModal("editWard",${w.id})'>&#x270F;&#xFE0F;</button>
                        ${geoActionButtons("ward", w, "ward_number")}
                    </div>`).join("")}`;
    }
}

// ?? Enable/Disable + Delete helpers ??????????????????????????????????????????
async function geoToggleActive(kind, id, nextActive) {
    const map = {
        city:  { url: `/api/geo/cities/${id}`,  body: { is_active: nextActive } },
        nigam: { url: `/api/geo/nigams/${id}`,  body: { is_active: nextActive } },
        zone:  { url: `/api/geo/zones/${id}`,   body: { is_active: nextActive } },
        ward:  { url: `/api/geo/wards/${id}`,   body: { is_active: nextActive } },
    }[kind];
    if (!map) return;
    try {
        await AFP.PUT(map.url, map.body);
        AFP.tst(nextActive ? "Enabled." : "Disabled.");
        await renderGeoView();
    } catch (ex) { AFP.tst("Failed: " + ex.message); }
}

async function geoDelete(kind, id, name) {
    const label = { city:"city", nigam:"nigam", zone:"zone", ward:"ward" }[kind] || kind;
    if (!confirm(`Delete this ${label} \u2014 "${name}"?\n\nThis is permanent and will fail if it still contains child records.`)) return;
    const url = {
        city:  `/api/geo/cities/${id}`,
        nigam: `/api/geo/nigams/${id}`,
        zone:  `/api/geo/zones/${id}`,
        ward:  `/api/geo/wards/${id}`,
    }[kind];
    try {
        await AFP.DELETE(url);
        AFP.tst(`${label[0].toUpperCase()+label.slice(1)} deleted.`);
        await renderGeoView();
    } catch (ex) {
        AFP.tst("Delete failed: " + (ex.message || "It may still contain child records."));
    }
}

function geoActionButtons(kind, item, nameField) {
const name = escHtml((item[nameField] || "").replace(/"/g, "'"));
// Normalise is_active — DB may return boolean, 0/1, or "0"/"1" via the MySQL shim.
const active = !!item.is_active && item.is_active !== 0 && item.is_active !== "0";
    return `
        <button class="icon-btn" style="background:${active ? "var(--wn-p, #FEF3C7)" : "var(--ok-p)"}"
            title="${active ? "Disable" : "Enable"}"
            onclick="geoToggleActive('${kind}',${item.id},${!active})">
            ${active ? "&#x1F6AB;" : "&#x2705;"}
        </button>
        <button class="icon-btn" style="background:var(--er-p)" title="Delete"
            onclick="geoDelete('${kind}',${item.id},'${name}')">
            &#x1F5D1;&#xFE0F;
        </button>`;
}

async function geoOpenCity(id)  { AdminState.selCity  = AdminState.geoCities.find(c => c.id === id); AdminState.selNigam = null; AdminState.selZone = null; AdminState.geoView = "nigams"; await renderGeoView(); }
async function geoOpenNigam(id) { AdminState.selNigam = AdminState.geoNigams.find(n => n.id === id); AdminState.selZone = null;  AdminState.geoView = "zones";  await renderGeoView(); }
async function geoOpenZone(id)  { AdminState.selZone  = AdminState.geoZones.find(z => z.id === id);  AdminState.geoView = "wards"; await renderGeoView(); }
async function geoGoCity()  { AdminState.geoView = "cities"; AdminState.selCity = null; AdminState.selNigam = null; AdminState.selZone = null; await renderGeoView(); }
async function geoGoNigam() { AdminState.geoView = "nigams"; AdminState.selNigam = null; AdminState.selZone = null; await renderGeoView(); }
async function geoGoZone()  { AdminState.geoView = "zones";  AdminState.selZone = null; await renderGeoView(); }

function openGeoModal(action, id) {
    const modal    = document.getElementById("geo-modal");
    const titleEl  = document.getElementById("geomodal-title");
    const fieldsEl = document.getElementById("geomodal-fields");
    const errEl    = document.getElementById("geomodal-err");
    if (!modal) return;
    errEl.innerHTML = "";
    let title = "", fields = [], saveHandler;

    if (action === "addCity") {
        title = "Add New City";
        fields = [{ id:"gf-name", label:"City name *", ph:"e.g. Pune" }, { id:"gf-state", label:"State *", ph:"e.g. Maharashtra" }];
        saveHandler = async () => {
            const n = document.getElementById("gf-name").value.trim();
            const s = document.getElementById("gf-state").value.trim();
            if (!n || !s) throw new Error("City name and state are required.");
            await AFP.POST("/api/geo/cities", { name:n, state:s });
            AFP.tst("City added!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "editCity") {
        const c = AdminState.geoCities.find(x => x.id === id);
        title = "Edit City";
        fields = [{ id:"gf-name", label:"City name *", ph:"e.g. Pune", val:c?.name }, { id:"gf-state", label:"State *", ph:"e.g. Maharashtra", val:c?.state }];
        saveHandler = async () => {
            const n = document.getElementById("gf-name").value.trim();
            const s = document.getElementById("gf-state").value.trim();
            if (!n || !s) throw new Error("City name and state are required.");
            await AFP.PUT(`/api/geo/cities/${id}`, { name:n, state:s, is_active:true });
            AFP.tst("Updated!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "addNigam") {
        title = `Add Nigam \u2014 ${AdminState.selCity?.name}`;
        fields = [
            { id:"gf-name",    label:"Nigam name *",                 ph:"e.g. Pune Municipal Corp" },
            { id:"gf-reg-fee", label:"Registration fee (\u20B9) *",  ph:"200", val:"200" },
            { id:"gf-ren-fee", label:"Renewal fee (\u20B9) *",       ph:"150", val:"150" },
            { id:"gf-txn-fee", label:"Transfer fee (\u20B9) *",      ph:"100", val:"100" },
            { id:"gf-rzp-acc", label:"Razorpay linked account id (optional)", ph:"acc_XXXXXXXXXXXXXX" },
        ];
        saveHandler = async () => {
            const n=document.getElementById("gf-name").value.trim(), rf=parseFloat(document.getElementById("gf-reg-fee").value), rnf=parseFloat(document.getElementById("gf-ren-fee").value), tf=parseFloat(document.getElementById("gf-txn-fee").value);
            const rzpAcc = document.getElementById("gf-rzp-acc").value.trim();
            if (!n) throw new Error("Nigam name is required.");
            if (isNaN(rf)||rf<0) throw new Error("Enter a valid registration fee.");
            if (isNaN(rnf)||rnf<0) throw new Error("Enter a valid renewal fee.");
            if (isNaN(tf)||tf<0) throw new Error("Enter a valid transfer fee.");
            await AFP.POST("/api/geo/nigams", {
                name:n,
                cityId:AdminState.selCity?.id,
                registration_fee:rf,
                renewal_fee:rnf,
                transfer_fee:tf,
                razorpay_account_id: rzpAcc || null,
            });
            AFP.tst("Nigam added!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "editNigam") {
        const n = AdminState.geoNigams.find(x => x.id === id);
        title = "Edit Nigam";
        fields = [
            { id:"gf-name",    label:"Nigam name *",                 ph:"Nigam name", val:n?.name },
            { id:"gf-reg-fee", label:"Registration fee (\u20B9) *",  ph:"200", val:n?.registration_fee??200 },
            { id:"gf-ren-fee", label:"Renewal fee (\u20B9) *",       ph:"150", val:n?.renewal_fee??150 },
            { id:"gf-txn-fee", label:"Transfer fee (\u20B9) *",      ph:"100", val:n?.transfer_fee??100 },
            { id:"gf-rzp-acc", label:"Razorpay linked account id (optional)", ph:"acc_XXXXXXXXXXXXXX", val:n?.razorpay_account_id || "" },
        ];
        saveHandler = async () => {
            const nm=document.getElementById("gf-name").value.trim(), rf=parseFloat(document.getElementById("gf-reg-fee").value), rnf=parseFloat(document.getElementById("gf-ren-fee").value), tf=parseFloat(document.getElementById("gf-txn-fee").value);
            const rzpAcc = document.getElementById("gf-rzp-acc").value.trim();
            if (!nm) throw new Error("Nigam name is required.");
            if (isNaN(rf)||rf<0) throw new Error("Enter a valid registration fee.");
            if (isNaN(rnf)||rnf<0) throw new Error("Enter a valid renewal fee.");
            if (isNaN(tf)||tf<0) throw new Error("Enter a valid transfer fee.");
            await AFP.PUT(`/api/geo/nigams/${id}`, {
                name:nm,
                is_active:true,
                registration_fee:rf,
                renewal_fee:rnf,
                transfer_fee:tf,
                razorpay_account_id: rzpAcc || null,
            });
            AFP.tst("Updated!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "addZone") {
        title = `Add Zone \u2014 ${AdminState.selNigam?.name}`;
        fields = [{ id:"gf-zone", label:"Zone name *", ph:"e.g. North Zone" }];
        saveHandler = async () => {
            const z = document.getElementById("gf-zone").value.trim();
            if (!z) throw new Error("Zone name is required.");
            await AFP.POST("/api/geo/zones", { name:z, nigamId:AdminState.selNigam?.id });
            AFP.tst("Zone added!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "editZone") {
        const z = AdminState.geoZones.find(x => x.id === id);
        title = "Edit Zone";
        fields = [{ id:"gf-zone", label:"Zone name *", ph:"e.g. North Zone", val:z?.name }];
        saveHandler = async () => {
            const zn = document.getElementById("gf-zone").value.trim();
            if (!zn) throw new Error("Zone name is required.");
            await AFP.PUT(`/api/geo/zones/${id}`, { name:zn, is_active:true });
            AFP.tst("Updated!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "addWard") {
        title = `Add Ward \u2014 ${AdminState.selZone?.name}`;
        fields = [{ id:"gf-ward", label:"Ward number / name *", ph:"e.g. Ward 15" }];
        saveHandler = async () => {
            const w = document.getElementById("gf-ward").value.trim();
            if (!w) throw new Error("Ward number is required.");
            await AFP.POST("/api/geo/wards", { wardNumber:w, zoneId:AdminState.selZone?.id, nigamId:AdminState.selNigam?.id });
            AFP.tst("Ward added!"); closeGeoModal(); await renderGeoView();
        };
    } else if (action === "editWard") {
        const w = AdminState.geoWards.find(x => x.id === id);
        title = "Edit Ward";
        fields = [{ id:"gf-ward", label:"Ward number / name *", ph:"e.g. Ward 15", val:w?.ward_number }];
        saveHandler = async () => {
            const wn = document.getElementById("gf-ward").value.trim();
            if (!wn) throw new Error("Ward number is required.");
            await AFP.PUT(`/api/geo/wards/${id}`, { wardNumber:wn, is_active:true });
            AFP.tst("Updated!"); closeGeoModal(); await renderGeoView();
        };
    }

    titleEl.textContent = title;
    fieldsEl.innerHTML  = fields.map(f => `
        <div class="field">
            <label class="field-label">${escHtml(f.label)}</label>
            <input id="${f.id}" class="field-input" placeholder="${escHtml(f.ph||"")}" value="${escHtml(f.val||"")}">
        </div>`).join("");
    modal._saveHandler  = saveHandler;
    modal.style.display = "flex";
}

async function geoModalSave() {
    const modal = document.getElementById("geo-modal");
    const errEl = document.getElementById("geomodal-err");
    const btn   = document.getElementById("geomodal-save-btn");
    errEl.innerHTML = "";
    btn.classList.add("loading");
    try {
        await modal._saveHandler();
    } catch (ex) {
        errEl.innerHTML = alertBoxHTML("err", ex.message || "Failed to save. Please try again.");
    } finally { btn.classList.remove("loading"); }
}

function closeGeoModal() {
    document.getElementById("geo-modal").style.display = "none";
}

// ?? Staff / citizen self-profile modal ??????????????????????????????????????
async function openStaffProfile() {
    const modal = document.getElementById("sp-modal");
    if (!modal) return;
    const errEl = document.getElementById("sp-err");
    if (errEl) errEl.innerHTML = "";
    // Reset password fields
    ["sp-cur-pw", "sp-new-pw"].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.value = ""; el.style.borderColor = ""; el.style.background = ""; }
    });
    modal.style.display = "flex";
    // Prefill from server (or fallback to cached user)
    try {
        const me = await AFP.GET("/api/auth/me");
        AFP.setUser(me);
        _fillStaffProfile(me);
    } catch {
        const u = AFP.getUser() || {};
        _fillStaffProfile(u);
    }
}

function _fillStaffProfile(u) {
    const info = document.getElementById("sp-info");
    if (info) {
        const parts = [];
        if (u.role)         parts.push(`<strong>${escHtml((u.role || "").replace("_", " "))}</strong>`);
        if (u.city_name)    parts.push(`&#x1F3D9;&#xFE0F; ${escHtml(u.city_name)}`);
        if (u.nigam_name)   parts.push(`&#x1F3DB;&#xFE0F; ${escHtml(u.nigam_name)}`);
        if (u.zone_name)    parts.push(`&#x1F5FA;&#xFE0F; ${escHtml(u.zone_name)}`);
        if (u.ward_number)  parts.push(`&#x1F4CD; ${escHtml(u.ward_number)}`);
        info.innerHTML = parts.join(" &middot; ") || "Signed in";
    }
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ""; };
    set("sp-name",    u.name);
    set("sp-mobile",  u.mobile);
    set("sp-email",   u.email);
    set("sp-address", u.address);
}

function closeStaffProfile() {
    const modal = document.getElementById("sp-modal");
    if (modal) modal.style.display = "none";
}

async function saveStaffProfile() {
    const btn   = document.getElementById("sp-save-btn");
    const errEl = document.getElementById("sp-err");
    if (errEl) errEl.innerHTML = "";
    const name    = document.getElementById("sp-name")?.value.trim()    || "";
    const mobile  = document.getElementById("sp-mobile")?.value.trim()  || "";
    const email   = document.getElementById("sp-email")?.value.trim()   || "";
    const address = document.getElementById("sp-address")?.value.trim() || "";
    const curPw   = document.getElementById("sp-cur-pw")?.value || "";
    const newPw   = document.getElementById("sp-new-pw")?.value || "";
    if (!name) { errEl.innerHTML = alertBoxHTML("err", "Name is required."); return; }
    if (!/^[6-9]\d{9}$/.test(mobile)) { errEl.innerHTML = alertBoxHTML("err", "Enter a valid 10-digit mobile number."); return; }
    if (newPw && !curPw) { errEl.innerHTML = alertBoxHTML("err", "Enter your current password to set a new one."); return; }
    if (newPw && !/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPw)) {
        errEl.innerHTML = alertBoxHTML("err", "New password must be at least 8 characters and include at least one letter and one digit.");
        return;
    }
    const payload = { name, mobile, email, address };
    if (newPw) { payload.currentPassword = curPw; payload.newPassword = newPw; }
    if (btn) { btn.classList.add("loading"); btn.disabled = true; }
    try {
        const updated = await AFP.PUT("/api/auth/me", payload);
        AFP.setUser(updated);
        AFP.tst("Profile updated.");
        closeStaffProfile();
    } catch (ex) {
        errEl.innerHTML = alertBoxHTML("err", ex.message || "Failed to save profile.");
    } finally { if (btn) { btn.classList.remove("loading"); btn.disabled = false; } }
}

// ?? Legacy doctor/shop form helpers (fallback; primary rendering via DoctorMgmt/ShopMgmt) ??
function renderAddDoctorForm(container) {
    container.innerHTML = `
        <div class="sec-title" style="margin-bottom:14px">Add New Vet / Doctor</div>
        <div id="adddoc-err"></div>
        <form id="adddoc-form" novalidate>
            <div class="field"><label class="field-label">Doctor name *</label><input id="ad-name" class="field-input" placeholder="Dr. Rajesh Verma"><div id="ad-name-err" style="color:var(--er);font-size:11px;font-weight:600;margin-top:3px;display:none"></div></div>
            <div class="field"><label class="field-label">Qualification</label><input id="ad-qual" class="field-input" placeholder="BVSc, MVSc"></div>
            <div class="field"><label class="field-label">Specialization</label><input id="ad-spec" class="field-input" placeholder="Small animals"></div>
            <div class="field"><label class="field-label">Clinic name</label><input id="ad-clinic" class="field-input" placeholder="Verma Pet Clinic"></div>
            <div class="field"><label class="field-label">Address *</label><input id="ad-addr" class="field-input" placeholder="Full address"><div id="ad-addr-err" style="color:var(--er);font-size:11px;font-weight:600;margin-top:3px;display:none"></div></div>
            <div class="field"><label class="field-label">Mobile *</label><input id="ad-mobile" class="field-input" placeholder="9800011111" type="tel" maxlength="10"><div id="ad-mobile-err" style="color:var(--er);font-size:11px;font-weight:600;margin-top:3px;display:none"></div></div>
            <div class="field"><label class="field-label">Timings</label><input id="ad-timings" class="field-input" placeholder="9am-7pm (Mon-Sat)"></div>
            <label class="checkbox-row" id="ad-24hr-row"><div class="checkbox" id="ad-24hr-box"></div><span class="checkbox-lbl">24-hour clinic</span></label>
            <button id="adddoc-btn" type="submit" class="btn btn-primary">Add Doctor &#8594;</button>
        </form>`;
    let is24hr = false;
    document.getElementById("ad-24hr-row").addEventListener("click", () => {
        is24hr = !is24hr;
        const box = document.getElementById("ad-24hr-box");
        box.classList.toggle("checked", is24hr);
        box.innerHTML = is24hr ? `<span style="color:#fff;font-size:13px">&#x2713;</span>` : "";
    });
    function _fErr(id, msg) { const e=document.getElementById(`${id}-err`),i=document.getElementById(id); if(e){e.textContent=msg||"";e.style.display=msg?"block":"none";}if(i){i.style.borderColor=msg?"var(--er)":"";i.style.background=msg?"var(--er-p)":"";}  }
    document.getElementById("ad-name").addEventListener("blur",function(){_fErr("ad-name",this.value.trim()?"":"Doctor name is required.");});
    document.getElementById("ad-addr").addEventListener("blur",function(){_fErr("ad-addr",this.value.trim()?"":"Address is required.");});
    document.getElementById("ad-mobile").addEventListener("blur",function(){_fErr("ad-mobile",!this.value.trim()?"Mobile is required.":/^[6-9]\d{9}$/.test(this.value.trim())?"":"Enter a valid 10-digit mobile number.");});
    document.getElementById("adddoc-form").addEventListener("submit", async function(e) {
        e.preventDefault();
        const user=AFP.getUser(), name=document.getElementById("ad-name").value.trim(), mobile=document.getElementById("ad-mobile").value.trim(), addr=document.getElementById("ad-addr").value.trim();
        let valid=true;
        if(!name){_fErr("ad-name","Doctor name is required.");valid=false;}
        if(!addr){_fErr("ad-addr","Address is required.");valid=false;}
        if(!mobile){_fErr("ad-mobile","Mobile is required.");valid=false;}
        else if(!/^[6-9]\d{9}$/.test(mobile)){_fErr("ad-mobile","Enter a valid 10-digit mobile number.");valid=false;}
        if(!valid)return;
        const btn=document.getElementById("adddoc-btn"); btn.classList.add("loading");
        try {
            await AFP.POST("/api/doctors",{name,qualification:document.getElementById("ad-qual").value,specialization:document.getElementById("ad-spec").value,clinicName:document.getElementById("ad-clinic").value,address:addr,mobile,timings:document.getElementById("ad-timings").value,is24hr,wardId:user.ward_id,nigamId:user.nigam_id,cityId:user.city_id});
            AFP.tst("Doctor added successfully!"); adminSetTab("overview");
        } catch(ex){document.getElementById("adddoc-err").innerHTML=alertBoxHTML("err",ex.message);}
        finally{btn.classList.remove("loading");}
    });
}

function renderAddShopForm(container) {
    container.innerHTML = `
        <div class="sec-title" style="margin-bottom:14px">Add New Pet Food Shop</div>
        <div id="addshop-err"></div>
        <form id="addshop-form" novalidate>
            <div class="field"><label class="field-label">Shop name *</label><input id="as-name" class="field-input" placeholder="Paws &amp; Claws"><div id="as-name-err" style="color:var(--er);font-size:11px;font-weight:600;margin-top:3px;display:none"></div></div>
            <div class="field"><label class="field-label">Owner name</label><input id="as-owner" class="field-input" placeholder="Amit Jain"></div>
            <div class="field"><label class="field-label">Address *</label><input id="as-addr" class="field-input" placeholder="Full address"><div id="as-addr-err" style="color:var(--er);font-size:11px;font-weight:600;margin-top:3px;display:none"></div></div>
            <div class="field"><label class="field-label">Mobile *</label><input id="as-mobile" class="field-input" placeholder="9911000001" type="tel" maxlength="10"><div id="as-mobile-err" style="color:var(--er);font-size:11px;font-weight:600;margin-top:3px;display:none"></div></div>
            <div class="field"><label class="field-label">Timings</label><input id="as-timings" class="field-input" placeholder="9am-9pm"></div>
            <div class="field"><label class="field-label">Speciality</label><input id="as-spec" class="field-input" placeholder="Dog food, cat food, accessories"></div>
            <button id="addshop-btn" type="submit" class="btn btn-primary">Add Shop &#8594;</button>
        </form>`;
    function _fErr(id,msg){const e=document.getElementById(`${id}-err`),i=document.getElementById(id);if(e){e.textContent=msg||"";e.style.display=msg?"block":"none";}if(i){i.style.borderColor=msg?"var(--er)":"";i.style.background=msg?"var(--er-p)":"";}}
    document.getElementById("as-name").addEventListener("blur",function(){_fErr("as-name",this.value.trim()?"":"Shop name is required.");});
    document.getElementById("as-addr").addEventListener("blur",function(){_fErr("as-addr",this.value.trim()?"":"Address is required.");});
    document.getElementById("as-mobile").addEventListener("blur",function(){_fErr("as-mobile",!this.value.trim()?"Mobile is required.":/^[6-9]\d{9}$/.test(this.value.trim())?"":"Enter a valid 10-digit mobile number.");});
    document.getElementById("addshop-form").addEventListener("submit", async function(e) {
        e.preventDefault();
        const user=AFP.getUser(),name=document.getElementById("as-name").value.trim(),mobile=document.getElementById("as-mobile").value.trim(),addr=document.getElementById("as-addr").value.trim();
        let valid=true;
        if(!name){_fErr("as-name","Shop name is required.");valid=false;}
        if(!addr){_fErr("as-addr","Address is required.");valid=false;}
        if(!mobile){_fErr("as-mobile","Mobile is required.");valid=false;}
        else if(!/^[6-9]\d{9}$/.test(mobile)){_fErr("as-mobile","Enter a valid 10-digit mobile number.");valid=false;}
        if(!valid)return;
        const btn=document.getElementById("addshop-btn"); btn.classList.add("loading");
        try{
            await AFP.POST("/api/shops",{name,ownerName:document.getElementById("as-owner").value,address:addr,mobile,timings:document.getElementById("as-timings").value,speciality:document.getElementById("as-spec").value,wardId:user.ward_id,nigamId:user.nigam_id,cityId:user.city_id});
            AFP.tst("Shop added successfully!"); adminSetTab("overview");
        }catch(ex){document.getElementById("addshop-err").innerHTML=alertBoxHTML("err",ex.message);}
        finally{btn.classList.remove("loading");}
    });
}


// ?? Admin Feedback / Ratings ??????????????????????????????????????????????
// Browse ALL citizen ratings & comments for doctors and shops. Filter by
// type (doctor/shop), star count, or free-text (reviewer name / comment
// body / target name). Available to ward_admin and above.
const AdminFeedbackState = { type: "", stars: "", q: "", rows: [], summary: null };

async function renderAdminFeedback(body) {
    renderLoading(body);
    try {
        await _loadAdminFeedback();
        body.innerHTML = `
            <div style="font-size:17px;font-weight:700;margin-bottom:4px">&#x2B50; Feedback &amp; Ratings</div>
            <div style="font-size:12px;color:var(--tx2);margin-bottom:13px">
                All citizen ratings for vets &amp; pet-shops. Only the latest rating per (owner, target) is kept.
            </div>
            <div id="admin-feedback-summary"></div>
            <div class="card" style="margin-bottom:12px">
                <div class="d-row" style="flex-wrap:wrap;gap:8px">
                    <div class="field" style="margin-bottom:0;flex:1;min-width:120px">
                        <label class="field-label">Type</label>
                        <select id="fb-type" class="field-input" onchange="adminFeedbackApply()">
                            <option value="">All</option>
                            <option value="doctor">&#x1FA7A; Doctors</option>
                            <option value="shop">&#x1F6D2; Shops</option>
                        </select>
                    </div>
                    <div class="field" style="margin-bottom:0;flex:1;min-width:120px">
                        <label class="field-label">Stars</label>
                        <select id="fb-stars" class="field-input" onchange="adminFeedbackApply()">
                            <option value="">Any</option>
                            <option value="5">5 &#x2B50;</option>
                            <option value="4">4 &#x2B50;</option>
                            <option value="3">3 &#x2B50;</option>
                            <option value="2">2 &#x2B50;</option>
                            <option value="1">1 &#x2B50;</option>
                        </select>
                    </div>
                    <div class="field" style="margin-bottom:0;flex:2;min-width:160px">
                        <label class="field-label">Search</label>
                        <input id="fb-q" class="field-input" placeholder="Reviewer, target or comment&hellip;"
                            oninput="adminFeedbackDebouncedApply()" />
                    </div>
                </div>
            </div>
            <div id="admin-feedback-list"></div>`;
        _renderAdminFeedbackSummary();
        _renderAdminFeedbackList();
    } catch (ex) {
        body.innerHTML = alertBoxHTML("err", "Failed to load feedback: " + ex.message);
    }
}

async function _loadAdminFeedback() {
    const p = new URLSearchParams();
    if (AdminFeedbackState.type)  p.set("type",  AdminFeedbackState.type);
    if (AdminFeedbackState.stars) p.set("stars", AdminFeedbackState.stars);
    if (AdminFeedbackState.q)     p.set("q",     AdminFeedbackState.q);
    const data = await AFP.GET(`/api/ratings/admin?${p}`);
    AdminFeedbackState.rows    = data.rows    || [];
    AdminFeedbackState.summary = data.summary || null;
}

function _renderAdminFeedbackSummary() {
    const el = document.getElementById("admin-feedback-summary");
    if (!el) return;
    const s = AdminFeedbackState.summary || { total: 0, avg_stars: 0, doctor_count: 0, shop_count: 0 };
    el.innerHTML = `
        <div style="display:flex;gap:9px;margin-bottom:14px;flex-wrap:wrap">
            <div class="scard" style="flex:1;min-width:100px">
                <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Total</div>
                <div style="font-size:22px;font-weight:700">${s.total || 0}</div>
            </div>
            <div class="scard" style="flex:1;min-width:100px">
                <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Avg</div>
                <div style="font-size:22px;font-weight:700;color:var(--or)">&#x2B50; ${Number(s.avg_stars || 0).toFixed(1)}</div>
            </div>
            <div class="scard" style="flex:1;min-width:100px">
                <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Doctors</div>
                <div style="font-size:22px;font-weight:700">${s.doctor_count || 0}</div>
            </div>
            <div class="scard" style="flex:1;min-width:100px">
                <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">Shops</div>
                <div style="font-size:22px;font-weight:700">${s.shop_count || 0}</div>
            </div>
        </div>`;
}

function _renderAdminFeedbackList() {
    const listEl = document.getElementById("admin-feedback-list");
    if (!listEl) return;
    const rows = AdminFeedbackState.rows || [];
    if (rows.length === 0) {
        renderEmpty(listEl, "&#x2B50;", "No feedback matches these filters.");
        return;
    }
    listEl.innerHTML = rows.map(r => {
        const stars = "\u2605".repeat(r.stars) + "\u2606".repeat(5 - r.stars);
        const icon  = r.target_type === "doctor" ? "\u{1FA7A}" : "\u{1F6D2}";
        return `
        <div class="card" style="margin-bottom:11px">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:6px">
                <div style="min-width:0;flex:1">
                    <div style="font-weight:600;font-size:14px">
                        ${icon} ${escHtml(r.target_name || "\u2014")}
                        <span style="font-size:11px;color:var(--tx3);font-weight:400">
                            &middot; ${escHtml(r.target_mobile || "")}
                        </span>
                    </div>
                    <div style="font-size:11px;color:var(--tx3);margin-top:2px">
                        by ${escHtml(r.reviewer_name || "\u2014")} &middot; ${escHtml(r.reviewer_mobile || "")}
                        &middot; ${AFP.fmt(r.updated_at || r.created_at)}
                    </div>
                </div>
                <div style="color:#F5B301;font-size:15px;letter-spacing:1px;flex-shrink:0" title="${r.stars} of 5">
                    ${stars}
                </div>
            </div>
            ${r.comment ? `
            <div style="background:var(--sf2);border-radius:8px;padding:9px 11px;
                        font-size:13px;color:var(--tx);white-space:pre-wrap;line-height:1.5">
                ${escHtml(r.comment)}
            </div>` : `
            <div style="font-size:11px;color:var(--tx3);font-style:italic">No comment.</div>`}
        </div>`;
    }).join("");
}

let _adminFeedbackTimer = null;
function adminFeedbackDebouncedApply() {
    clearTimeout(_adminFeedbackTimer);
    _adminFeedbackTimer = setTimeout(adminFeedbackApply, 300);
}
async function adminFeedbackApply() {
    AdminFeedbackState.type  = document.getElementById("fb-type")?.value  || "";
    AdminFeedbackState.stars = document.getElementById("fb-stars")?.value || "";
    AdminFeedbackState.q     = document.getElementById("fb-q")?.value.trim() || "";
    const listEl = document.getElementById("admin-feedback-list");
    if (listEl) renderLoading(listEl);
    try {
        await _loadAdminFeedback();
        _renderAdminFeedbackSummary();
        _renderAdminFeedbackList();
    } catch (ex) {
        if (listEl) listEl.innerHTML = alertBoxHTML("err", "Failed: " + ex.message);
    }
}

// ?? Insights (pet-registration breakdowns for Nigam/Ward admins) ??????????
// A lightweight, dependency-free view over /api/admin/insights. Shows KPIs +
// horizontal CSS bar charts for species, top breeds, gender, age groups and
// licence status — all scoped to the caller's ward/zone/nigam/city. Each bar
// is clickable and drills down into the actual pet list via
// /api/admin/insights/pets.

// Date-range filter state — shared between the summary view and every
// drill-down. Empty strings = "no bound" (i.e. "all time" on that side).
const InsightsDate = { from: "", to: "" };

// Encode { from, to } to a query-string fragment (may be empty).
function _insightsDateQs() {
    const p = new URLSearchParams();
    if (InsightsDate.from) p.set("from", InsightsDate.from);
    if (InsightsDate.to)   p.set("to",   InsightsDate.to);
    return p.toString();
}

// Quick-range chip handler. Reads a preset key and rewrites From/To.
function insightsSetRange(preset) {
    const today = new Date();
    const iso   = (d) => d.toISOString().slice(0, 10);
    let from = "", to = iso(today);
    if (preset === "7d")       from = iso(new Date(today.getTime() - 7  * 864e5));
    else if (preset === "30d") from = iso(new Date(today.getTime() - 30 * 864e5));
    else if (preset === "90d") from = iso(new Date(today.getTime() - 90 * 864e5));
    else if (preset === "ytd") from = iso(new Date(today.getFullYear(), 0, 1));
    else if (preset === "all") { from = ""; to = ""; }
    InsightsDate.from = from;
    InsightsDate.to   = to;
    renderAdminInsights(document.getElementById("admin-body"));
}

function insightsApplyCustomRange() {
    const f = document.getElementById("insights-from")?.value || "";
    const t = document.getElementById("insights-to")?.value   || "";
    if (f && t && f > t) { AFP.tst("From date must be on or before To date."); return; }
    InsightsDate.from = f;
    InsightsDate.to   = t;
    renderAdminInsights(document.getElementById("admin-body"));
}

async function renderAdminInsights(body) {
    renderLoading(body);
    const user = AFP.getUser();
    try {
        const qs   = _insightsDateQs();
        const data = await AFP.GET(`/api/admin/insights${qs ? "?" + qs : ""}`);
        const t    = data.totals || {};
        const scopeLabel = user?.role === "super_admin" ? "System-wide"
            : user?.role === "city_admin"  ? `${escHtml(user?.city_name || "")} — City`
            : user?.role === "nigam_admin" ? `${escHtml(user?.nigam_name || "")} — Nigam`
            : user?.role === "zone_admin"  ? `${escHtml(user?.zone_name || "")} — Zone`
            :                                `${escHtml(user?.ward_number || "")} — Ward`;

        // Emoji lookups
        const spIco = { dog: "\ud83d\udc36", cat: "\ud83d\udc31", other: "\ud83d\udc3e", unknown: "\u2753" };
        const gnIco = { male: "\u2642", female: "\u2640", unknown: "\u2753" };

        // Horizontal bar helper — bar payload is stashed in InsightsFilters[]
        // and referenced by index so onclick= stays valid HTML without any
        // nested-JSON escaping headaches.
        window._insightsFilters = [];
        const bar = (label, count, max, color, filterObj, drillLabel) => {
            const pct = max > 0 ? Math.max(2, Math.round((count / max) * 100)) : 0;
            const clickable = filterObj && count > 0;
            let onclickAttr = "";
            if (clickable) {
                const idx = window._insightsFilters.length;
                window._insightsFilters.push({ filter: filterObj, label: drillLabel || label });
                onclickAttr = `onclick="insightsDrillDown(${idx})"`;
            }
            return `
            <div style="margin-bottom:8px;${clickable ? "cursor:pointer" : ""}" ${onclickAttr}>
                <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px">
                    <span style="color:var(--tx)">${label}</span>
                    <span style="color:var(--tx2);font-weight:600">${count}${clickable ? ' <span style="color:var(--or);font-size:10px">›</span>' : ""}</span>
                </div>
                <div style="background:var(--sf2);border-radius:5px;height:8px;overflow:hidden">
                    <div style="width:${pct}%;height:100%;background:${color};border-radius:5px"></div>
                </div>
            </div>`;
        };

        const kpi = (label, value, color, filterObj, drillLabel) => {
            let onclickAttr = "", cursor = "";
            if (filterObj && Number(value) > 0) {
                const idx = window._insightsFilters.length;
                window._insightsFilters.push({ filter: filterObj, label: drillLabel || label });
                onclickAttr = `onclick="insightsDrillDown(${idx})"`;
                cursor = "cursor:pointer;";
            }
            return `
            <div class="scard" style="flex:1;min-width:110px;${cursor}" ${onclickAttr}>
                <div style="font-size:10px;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px">${label}</div>
                <div style="font-size:22px;font-weight:700;${color ? `color:${color}` : ""}">${value}</div>
            </div>`;
        };

        // Species bars
        const spMax = Math.max(1, ...(data.bySpecies || []).map(s => s.count));
        const spBars = (data.bySpecies || []).map(s =>
            bar(`${spIco[s.species] || "\u{1F43E}"} ${escHtml(s.species)}`, s.count, spMax, "#E8670A",
                { species: s.species }, `Species: ${s.species}`)
        ).join("") || `<div style="font-size:12px;color:var(--tx3)">No pets yet.</div>`;

        // Top breeds bars
        const brMax = Math.max(1, ...(data.byBreed || []).map(b => b.count));
        const brBars = (data.byBreed || []).map(b =>
            bar(`${spIco[b.species] || "\u{1F43E}"} ${escHtml(b.breed)}`, b.count, brMax, "#1E6FD9",
                { breed: b.breed, species: b.species }, `Breed: ${b.breed}`)
        ).join("") || `<div style="font-size:12px;color:var(--tx3)">No breed data recorded.</div>`;

        // Gender bars
        const gnMax = Math.max(1, ...(data.byGender || []).map(g => g.count));
        const gnBars = (data.byGender || []).map(g =>
            bar(`${gnIco[g.gender] || "\u2753"} ${escHtml(g.gender)}`, g.count, gnMax, "#9333EA",
                { gender: g.gender }, `Gender: ${g.gender}`)
        ).join("") || `<div style="font-size:12px;color:var(--tx3)">No data.</div>`;

        // Age group bars — bucket string "puppy (<1 yr)" -> ageGroup key
        const ageKey = (b) => b.startsWith("puppy") ? "puppy"
            : b.startsWith("young")  ? "young"
            : b.startsWith("adult")  ? "adult"
            : b.startsWith("senior") ? "senior" : "unknown";
        const agMax = Math.max(1, ...(data.byAgeGroup || []).map(a => a.count));
        const agBars = (data.byAgeGroup || []).map(a =>
            bar(escHtml(a.bucket), a.count, agMax, "#16A34A",
                { ageGroup: ageKey(a.bucket) }, `Age: ${a.bucket}`)
        ).join("") || `<div style="font-size:12px;color:var(--tx3)">No data.</div>`;

        // Licence status bars
        const lsFilter = { "active":"active", "expiring in 30d":"expiring", "expired":"expired", "no expiry set":"none" };
        const lsColor  = { "active":"#16A34A", "expiring in 30d":"#D97706", "expired":"#DC2626", "no expiry set":"#5A564F" };
        const lsMax = Math.max(1, ...(data.byLicenceStatus || []).map(l => l.count));
        const lsBars = (data.byLicenceStatus || []).map(l =>
            bar(escHtml(l.status), l.count, lsMax, lsColor[l.status] || "#5A564F",
                { licenceStatus: lsFilter[l.status] || "" }, `Licence: ${l.status}`)
        ).join("") || `<div style="font-size:12px;color:var(--tx3)">No licences yet.</div>`;

        body.innerHTML = `
            <div style="margin-bottom:14px">
                <div style="font-size:17px;font-weight:700">\ud83d\udcca Pet Registration Insights</div>
                <div style="font-size:12px;color:var(--tx2);margin-top:2px">Scope: ${scopeLabel}</div>
            </div>
            <div class="card" style="margin-bottom:14px">
                <div style="font-size:11px;font-weight:700;color:var(--tx2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">
                    &#x1F4C5; Registered between
                    ${(InsightsDate.from || InsightsDate.to)
                        ? `<span style="color:var(--or);font-weight:600;text-transform:none;letter-spacing:0">
                             · ${escHtml(InsightsDate.from || "beginning")} → ${escHtml(InsightsDate.to || "today")}</span>`
                        : `<span style="color:var(--tx3);font-weight:400;text-transform:none;letter-spacing:0"> · all time</span>`}
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
                    <button class="chip" onclick="insightsSetRange('7d')">Last 7d</button>
                    <button class="chip" onclick="insightsSetRange('30d')">Last 30d</button>
                    <button class="chip" onclick="insightsSetRange('90d')">Last 90d</button>
                    <button class="chip" onclick="insightsSetRange('ytd')">Year to date</button>
                    <button class="chip${(!InsightsDate.from && !InsightsDate.to) ? " active" : ""}" onclick="insightsSetRange('all')">All time</button>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
                    <div class="field" style="margin:0;flex:1;min-width:130px">
                        <label class="field-label">From</label>
                        <input id="insights-from" type="date" class="field-input" value="${escHtml(InsightsDate.from || "")}">
                    </div>
                    <div class="field" style="margin:0;flex:1;min-width:130px">
                        <label class="field-label">To</label>
                        <input id="insights-to" type="date" class="field-input" value="${escHtml(InsightsDate.to || "")}">
                    </div>
                    <button class="btn btn-primary btn-small btn-w-auto" style="padding:9px 16px"
                        onclick="insightsApplyCustomRange()">&#x1F50D; Apply</button>
                </div>
            </div>
            <div style="display:flex;gap:9px;margin-bottom:14px;flex-wrap:wrap">
                ${kpi("Total",       t.total || 0, "", {}, "All pets")}
                ${kpi("Approved",    t.approved || 0, "var(--ok)", { status: "approved" }, "Approved pets")}
                ${kpi("Pending",     t.pending || 0, "var(--wn)", { status: "pending" },  "Pending pets")}
                ${kpi("Rejected",    t.rejected || 0, "var(--er)", { status: "rejected" }, "Rejected pets")}
            </div>
            <div style="display:flex;gap:9px;margin-bottom:18px;flex-wrap:wrap">
                ${kpi("Active licence", t.active || 0,       "var(--ok)", { licenceStatus: "active" },   "Active licences")}
                ${kpi("Expiring 30d",   t.expiring_30d || 0,  "var(--wn)", { licenceStatus: "expiring" }, "Expiring in 30 days")}
                ${kpi("Expired",        t.expired || 0,       "var(--er)", { licenceStatus: "expired" },  "Expired licences")}
                ${kpi("Breeding opt-in",t.breeding_opt_in || 0, "",        { breedingOptIn: "yes" },      "Breeding opt-in")}
            </div>

            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px">
                <div class="card">
                    <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:10px">By Species</div>
                    ${spBars}
                </div>
                <div class="card">
                    <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:10px">By Gender</div>
                    ${gnBars}
                </div>
                <div class="card">
                    <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:10px">Age Groups</div>
                    ${agBars}
                </div>
                <div class="card">
                    <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:10px">Licence Status (approved)</div>
                    ${lsBars}
                </div>
                <div class="card" style="grid-column:1 / -1">
                    <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:10px">Top Breeds</div>
                    ${brBars}
                </div>
            </div>`;
    } catch (ex) {
        body.innerHTML = alertBoxHTML("err", "Failed to load insights: " + ex.message);
    }
}

// Drill down from an insights bar/KPI into the actual pet list. Fetches from
// /api/admin/insights/pets with the filter attached and renders a table with
// a "Back" button that re-renders the summary view.
async function insightsDrillDown(idx) {
    const entry = (window._insightsFilters || [])[idx];
    if (!entry) return;
    const body = document.getElementById("admin-body");
    if (!body) return;
    renderLoading(body);
    try {
        const p = new URLSearchParams();
        Object.entries(entry.filter || {}).forEach(([k, v]) => { if (v != null && v !== "") p.set(k, v); });
        if (InsightsDate.from) p.set("from", InsightsDate.from);
        if (InsightsDate.to)   p.set("to",   InsightsDate.to);
        const rows = await AFP.GET(`/api/admin/insights/pets?${p}`);
        const statusBadge = (s) => s === "approved" ? badgeHTML("Approved", "ok")
            : s === "pending"  ? badgeHTML("Pending", "pn")
            : s === "rejected" ? badgeHTML("Rejected", "rj")
            : badgeHTML(s || "", "in");
        const vaxLbl = (p) => {
            if (!p.vaccine_next_due) return `<span style="color:var(--tx3)">\u2014</span>`;
            const d = AFP.daysTo(p.vaccine_next_due);
            if (d < 0)      return `<span style="color:var(--er)">Overdue ${Math.abs(d)}d</span>`;
            if (d <= 30)    return `<span style="color:var(--wn)">Due ${d}d</span>`;
            return `<span style="color:var(--ok)">OK</span>`;
        };
        const licLbl = (p) => {
            if (!p.licence_expiry_date) return `<span style="color:var(--tx3)">\u2014</span>`;
            const d = AFP.daysTo(p.licence_expiry_date);
            if (d < 0)   return `<span style="color:var(--er)">Expired</span>`;
            if (d <= 30) return `<span style="color:var(--wn)">${d}d</span>`;
            return AFP.fmt(p.licence_expiry_date);
        };

        body.innerHTML = `
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap">
                <button class="btn btn-ghost btn-small btn-w-auto" style="padding:8px 14px"
                    onclick="renderAdminTab('insights')">&#8592; Back to Insights</button>
                <div style="flex:1;min-width:160px">
                    <div style="font-size:16px;font-weight:700">\ud83d\udd0d ${escHtml(entry.label)}</div>
                    <div style="font-size:11px;color:var(--tx2)">${rows.length} pet${rows.length === 1 ? "" : "s"} · showing up to 500${
                        (InsightsDate.from || InsightsDate.to)
                            ? ` · <span style="color:var(--or)">${escHtml(InsightsDate.from || "beginning")} \u2192 ${escHtml(InsightsDate.to || "today")}</span>`
                            : ""}</div>
                </div>
                <button class="btn btn-outline btn-small btn-w-auto" style="padding:8px 14px"
                    onclick="insightsExportCsv(${idx})">&#x1F4C4; CSV</button>
            </div>
            ${rows.length === 0 ? alertBoxHTML("info", "No pets match this filter.") : `
            <div style="overflow-x:auto;border:1px solid var(--bd);border-radius:10px">
                <table style="width:100%;border-collapse:collapse;font-size:12px;min-width:800px">
                    <thead><tr style="background:var(--sf2)">
                        ${["Pet","Species","Breed","Gender","Age","Owner","Mobile","Ward","Nigam","Status","Vaccine","Licence"]
                          .map(h => `<th style="text-align:left;padding:8px 9px;font-size:10px;text-transform:uppercase;letter-spacing:.5px;color:var(--tx2);white-space:nowrap">${h}</th>`).join("")}
                    </tr></thead>
                    <tbody>
                        ${rows.map(p => `
                        <tr style="border-top:1px solid var(--bd);cursor:pointer" onclick="openPet(${p.id})">
                            <td style="padding:8px 9px">
                                <div style="font-weight:600">${escHtml(p.name || "")}</div>
                                <div style="font-size:10px;color:var(--tx3);font-family:monospace">${escHtml(p.pet_id || "")}</div>
                            </td>
                            <td style="padding:8px 9px">${escHtml(p.species || "\u2014")}</td>
                            <td style="padding:8px 9px">${escHtml(p.breed || "\u2014")}</td>
                            <td style="padding:8px 9px">${escHtml(p.gender || "\u2014")}</td>
                            <td style="padding:8px 9px">${p.age_years != null ? p.age_years + "y" : "\u2014"}</td>
                            <td style="padding:8px 9px">${escHtml(p.owner_name || "\u2014")}</td>
                            <td style="padding:8px 9px;white-space:nowrap">${escHtml(p.owner_mobile || "\u2014")}</td>
                            <td style="padding:8px 9px">${escHtml(p.ward_number || "\u2014")}</td>
                            <td style="padding:8px 9px;color:var(--tx2)">${escHtml(p.nigam_name || "\u2014")}</td>
                            <td style="padding:8px 9px">${statusBadge(p.registration_status)}</td>
                            <td style="padding:8px 9px">${vaxLbl(p)}</td>
                            <td style="padding:8px 9px">${licLbl(p)}</td>
                        </tr>`).join("")}
                    </tbody>
                </table>
            </div>`}
            `;
        body._drillRows = rows;
    } catch (ex) {
        body.innerHTML = alertBoxHTML("err", "Failed to load drill-down: " + ex.message);
    }
}

// Export the current drill-down table as CSV (Excel-friendly, BOM prefix).
function insightsExportCsv(idx) {
    const body = document.getElementById("admin-body");
    const rows = body?._drillRows || [];
    const entry = (window._insightsFilters || [])[idx] || { label: "pets" };
    if (!rows.length) { AFP.tst("Nothing to export."); return; }
    const q = (v) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const cols = ["pet_id","name","species","breed","gender","age_years","owner_name","owner_mobile",
                  "ward_number","nigam_name","city_name","registration_status",
                  "vaccine_next_due","licence_expiry_date","breeding_opt_in","created_at"];
    const lines = [cols.join(",")];
    rows.forEach(r => lines.push(cols.map(c => q(r[c])).join(",")));
    const csv = "\uFEFF" + lines.join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `insights-${entry.label.replace(/[^A-Za-z0-9]+/g, "_").toLowerCase()}.csv`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    AFP.tst("CSV exported.");
}

// ?? Analytics dashboard (Overview tab) ?????????????????????????????????????
// Uses Chart.js loaded on-demand from a CDN. Draws a YoY revenue line chart
// and a city-trend stacked bar chart into the #admin-analytics container.
let _chartJsLoading = null;
function _loadChartJs() {
    if (window.Chart) return Promise.resolve();
    if (_chartJsLoading) return _chartJsLoading;
    _chartJsLoading = new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src   = "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js";
        s.onload  = () => resolve();
        s.onerror = () => reject(new Error("Failed to load Chart.js"));
        document.head.appendChild(s);
    });
    return _chartJsLoading;
}

async function renderAnalyticsDashboard(container) {
const el = container || document.getElementById("admin-analytics");
if (!el) return;
    el.innerHTML = `
        <div style="font-size:15px;font-weight:700;margin:14px 0 8px">&#x1F4CA; Analytics</div>
        <div class="card"><div style="text-align:center;color:var(--tx2);font-size:12px;padding:16px">Loading analytics…</div></div>`;
    try {
        const [data] = await Promise.all([AFP.GET("/api/admin/analytics"), _loadChartJs()]);
        el.innerHTML = `
            <div style="font-size:15px;font-weight:700;margin:14px 0 8px">&#x1F4CA; Analytics</div>
            <div class="card">
                <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:8px">
                    Year-over-Year Revenue (\u20B9${data.licenceFee}/licence)
                </div>
                <div style="position:relative;height:220px"><canvas id="chart-yoy"></canvas></div>
            </div>
            <div class="card">
                <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:8px">
                    City-wise Registrations (last 12 months)
                </div>
                <div style="position:relative;height:240px"><canvas id="chart-city"></canvas></div>
            </div>
            <div class="card">
                <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:8px">
                    Species Mix (approved)
                </div>
                <div style="position:relative;height:240px"><canvas id="chart-species"></canvas></div>
            </div>
            ${data.pendingByWard && data.pendingByWard.length ? `
            <div class="card">
                <div style="font-size:12px;font-weight:700;color:var(--tx2);text-transform:uppercase;margin-bottom:8px">
                    Pending by Ward (top 10)
                </div>
                <div style="display:flex;flex-direction:column;gap:6px;font-size:13px">
                    ${data.pendingByWard.map(r => `
                        <div style="display:flex;justify-content:space-between">
                            <span>${escHtml(r.ward || "—")} · <span style="color:var(--tx3);font-size:11px">${escHtml(r.city || "")}</span></span>
                            <span style="font-weight:700">${r.pending}</span>
                        </div>`).join("")}
                </div>
            </div>` : ""}`;

        // YoY revenue: two datasets (this year vs previous year)
        const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
        const thisYear = new Date().getFullYear();
        const prevYear = thisYear - 1;
        const seed = (yr) => Array(12).fill(0).map((_, i) => {
            const row = (data.yoyRevenue || []).find(r => r.year === yr && r.month === i + 1);
            return row ? +row.revenue : 0;
        });
        new Chart(document.getElementById("chart-yoy"), {
            type: "line",
            data: {
                labels: months,
                datasets: [
                    { label: `${thisYear}`, data: seed(thisYear), borderColor: "#E8670A", backgroundColor: "rgba(232,103,10,.2)", tension: 0.3, fill: true },
                    { label: `${prevYear}`, data: seed(prevYear), borderColor: "#5A564F", backgroundColor: "rgba(90,86,79,.1)",  tension: 0.3, fill: false, borderDash: [4, 4] },
                ],
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { position: "bottom", labels: { font: { size: 11 } } } },
                scales:  { y: { beginAtZero: true, ticks: { callback: v => "\u20B9" + v } } },
            },
        });

        // City trend: group by city; stack months
        const cityMap = {};
        (data.cityTrends || []).forEach(r => {
            cityMap[r.city || "—"] = cityMap[r.city || "—"] || {};
            cityMap[r.city || "—"][r.month] = r.count;
        });
        const monthLabels = [...new Set((data.cityTrends || []).map(r => r.month))].sort();
        const palette = ["#E8670A", "#1E6FD9", "#16A34A", "#D97706", "#9333EA", "#DC2626"];
        const cityDatasets = Object.keys(cityMap).map((city, i) => ({
            label: city,
            data:  monthLabels.map(m => cityMap[city][m] || 0),
            backgroundColor: palette[i % palette.length],
        }));
        new Chart(document.getElementById("chart-city"), {
            type: "bar",
            data: { labels: monthLabels, datasets: cityDatasets },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { position: "bottom", labels: { font: { size: 11 } } } },
                scales:  { x: { stacked: true }, y: { stacked: true, beginAtZero: true } },
            },
        });

        // Species mix
        const sp = data.speciesMix || { dog: 0, cat: 0, other: 0 };
        new Chart(document.getElementById("chart-species"), {
            type: "doughnut",
            data: {
                labels: ["\uD83D\uDC36 Dogs", "\uD83D\uDC31 Cats", "\uD83D\uDC3E Others"],
                datasets: [{
                    data: [sp.dog || 0, sp.cat || 0, sp.other || 0],
                    backgroundColor: ["#E8670A", "#1E6FD9", "#16A34A"],
                }],
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { position: "bottom", labels: { font: { size: 11 } } } },
            },
        });
    } catch (ex) {
        el.innerHTML = `<div style="font-size:15px;font-weight:700;margin:14px 0 8px">&#x1F4CA; Analytics</div>` +
                       alertBoxHTML("err", "Failed to load analytics: " + (ex.message || ex));
    }
}
