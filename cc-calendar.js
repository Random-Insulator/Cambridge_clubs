const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];
const SHORT_MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toIso(year, monthIdx, day) {
  return `${year}-${pad2(monthIdx + 1)}-${pad2(day)}`;
}

export function todayIso() {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseIso(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || "").trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return { year: y, month: mo, day: d, date: dt };
}

export function formatDisplayDate(iso) {
  const parsed = parseIso(iso);
  if (!parsed) return "Select date...";
  const wd = WEEKDAYS[parsed.date.getDay()];
  return `${wd}, ${parsed.day} ${MONTHS[parsed.month].slice(0, 3)} ${parsed.year}`;
}

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ─── Shared Modal Date Picker (replaces every <input type="date">) ────────────
let _activePicker = null;
let _modalYear = new Date().getFullYear();
let _modalMonth = new Date().getMonth();
let _modalSelectedIso = todayIso();

function ensureModalDom() {
  let backdrop = document.getElementById("ccDateModalBackdrop");
  if (backdrop) return backdrop;

  backdrop = document.createElement("div");
  backdrop.id = "ccDateModalBackdrop";
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.innerHTML = `
    <div class="cc-cal-card" onclick="event.stopPropagation()">
      <div class="cc-cal-top">
        <div class="cc-cal-top-left">
          <div class="cc-cal-badge">
            <span class="cc-cal-badge-mon" id="ccPickerBadgeMon">NOV</span>
            <span class="cc-cal-badge-num" id="ccPickerBadgeNum">30</span>
          </div>
          <div>
            <h3 class="cc-cal-title" id="ccPickerHeading">Select Date</h3>
            <p class="cc-cal-sub" id="ccPickerSub">Cambridge Club Schedule</p>
          </div>
        </div>
        <button type="button" class="cc-cal-nav" id="ccPickerCloseTop" aria-label="Close calendar" style="background:rgba(255,255,255,0.16);border-color:rgba(255,255,255,0.28);color:#fff;">&times;</button>
      </div>
      <div class="cc-cal-month-row">
        <span class="cc-cal-month-label" id="ccPickerMonthLabel">Month Year</span>
        <div class="cc-cal-nav-group">
          <button type="button" class="cc-cal-nav" id="ccPickerPrevBtn" aria-label="Previous month">&lsaquo;</button>
          <button type="button" class="cc-cal-nav" id="ccPickerNextBtn" aria-label="Next month">&rsaquo;</button>
        </div>
      </div>
      <div class="cc-cal-weekdays">
        <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
      </div>
      <div class="cc-cal-days" id="ccPickerDaysGrid"></div>
      <div class="cc-cal-foot">
        <button type="button" class="cc-cal-foot-btn" id="ccPickerClearBtn">Clear</button>
        <div style="display:flex;gap:8px;">
          <button type="button" class="cc-cal-foot-btn" id="ccPickerTodayBtn">Today</button>
          <button type="button" class="cc-cal-foot-btn cc-cal-foot-btn--primary" id="ccPickerDoneBtn">Done</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  backdrop.addEventListener("click", () => closeDatePicker());
  backdrop.querySelector("#ccPickerCloseTop").addEventListener("click", () => closeDatePicker());
  backdrop.querySelector("#ccPickerDoneBtn").addEventListener("click", () => closeDatePicker());
  backdrop.querySelector("#ccPickerPrevBtn").addEventListener("click", () => {
    _modalMonth -= 1;
    if (_modalMonth < 0) { _modalMonth = 11; _modalYear -= 1; }
    renderModalGrid();
  });
  backdrop.querySelector("#ccPickerNextBtn").addEventListener("click", () => {
    _modalMonth += 1;
    if (_modalMonth > 11) { _modalMonth = 0; _modalYear += 1; }
    renderModalGrid();
  });
  backdrop.querySelector("#ccPickerTodayBtn").addEventListener("click", () => {
    applyPickedIso(todayIso());
    closeDatePicker();
  });
  backdrop.querySelector("#ccPickerClearBtn").addEventListener("click", () => {
    applyPickedIso("");
    closeDatePicker();
  });

  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && backdrop.classList.contains("is-open")) {
      closeDatePicker();
    }
  });

  return backdrop;
}

function applyPickedIso(iso) {
  if (!_activePicker) return;
  _modalSelectedIso = iso;
  if (_activePicker.inputEl) _activePicker.inputEl.value = iso;
  if (_activePicker.displayEl) {
    _activePicker.displayEl.textContent = iso ? formatDisplayDate(iso) : (_activePicker.placeholder || "Select date...");
  }
  if (typeof _activePicker.onChange === "function") {
    _activePicker.onChange(iso);
  }
}

export function closeDatePicker() {
  const backdrop = document.getElementById("ccDateModalBackdrop");
  if (backdrop) backdrop.classList.remove("is-open");
  if (_activePicker && _activePicker.triggerEl) {
    _activePicker.triggerEl.classList.remove("is-open");
  }
  _activePicker = null;
}

function renderModalGrid() {
  const backdrop = ensureModalDom();
  const labelEl = backdrop.querySelector("#ccPickerMonthLabel");
  const gridEl = backdrop.querySelector("#ccPickerDaysGrid");
  const badgeMon = backdrop.querySelector("#ccPickerBadgeMon");
  const badgeNum = backdrop.querySelector("#ccPickerBadgeNum");

  labelEl.textContent = `${MONTHS[_modalMonth]} ${_modalYear}`;
  const ref = parseIso(_modalSelectedIso) || parseIso(todayIso());
  badgeMon.textContent = SHORT_MONTHS[ref.month];
  badgeNum.textContent = String(ref.day);

  const firstDay = new Date(_modalYear, _modalMonth, 1).getDay();
  const daysInMonth = new Date(_modalYear, _modalMonth + 1, 0).getDate();
  const today = todayIso();

  let html = "";
  for (let i = 0; i < firstDay; i++) {
    html += `<button type="button" class="cc-cal-day is-outside" disabled aria-hidden="true"></button>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toIso(_modalYear, _modalMonth, d);
    const col = (firstDay + d - 1) % 7;
    const classes = ["cc-cal-day"];
    if (col === 0) classes.push("is-sunday");
    if (iso === today) classes.push("is-today");
    if (iso === _modalSelectedIso) classes.push("is-selected");
    html += `<button type="button" class="${classes.join(" ")}" data-iso="${iso}">${d}</button>`;
  }
  gridEl.innerHTML = html;

  gridEl.querySelectorAll("button[data-iso]").forEach(btn => {
    btn.addEventListener("click", () => {
      applyPickedIso(btn.getAttribute("data-iso"));
      closeDatePicker();
    });
  });
}

export function openDatePicker(config) {
  const backdrop = ensureModalDom();
  if (_activePicker && _activePicker.triggerEl) {
    _activePicker.triggerEl.classList.remove("is-open");
  }
  _activePicker = config;
  if (config.triggerEl) config.triggerEl.classList.add("is-open");

  backdrop.querySelector("#ccPickerHeading").textContent = config.title || "Select Date";
  backdrop.querySelector("#ccPickerSub").textContent = config.subtitle || "Cambridge Club Schedule";
  const clearBtn = backdrop.querySelector("#ccPickerClearBtn");
  clearBtn.style.visibility = config.allowClear ? "visible" : "hidden";

  const currentIso = config.inputEl && config.inputEl.value ? config.inputEl.value : "";
  const parsed = parseIso(currentIso) || parseIso(todayIso());
  _modalYear = parsed.year;
  _modalMonth = parsed.month;
  _modalSelectedIso = currentIso || "";

  renderModalGrid();
  backdrop.classList.add("is-open");
}

export function bindDatePicker(config) {
  if (!config || !config.triggerEl || !config.inputEl) return;
  if (config.displayEl) {
    config.displayEl.textContent = config.inputEl.value
      ? formatDisplayDate(config.inputEl.value)
      : (config.placeholder || "Select date...");
  }
  if (config.triggerEl.dataset.ccPickerBound === "1") return;
  config.triggerEl.dataset.ccPickerBound = "1";
  config.triggerEl.addEventListener("click", () => openDatePicker(config));

  return {
    setValue(iso) {
      config.inputEl.value = iso || "";
      if (config.displayEl) {
        config.displayEl.textContent = iso ? formatDisplayDate(iso) : (config.placeholder || "Select date...");
      }
    }
  };
}

// ─── Full Uniform Club Calendar Board & Agenda ───────────────────────────────
export function renderBoard(opts) {
  const container = opts && opts.containerEl;
  if (!container) return;

  const today = todayIso();
  const selectedIso = opts.selectedIso || today;
  const ref = parseIso(selectedIso) || parseIso(today);
  const viewYear = typeof opts.viewYear === "number" ? opts.viewYear : ref.year;
  const viewMonth = typeof opts.viewMonth === "number" ? opts.viewMonth : ref.month;

  const events = Array.isArray(opts.events) ? opts.events : [];
  const tasks = Array.isArray(opts.tasks) ? opts.tasks : [];
  const sessions = Array.isArray(opts.sessions) ? opts.sessions : [];
  const bookings = Array.isArray(opts.bookings) ? opts.bookings : [];
  const role = opts.role === "mentor" ? "mentor" : "student";

  const byDate = new Map();
  const ensureDay = iso => {
    if (!iso) return null;
    if (!byDate.has(iso)) byDate.set(iso, { events: [], tasks: [], sessions: [], bookings: [] });
    return byDate.get(iso);
  };
  events.forEach(ev => { const b = ensureDay(ev.eventDate); if (b) b.events.push(ev); });
  tasks.forEach(tk => { const b = ensureDay(tk.dueDate); if (b) b.tasks.push(tk); });
  sessions.forEach(ss => { const b = ensureDay(ss.sessionDate); if (b) b.sessions.push(ss); });
  bookings.forEach(bk => {
    if (bk.status === "rejected" || bk.status === "cancelled") return;
    const b = ensureDay(bk.bookingDate);
    if (b) b.bookings.push(bk);
  });

  const badgeRef = parseIso(selectedIso) || parseIso(today);
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  let dayCellsHtml = "";
  for (let i = 0; i < firstDay; i++) {
    dayCellsHtml += `<button type="button" class="cc-cal-day is-outside" disabled aria-hidden="true"></button>`;
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = toIso(viewYear, viewMonth, d);
    const col = (firstDay + d - 1) % 7;
    const items = byDate.get(iso);
    const classes = ["cc-cal-day"];
    if (col === 0) classes.push("is-sunday");
    if (iso === today) classes.push("is-today");
    if (iso === selectedIso) classes.push("is-selected");
    let dots = "";
    if (items) {
      if (items.events.length) dots += `<span class="cc-cal-dot cc-cal-dot--event" title="${items.events.length} event(s)"></span>`;
      if (items.sessions.length) dots += `<span class="cc-cal-dot cc-cal-dot--session" title="${items.sessions.length} session(s)"></span>`;
      if (items.bookings.length) dots += `<span class="cc-cal-dot cc-cal-dot--booking" title="${items.bookings.length} venue booking(s)"></span>`;
      if (items.tasks.length) dots += `<span class="cc-cal-dot cc-cal-dot--task" title="${items.tasks.length} task(s) due"></span>`;
    }
    dayCellsHtml += `
      <button type="button" class="${classes.join(" ")}" data-cal-day="${iso}">
        <span>${d}</span>
        <span class="cc-cal-dots">${dots}</span>
      </button>
    `;
  }

  const dayData = byDate.get(selectedIso) || { events: [], tasks: [], sessions: [], bookings: [] };
  const dayTotal = dayData.events.length + dayData.sessions.length + dayData.tasks.length + dayData.bookings.length;
  const visibleBookings = bookings.filter(b => b.status === "approved" || b.status === "confirmed" || b.status === "pending");
  const upcomingEvents = events.filter(ev => ev.eventDate >= today).slice(0, 4);

  let agendaHtml = "";
  const renderEventCard = ev => {
    const counts = ev.counts || { going: 0, maybe: 0, declined: 0 };
    const rsvpControls = role === "student"
      ? `
        <div class="cc-rsvp-row">
          <button type="button" class="cc-rsvp-btn ${ev.myRsvp === "going" ? "is-active" : ""}" data-rsvp="going" data-event-id="${esc(ev._id)}">Going (${counts.going})</button>
          <button type="button" class="cc-rsvp-btn ${ev.myRsvp === "maybe" ? "is-active" : ""}" data-rsvp="maybe" data-event-id="${esc(ev._id)}">Maybe (${counts.maybe})</button>
          <button type="button" class="cc-rsvp-btn ${ev.myRsvp === "declined" ? "is-active" : ""}" data-rsvp="declined" data-event-id="${esc(ev._id)}">Can't Make It (${counts.declined})</button>
        </div>
      `
      : `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap;">
          <span style="font-size:0.75rem;color:#475569;font-weight:600;">Going: <strong>${counts.going}</strong> &middot; Maybe: <strong>${counts.maybe}</strong> &middot; Declined: <strong>${counts.declined}</strong></span>
          <div style="display:flex;gap:6px;align-items:center;">
            <button type="button" class="cc-cal-foot-btn" style="padding:4px 10px;" data-edit-event-meta="${esc(ev._id)}">Tag PARAKH</button>
            <button type="button" class="cc-cal-foot-btn" style="padding:4px 10px;color:#991B1B;border-color:#FECACA;" data-del-event="${esc(ev._id)}">Delete</button>
          </div>
        </div>
      `;
    const compPills = (Array.isArray(ev.competencyTags) && ev.competencyTags.length) || Number(ev.sewaHours || 0) > 0
      ? `<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;">
          ${(ev.competencyTags || []).map(t => `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.68rem;font-weight:700;background:#EDF1F6;color:#1B2A3A;">${esc(t)}</span>`).join("")}
          ${Number(ev.sewaHours || 0) > 0 ? `<span style="display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.68rem;font-weight:800;background:#FEF3C7;color:#92400E;">${Number(ev.sewaHours)} SEWA hrs</span>` : ""}
        </div>`
      : "";
    return `
      <div class="cc-agenda-item cc-agenda-item--event">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
          <span class="cc-agenda-tag cc-agenda-tag--event">Club Event</span>
          <span style="font-size:0.74rem;color:#64748B;font-weight:600;">${esc(formatDisplayDate(ev.eventDate))}${ev.startTime ? ` &middot; ${esc(ev.startTime)}` : ""}</span>
        </div>
        <div style="font-size:0.94rem;font-weight:700;color:#0F172A;">${esc(ev.title)}</div>
        ${ev.location ? `<div style="font-size:0.78rem;color:#475569;margin-top:2px;">Location: ${esc(ev.location)}</div>` : ""}
        ${ev.description ? `<div style="font-size:0.8rem;color:#64748B;margin-top:4px;line-height:1.45;">${esc(ev.description)}</div>` : ""}
        ${compPills}
        ${rsvpControls}
      </div>
    `;
  };

  if (dayTotal > 0) {
    dayData.events.forEach(ev => { agendaHtml += renderEventCard(ev); });
    dayData.sessions.forEach(ss => {
      const presentCount = (ss.records || []).filter(r => r.status === "present").length;
      agendaHtml += `
        <div class="cc-agenda-item cc-agenda-item--session">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <span class="cc-agenda-tag cc-agenda-tag--session">Session</span>
            <span style="font-size:0.74rem;color:#64748B;font-weight:600;">${ss.startTime ? esc(ss.startTime) : "Club Session"}</span>
          </div>
          <div style="font-size:0.93rem;font-weight:700;color:#0F172A;">${esc(ss.title)}</div>
          <div style="font-size:0.78rem;color:#475569;margin-top:4px;">${presentCount} checked in${role === "mentor" && ss.checkInCode ? ` &middot; Code: <strong style="color:#8B1D2C;letter-spacing:0.1em;">${esc(ss.checkInCode)}</strong>` : ""}</div>
        </div>
      `;
    });
    dayData.tasks.forEach(tk => {
      agendaHtml += `
        <div class="cc-agenda-item cc-agenda-item--task">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <span class="cc-agenda-tag">Task Due</span>
            <span style="font-size:0.74rem;color:#64748B;font-weight:600;">${tk.status === "done" ? "Completed" : tk.priority === "high" ? "High Priority" : "Open"}</span>
          </div>
          <div style="font-size:0.92rem;font-weight:700;color:#0F172A;">${esc(tk.title)}</div>
          <div style="font-size:0.77rem;color:#64748B;margin-top:3px;">Assigned to: ${esc(tk.assignedToName || "All Members")}</div>
        </div>
      `;
    });
    dayData.bookings.forEach(bk => {
      const statusLbl = bk.status === "pending" ? "Pending Approval" : "Approved Booking";
      agendaHtml += `
        <div class="cc-agenda-item cc-agenda-item--booking">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
            <span class="cc-agenda-tag cc-agenda-tag--booking">${esc(statusLbl)}</span>
            <span style="font-size:0.74rem;color:#64748B;font-weight:600;">${esc(bk.startTime)}–${esc(bk.endTime)}</span>
          </div>
          <div style="font-size:0.92rem;font-weight:700;color:#0F172A;">${esc(bk.resourceName || bk.facilityName)}</div>
          <div style="font-size:0.77rem;color:#475569;margin-top:3px;">Club: <strong>${esc(bk.clubId)}</strong>${bk.purpose ? ` &middot; ${esc(bk.purpose)}` : ""}</div>
        </div>
      `;
    });
  } else if (upcomingEvents.length > 0) {
    agendaHtml += `<div style="font-size:0.8rem;color:#64748B;padding-bottom:4px;">Nothing scheduled on ${esc(formatDisplayDate(selectedIso))}. Upcoming club events:</div>`;
    upcomingEvents.forEach(ev => { agendaHtml += renderEventCard(ev); });
  } else {
    agendaHtml = `<div style="padding:26px 14px;text-align:center;color:#64748B;font-size:0.86rem;">No events, sessions, or due tasks on ${esc(formatDisplayDate(selectedIso))}.</div>`;
  }

  const totalAll = events.length + sessions.length + tasks.filter(t => t.dueDate).length + visibleBookings.length;

  container.innerHTML = `
    <div class="cc-cal-board">
      <div class="cc-cal-card cc-cal-card--board">
        <div class="cc-cal-top">
          <div class="cc-cal-top-left">
            <div class="cc-cal-badge">
              <span class="cc-cal-badge-mon">${SHORT_MONTHS[badgeRef.month]}</span>
              <span class="cc-cal-badge-num">${badgeRef.day}</span>
            </div>
            <div>
              <h3 class="cc-cal-title">Club Schedule</h3>
              <p class="cc-cal-sub">${totalAll} scheduled item${totalAll !== 1 ? "s" : ""}</p>
            </div>
          </div>
          <button type="button" class="cc-cal-foot-btn" data-cal-today="1" style="padding:5px 11px;font-size:0.74rem;">Today</button>
        </div>
        <div class="cc-cal-month-row">
          <span class="cc-cal-month-label">${MONTHS[viewMonth]} ${viewYear}</span>
          <div class="cc-cal-nav-group">
            <button type="button" class="cc-cal-nav" data-cal-nav="-1" aria-label="Previous month">&lsaquo;</button>
            <button type="button" class="cc-cal-nav" data-cal-nav="1" aria-label="Next month">&rsaquo;</button>
          </div>
        </div>
        <div class="cc-cal-weekdays">
          <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
        </div>
        <div class="cc-cal-days">${dayCellsHtml}</div>
        <div class="cc-cal-legend">
          <span class="cc-cal-legend-item"><span class="cc-cal-dot cc-cal-dot--event"></span> Events (${events.length})</span>
          <span class="cc-cal-legend-item"><span class="cc-cal-dot cc-cal-dot--session"></span> Sessions (${sessions.length})</span>
          <span class="cc-cal-legend-item"><span class="cc-cal-dot cc-cal-dot--booking"></span> Venues (${visibleBookings.length})</span>
          <span class="cc-cal-legend-item"><span class="cc-cal-dot cc-cal-dot--task"></span> Due Tasks (${tasks.filter(t => t.dueDate).length})</span>
        </div>
      </div>
      <div class="cc-cal-agenda">
        <div class="cc-cal-agenda-head">
          <h4 class="cc-cal-agenda-title">${esc(formatDisplayDate(selectedIso))}</h4>
          <span style="font-size:0.75rem;color:#64748B;font-weight:700;">${dayTotal} item${dayTotal !== 1 ? "s" : ""}</span>
        </div>
        <div class="cc-cal-agenda-body">${agendaHtml}</div>
      </div>
    </div>
  `;

  container.querySelectorAll("button[data-cal-day]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (typeof opts.onSelectDate === "function") opts.onSelectDate(btn.getAttribute("data-cal-day"));
    });
  });
  container.querySelectorAll("button[data-cal-nav]").forEach(btn => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-cal-nav"));
      let nextM = viewMonth + delta;
      let nextY = viewYear;
      if (nextM < 0) { nextM = 11; nextY -= 1; }
      if (nextM > 11) { nextM = 0; nextY += 1; }
      if (typeof opts.onMonthChange === "function") opts.onMonthChange(nextY, nextM);
    });
  });
  const todayBtn = container.querySelector("button[data-cal-today]");
  if (todayBtn) {
    todayBtn.addEventListener("click", () => {
      const now = new Date();
      if (typeof opts.onMonthChange === "function") opts.onMonthChange(now.getFullYear(), now.getMonth());
      if (typeof opts.onSelectDate === "function") opts.onSelectDate(today);
    });
  }
  container.querySelectorAll("button[data-rsvp]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (typeof opts.onRsvp === "function") {
        opts.onRsvp(btn.getAttribute("data-event-id"), btn.getAttribute("data-rsvp"));
      }
    });
  });
  container.querySelectorAll("button[data-del-event]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (typeof opts.onDeleteEvent === "function") {
        opts.onDeleteEvent(btn.getAttribute("data-del-event"));
      }
    });
  });
  container.querySelectorAll("button[data-edit-event-meta]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (typeof opts.onEditEventMeta === "function") {
        opts.onEditEventMeta(btn.getAttribute("data-edit-event-meta"));
      }
    });
  });
}

export const CCWSCalendar = {
  todayIso,
  formatDisplayDate,
  bindDatePicker,
  openDatePicker,
  closeDatePicker,
  renderBoard
};

if (typeof globalThis !== "undefined") {
  globalThis.CCWSCalendar = CCWSCalendar;
}

export default CCWSCalendar;
