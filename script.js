// Constants
const HOURS_START = 8;  // 08:00
const HOURS_END = 20;   // 20:00
const PX_PER_MINUTE = 1; // 1 minute = 1px (12h => 720px)

// State
let currentDate = new Date();
let currentView = "month"; // "month" | "week" | "day"
let events = [];
let nextEventId = 1;

let resizing = null; // { id, startY, originalEnd }

// Helpers
function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(date) {
  const d = startOfDay(date);
  const day = d.getDay(); // 0 = Sun
  d.setDate(d.getDate() - day);
  return d;
}

function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

function areSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getMonthGrid(date) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const offset = firstDay.getDay(); // 0=Sun
  const start = addDays(firstDay, -offset);
  const days = [];
  for (let i = 0; i < 42; i++) {
    days.push(addDays(start, i));
  }
  return days;
}

function formatMonthLabel(date) {
  return date.toLocaleString("default", {
    month: "long",
    year: "numeric"
  });
}

function formatDateInputValue(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// DOM references
const monthLabelEl = document.getElementById("month-label");
const monthViewEl = document.getElementById("month-view");
const weekViewEl = document.getElementById("week-view");
const dayViewEl = document.getElementById("day-view");
const viewButtons = document.querySelectorAll(".view-btn");

const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const todayBtn = document.getElementById("today-btn");
const addEventBtn = document.getElementById("add-event-btn");

const backdropEl = document.getElementById("backdrop");
const modalEl = document.getElementById("event-modal");
const eventForm = document.getElementById("event-form");
const eventTitleInput = document.getElementById("event-title");
const eventDateInput = document.getElementById("event-date");
const eventStartInput = document.getElementById("event-start");
const eventEndInput = document.getElementById("event-end");
const cancelEventBtn = document.getElementById("cancel-event");

// Event helpers
function filteredEventsForView() {
  if (currentView === "month") return events.slice();

  if (currentView === "week") {
    const start = startOfWeek(currentDate);
    const end = addDays(start, 7);
    return events.filter(ev => {
      const s = new Date(ev.start);
      return s >= start && s < end;
    });
  }

  // day
  return events.filter(ev => areSameDay(new Date(ev.start), currentDate));
}

function eventsForDay(dayDate) {
  return filteredEventsForView().filter(ev =>
    areSameDay(new Date(ev.start), dayDate)
  );
}

// Rendering
function render() {
  monthLabelEl.textContent = formatMonthLabel(currentDate);
  viewButtons.forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === currentView);
  });

  monthViewEl.classList.toggle("hidden", currentView !== "month");
  weekViewEl.classList.toggle("hidden", currentView !== "week");
  dayViewEl.classList.toggle("hidden", currentView !== "day");

  if (currentView === "month") renderMonthView();
  if (currentView === "week") renderWeekView();
  if (currentView === "day") renderDayView();
}

function renderMonthView() {
  monthViewEl.innerHTML = "";

  const weekdaysRow = document.createElement("div");
  weekdaysRow.className = "weekdays-row";
  ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(d => {
    const cell = document.createElement("div");
    cell.className = "weekday-cell";
    cell.textContent = d;
    weekdaysRow.appendChild(cell);
  });

  const grid = document.createElement("div");
  grid.className = "month-grid";

  const monthGrid = getMonthGrid(currentDate);
  monthGrid.forEach(day => {
    const cell = document.createElement("div");
    cell.className = "month-cell";
    if (day.getMonth() !== currentDate.getMonth()) {
      cell.classList.add("faded-day");
    }
    if (areSameDay(day, currentDate)) {
      cell.classList.add("selected-day");
    }
    cell.addEventListener("click", () => {
      currentDate = day;
      currentView = "day"; // optional: jump to day
      render();
    });

    const dayNumber = document.createElement("div");
    dayNumber.className = "day-number";
    dayNumber.textContent = day.getDate();
    cell.appendChild(dayNumber);

    const dayEvents = eventsForDay(day);
    const eventsContainer = document.createElement("div");
    eventsContainer.className = "month-events";
    dayEvents.slice(0, 3).forEach(ev => {
      const pill = document.createElement("div");
      pill.className = "month-event-pill";
      pill.textContent = ev.title;
      eventsContainer.appendChild(pill);
    });
    if (dayEvents.length > 3) {
      const more = document.createElement("div");
      more.className = "more-events";
      more.textContent = `+${dayEvents.length - 3} more`;
      eventsContainer.appendChild(more);
    }
    cell.appendChild(eventsContainer);

    grid.appendChild(cell);
  });

  monthViewEl.appendChild(weekdaysRow);
  monthViewEl.appendChild(grid);
}

function renderWeekView() {
  weekViewEl.innerHTML = "";

  const wrapper = document.createElement("div");
  wrapper.className = "time-grid-wrapper";

  const timeCol = document.createElement("div");
  timeCol.className = "time-column";

  for (let h = HOURS_START; h <= HOURS_END; h++) {
    const label = document.createElement("div");
    label.className = "time-slot-label";
    label.textContent = `${String(h).padStart(2, "0")}:00`;
    timeCol.appendChild(label);
  }

  const weekGrid = document.createElement("div");
  weekGrid.className = "week-grid";

  const start = startOfWeek(currentDate);
  const filtered = filteredEventsForView();

  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    const col = document.createElement("div");
    col.className = "day-column";

    const header = document.createElement("div");
    header.className = "day-column-header";
    header.textContent = day.toLocaleDateString("default", {
      weekday: "short",
      day: "numeric"
    });

    const body = document.createElement("div");
    body.className = "day-column-body";

    // hour slots
    for (let h = HOURS_START; h < HOURS_END; h++) {
      const slot = document.createElement("div");
      slot.className = "hour-slot";
      body.appendChild(slot);
    }

    // events
    filtered.forEach(ev => {
      const block = createEventBlock(ev, day);
      if (block) body.appendChild(block);
    });

    col.appendChild(header);
    col.appendChild(body);
    weekGrid.appendChild(col);
  }

  // global mouse events for resizing
  wrapper.addEventListener("mousemove", handleTimeGridMouseMove);
  wrapper.addEventListener("mouseup", handleTimeGridMouseUp);
  wrapper.addEventListener("mouseleave", handleTimeGridMouseUp);

  wrapper.appendChild(timeCol);
  wrapper.appendChild(weekGrid);
  weekViewEl.appendChild(wrapper);
}

function renderDayView() {
  dayViewEl.innerHTML = "";

  const wrapper = document.createElement("div");
  wrapper.className = "time-grid-wrapper";

  const timeCol = document.createElement("div");
  timeCol.className = "time-column";

  for (let h = HOURS_START; h <= HOURS_END; h++) {
    const label = document.createElement("div");
    label.className = "time-slot-label";
    label.textContent = `${String(h).padStart(2, "0")}:00`;
    timeCol.appendChild(label);
  }

  const dayGrid = document.createElement("div");
  dayGrid.className = "day-view-single";

  const col = document.createElement("div");
  col.className = "day-column";

  const header = document.createElement("div");
  header.className = "day-column-header";
  header.textContent = currentDate.toLocaleDateString("default", {
    weekday: "long",
    day: "numeric",
    month: "short"
  });

  const body = document.createElement("div");
  body.className = "day-column-body";

  for (let h = HOURS_START; h < HOURS_END; h++) {
    const slot = document.createElement("div");
    slot.className = "hour-slot";
    body.appendChild(slot);
  }

  const filtered = filteredEventsForView();
  filtered.forEach(ev => {
    const block = createEventBlock(ev, currentDate);
    if (block) body.appendChild(block);
  });

  col.appendChild(header);
  col.appendChild(body);
  dayGrid.appendChild(col);

  wrapper.addEventListener("mousemove", handleTimeGridMouseMove);
  wrapper.addEventListener("mouseup", handleTimeGridMouseUp);
  wrapper.addEventListener("mouseleave", handleTimeGridMouseUp);

  wrapper.appendChild(timeCol);
  wrapper.appendChild(dayGrid);
  dayViewEl.appendChild(wrapper);
}

function createEventBlock(ev, dayDate) {
  const start = new Date(ev.start);
  const end = new Date(ev.end);

  if (!areSameDay(start, dayDate)) return null;

  const startMinutes = start.getHours() * 60 + start.getMinutes();
  const dayStartMinutes = HOURS_START * 60;
  const topMinutes = startMinutes - dayStartMinutes;
  const durationMinutes = Math.max(
    15,
    (end.getTime() - start.getTime()) / (60 * 1000)
  );

  const top = topMinutes * PX_PER_MINUTE;
  const height = durationMinutes * PX_PER_MINUTE;

  if (height <= 0 || top < 0) return null;

  const block = document.createElement("div");
  block.className = "event-block";
  block.style.top = `${top}px`;
  block.style.height = `${height}px`;

  const titleEl = document.createElement("div");
  titleEl.className = "event-title";
  titleEl.textContent = ev.title;

  const handle = document.createElement("div");
  handle.className = "event-resize-handle";
  handle.addEventListener("mousedown", e => handleResizeMouseDown(e, ev.id));

  block.appendChild(titleEl);
  block.appendChild(handle);

  return block;
}

// Resize handlers
function handleResizeMouseDown(e, eventId) {
  e.stopPropagation();
  const ev = events.find(x => x.id === eventId);
  if (!ev) return;

  resizing = {
    id: eventId,
    startY: e.clientY,
    originalEnd: new Date(ev.end).getTime()
  };
}

function handleTimeGridMouseMove(e) {
  if (!resizing) return;
  e.preventDefault();

  const deltaY = e.clientY - resizing.startY;
  const deltaMinutes = Math.round(deltaY / PX_PER_MINUTE / 15) * 15;

  events = events.map(ev => {
    if (ev.id !== resizing.id) return ev;
    const startMs = new Date(ev.start).getTime();
    let newEndMs = resizing.originalEnd + deltaMinutes * 60 * 1000;

    const minEnd = startMs + 15 * 60 * 1000;
    const maxEnd =
      startOfDay(new Date(ev.start)).getTime() +
      HOURS_END * 60 * 60 * 1000;

    if (newEndMs < minEnd) newEndMs = minEnd;
    if (newEndMs > maxEnd) newEndMs = maxEnd;

    return { ...ev, end: new Date(newEndMs).toISOString() };
  });

  render();
}

function handleTimeGridMouseUp() {
  if (resizing) {
    resizing = null;
  }
}

// Modal
function openModal(date) {
  eventTitleInput.value = "";
  eventDateInput.value = formatDateInputValue(date || currentDate);
  eventStartInput.value = "09:00";
  eventEndInput.value = "10:00";

  backdropEl.classList.remove("hidden");
  modalEl.classList.remove("hidden");
}

function closeModal() {
  backdropEl.classList.add("hidden");
  modalEl.classList.add("hidden");
}

// Listeners
prevBtn.addEventListener("click", () => {
  if (currentView === "month") {
    const d = new Date(currentDate);
    d.setMonth(d.getMonth() - 1);
    currentDate = d;
  } else if (currentView === "week") {
    currentDate = addDays(currentDate, -7);
  } else {
    currentDate = addDays(currentDate, -1);
  }
  render();
});

nextBtn.addEventListener("click", () => {
  if (currentView === "month") {
    const d = new Date(currentDate);
    d.setMonth(d.getMonth() + 1);
    currentDate = d;
  } else if (currentView === "week") {
    currentDate = addDays(currentDate, 7);
  } else {
    currentDate = addDays(currentDate, 1);
  }
  render();
});

todayBtn.addEventListener("click", () => {
  currentDate = new Date();
  render();
});

viewButtons.forEach(btn => {
  btn.addEventListener("click", () => {
    currentView = btn.dataset.view;
    render();
  });
});

addEventBtn.addEventListener("click", () => openModal());

cancelEventBtn.addEventListener("click", closeModal);
backdropEl.addEventListener("click", closeModal);

eventForm.addEventListener("submit", e => {
  e.preventDefault();
  const title = eventTitleInput.value.trim();
  const date = eventDateInput.value;
  const start = eventStartInput.value;
  const end = eventEndInput.value;

  if (!title || !date || !start || !end) return;

  const startDate = new Date(`${date}T${start}:00`);
  const endDate = new Date(`${date}T${end}:00`);
  if (endDate <= startDate) return;

  const newEvent = {
    id: nextEventId++,
    title,
    start: startDate.toISOString(),
    end: endDate.toISOString()
  };

  events.push(newEvent);
  closeModal();
  render();
});

// Init
render();
