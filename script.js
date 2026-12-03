// AirPass website logic.
// The website has 4 fixed flights every day (08:00 AM, 12:30 PM, 06:00 PM, 11:30 PM). When a flight time has passed today,
// the same flight moves to tomorrow (shown in red) and can be booked for tomorrow.
const CITIES = ["Karachi","Lahore","Islamabad","Rawalpindi","Multan","Faisalabad","Peshawar","Quetta","Sialkot","Bahawalpur"];
const DISTANCE = [
  [0,1030,1150,1150,730,950,1100,590,1100,700],
  [1030,0,270,270,310,120,380,710,100,380],
  [1150,270,0,0,450,250,150,690,190,530],
  [1150,270,0,0,450,250,150,690,190,530],
  [730,310,450,450,0,200,470,470,390,90],
  [950,120,250,250,200,0,320,620,180,270],
  [1100,380,150,150,470,320,0,610,320,550],
  [590,710,690,690,470,620,610,0,760,500],
  [1100,100,190,190,390,180,320,760,0,470],
  [700,380,530,530,90,270,550,500,470,0]
];
const TIMES = [480, 750, 1080, 1410];         // 08:00 AM, 12:30 PM, 06:00 PM, 11:30 PM (minutes after 12 AM)
const TIME_CHARGE = [1500, 500, 0, -500];     // extra amount (or discount) for each flight time
const FREE_KG = 20, FINE_PER_KG = 250;        // luggage rule
const CANCEL_FEE = 10;                        // percent kept by the airline when a booking is cancelled
const SEATS = 20;
let bookings = [];

const rules = {
  checkRoute: (f, t) => f === t ? 1 : DISTANCE[f][t] === 0 ? 2 : 0,
  getDepartureTime: s => TIMES[s],
  getArrivalTime: (f, t, s) => TIMES[s] + 40 + Math.floor(DISTANCE[f][t] / 10),
  hasDeparted: (s, date, t) => date < t.date || (date === t.date && t.minutes > TIMES[s]),
  isSeatBooked: (f, t, s, date, seat) => bookings.some(b => b.from === f && b.to === t && b.slot === s && b.date === date && b.seat === seat),
  countBooked: (f, t, s, date) => bookings.filter(b => b.from === f && b.to === t && b.slot === s && b.date === date).length,
  isSurge: (f, t, s, date) => rules.countBooked(f, t, s, date) * 100 >= SEATS * 70,
  getBaseFare: (f, t, s) => 6000 + DISTANCE[f][t] * 10 + TIME_CHARGE[s],
  getCurrentFare: (f, t, s, date) => rules.getBaseFare(f, t, s) * (rules.isSurge(f, t, s, date) ? 115 : 100) / 100,
  getLuggageFine: kg => kg > FREE_KG ? (kg - FREE_KG) * FINE_PER_KG : 0,
  getRefund: total => Math.round(total * (100 - CANCEL_FEE) / 100),   // cancelling keeps 10%
  cancelSeat: (from, to, slot, date, seat) => {
    const i = bookings.findIndex(b => b.from === from && b.to === to && b.slot === slot && b.date === date && b.seat === seat);
    if (i >= 0) bookings.splice(i, 1);
  },
  bookSeat: (from, to, slot, date, seat, t) => {
    if (rules.hasDeparted(slot, date, t)) return 2;
    if (rules.isSeatBooked(from, to, slot, date, seat)) return 3;
    bookings.push({from, to, slot, date, seat});
    return 0;
  },
  clearBookings: () => bookings = []
};
let records = [];
let slot = -1, date = 0, picked = -1;     // selected flight and seat
const $ = id => document.getElementById(id);

try { records = JSON.parse(localStorage.getItem("airpass-pk4")) || []; } catch (e) {}
const save = () => { try { localStorage.setItem("airpass-pk4", JSON.stringify(records)); return true; } catch (e) { return false; } };

const dateNumber = d => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
function now() {                           // date and time from this computer
  const d = new Date();
  return { date: dateNumber(d), minutes: d.getHours() * 60 + d.getMinutes() };
}
function shownFlights() {                  // the 4 daily flights
  const t = now();
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  return TIMES.map((minutes, n) => {
    const passed = t.minutes > minutes;    // today's time has passed, so it moves to tomorrow
    return { slot: n, date: passed ? dateNumber(tomorrow) : t.date, day: passed ? "Tomorrow" : "Today", later: passed };
  });
}
function tickClock() {                     // digital clock, runs every second
  const d = new Date(), h = d.getHours();
  const two = n => String(n).padStart(2, "0");
  $("ch").textContent = two(h % 12 || 12); $("cm").textContent = two(d.getMinutes()); $("cs").textContent = two(d.getSeconds());
  $("cap").textContent = h < 12 ? "AM" : "PM";
  $("cdate").textContent = d.toLocaleDateString("en-GB", {weekday: "long", day: "2-digit", month: "long", year: "numeric"});
}
const time = m => {
  const h = Math.floor(m / 60) % 24;
  return String(h % 12 || 12).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0") + (h < 12 ? " AM" : " PM") + (m >= 1440 ? " +1" : "");
};
const dateText = d => String(d).replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3");
const money = n => "PKR " + n.toLocaleString("en-US", {maximumFractionDigits:2});
const seatName = s => (Math.floor(s / 4) + 1) + "ABCD"[s % 4];
const cityName = i => CITIES[i];
const codes = ["KHI","LHE","ISB","RWP","MUX","LYP","PEW","UET","SKT","BHV"];
const from = () => Number($("from").value), to = () => Number($("to").value);
const routeOk = () => rules.checkRoute(from(), to()) === 0;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------- Flights ----------
function drawBoard(animate) {
  const t = now();
  const problem = rules.checkRoute(from(), to());
  $("routeerror").textContent = problem === 1 ? "Choose two different cities." :
    problem === 2 ? "Islamabad and Rawalpindi share one airport. Choose another city." : "";
  const cards = [];
  (routeOk() ? shownFlights() : []).forEach((f, i) => {
    const used = rules.countBooked(from(), to(), f.slot, f.date), total = SEATS;
    const hot = rules.isSurge(from(), to(), f.slot, f.date), full = used === total;
    const card = el("button", f.later ? "flight later" : "flight");
    card.type = "button"; card.dataset.no = i;
    card.disabled = full;
    card.setAttribute("aria-pressed", f.slot === slot && f.date === date);
    card.style.animation = animate ? "" : "none";
    card.style.animationDelay = i * 0.09 + "s";
    const strip = el("span", "codes");
    const flap = code => {
      const s = el("span", "flap");
      [...code].forEach((ch, n) => {
        const b = el("b", "", ch);
        b.style.animation = animate ? "" : "none";
        b.style.animationDelay = (0.3 + i * 0.09 + n * 0.1) + "s";
        s.append(b);
      });
      return s;
    };
    strip.append(flap(codes[from()]), el("i"), flap(codes[to()]));
    const info = el("span", "info"), top = el("span", "row"), mid = el("span", "row");
    top.append(el("strong", "", "AP" + from() + to() + "-" + (f.slot + 1) + " · " + f.day),
      el("span", "tag" + (full ? " hot" : f.later ? " later" : hot ? " hot" : ""),
         full ? "Full" : f.later ? "Tomorrow" : hot ? "Surge +15%" : "Available"));
    mid.append(el("span", "", time(TIMES[f.slot]) + " to " + time(rules.getArrivalTime(from(), to(), f.slot))),
               el("span", "price", money(rules.getCurrentFare(from(), to(), f.slot, f.date))));
    const meter = el("span", hot ? "meter hot" : "meter"), bar = el("span");
    bar.style.width = used / total * 100 + "%"; meter.append(bar, el("em"));
    info.append(top, mid, meter, el("small", "", (total - used) + " of " + total + " seats free" + (hot ? " · Surge +15%" : "")));
    if (f.later) info.append(el("small", "note", "Not available now. Available tomorrow at " + time(TIMES[f.slot]) + "."));
    card.append(strip, info);
    card.onclick = () => { slot = f.slot; date = f.date; picked = -1; $("error").textContent = ""; refresh(); drawSeats(true); $("booking").scrollIntoView(); };
    cards.push(card);
  });
  $("board").replaceChildren(...cards);
}

// ---------- Seats ----------
function drawSeats(animate) {
  const t = now(), items = [];
  for (let s = 0; slot >= 0 && s < SEATS; s++) {
    if (s % 4 === 2) items.push(el("span", "aisle", String(Math.floor(s / 4) + 1)));
    const used = rules.isSeatBooked(from(), to(), slot, date, s);
    const b = el("button", "seat", used ? "✕" : seatName(s));
    b.type = "button"; b.disabled = !!used;
    if (used) b.classList.add("taken");
    if (s === picked) b.classList.add("picked");
    else if (!animate) b.style.animation = "none";
    else b.style.animationDelay = s * 0.025 + "s";
    b.setAttribute("aria-label", "Seat " + seatName(s) + (used ? ", booked" : ""));
    b.onclick = () => { picked = s; $("error").textContent = ""; drawSeats(false); drawBill(); };
    items.push(b);
  }
  $("seats").replaceChildren(...items);
}

function line(label, value, cls) {
  const d = el("div", "row " + (cls || ""));
  d.append(el("span", "", label), el("span", "", value));
  return d;
}
function drawBill() {
  if (slot < 0) return;
  const kg = Math.max(0, Math.min(100, Number($("kg").value) || 0));
  const base = rules.getBaseFare(from(), to(), slot), fare = rules.getCurrentFare(from(), to(), slot, date);
  const fine = rules.getLuggageFine(kg);
  $("bill").replaceChildren(line("Seat", picked < 0 ? "Not selected" : seatName(picked)),
    line("Base fare", money(base)), line("Surge charge", money(fare - base)),
    line("Luggage fine", money(fine)), line("Total", money(fare + fine), "total"));
}

function drawRecords() {
  if (!records.length) { $("table").replaceChildren(el("p", "", "No bookings yet. Book a seat and it will appear here.")); return; }
  const table = el("table"), head = el("tr"), t = now();
  ["ID","Date","Route","Time","Seat","Passenger","Total","Status",""].forEach(h => head.append(el("th", "", h)));
  table.append(head);
  records.forEach(r => {
    const tr = el("tr"), cancelled = r.status === "cancelled";
    if (cancelled) tr.className = "cancelled";
    [r.id, dateText(r.date), codes[r.from] + " to " + codes[r.to], time(rules.getDepartureTime(r.slot)), seatName(r.seat), r.name, money(r.total)]
      .forEach(v => tr.append(el("td", "", v)));
    tr.append(el("td", cancelled ? "st bad" : "st ok", cancelled ? "Cancelled · Refund " + money(r.refund) : "Confirmed"));
    const td = el("td", "acts");
    const view = el("button", "alt", "View pass"); view.onclick = () => showPass(r, false); td.append(view);
    if (!cancelled && !rules.hasDeparted(r.slot, r.date, t)) {
      const c = el("button", "danger", "Cancel"); c.onclick = () => askCancel(r); td.append(c);
    }
    tr.append(td); table.append(tr);
  });
  $("table").replaceChildren(table);
}

// ---------- Cancellation ----------
function openOverlay(node, showClose) {
  $("pass").replaceChildren(node); $("close").hidden = !showClose; $("overlay").hidden = false;
  (showClose ? $("close") : node.querySelector("button")).focus();
}
function askCancel(r) {
  const box = el("div", "pass cancelbox"), main = el("div", "main");
  const fee = r.total - rules.getRefund(r.total);
  box.append(el("h3", "", "Cancel this booking?"));
  main.append(el("p", "", r.name + " · " + codes[r.from] + " to " + codes[r.to] + " · " + dateText(r.date) + " · Seat " + seatName(r.seat)),
    line("Amount paid", money(r.total)),
    line("Cancellation deduction (" + CANCEL_FEE + "%)", "- " + money(fee), "bad"),
    line("Your refund", money(rules.getRefund(r.total)), "total"));
  const acts = el("div", "demo"), keep = el("button", "alt", "Keep booking"), go = el("button", "danger", "Yes, cancel booking");
  keep.onclick = () => $("overlay").hidden = true;
  go.onclick = () => doCancel(r);
  acts.append(keep, go); main.append(acts);
  box.append(main);
  openOverlay(box, false);
}
function doCancel(r) {
  if (r.status === "cancelled" || rules.hasDeparted(r.slot, r.date, now())) { $("overlay").hidden = true; refresh(); return; }
  r.status = "cancelled"; r.refund = rules.getRefund(r.total);
  rules.cancelSeat(r.from, r.to, r.slot, r.date, r.seat);      // the seat becomes free again
  save();
  if (r.slot === slot && r.date === date && r.from === from() && r.to === to()) picked = -1;
  refresh(); drawSeats(false);
  const box = el("div", "pass cancelbox"), main = el("div", "main");
  box.append(el("h3", "", "Booking cancelled"));
  main.append(el("p", "", "Booking " + r.id + " is cancelled and seat " + seatName(r.seat) + " is free again."),
    line("Refund to you", money(r.refund), "total"));
  box.append(main);
  openOverlay(box, true);
}

function refresh(animate) {
  // keep the chosen flight if it is still on the board, otherwise pick the next flight
  const open = routeOk() ? shownFlights().filter(f => rules.countBooked(from(), to(), f.slot, f.date) < SEATS) : [];
  if (!open.some(f => f.slot === slot && f.date === date)) {
    const first = open.find(f => !f.later) || open[0];     // prefer a flight that is still today
    slot = first ? first.slot : -1;
    date = first ? first.date : 0;
    picked = -1;
  }
  $("bookarea").hidden = slot < 0;
  $("chosen").textContent = slot < 0 ? "Choose a valid route to see seats." :
    cityName(from()) + " to " + cityName(to()) + ", departs " + time(TIMES[slot]) + " on " + dateText(date) +
    (date === now().date ? " (today)" : " (tomorrow)") + ". Click another flight above to change it.";
  drawBoard(animate); drawBill(); drawRecords();
}

// ---------- Boarding pass ----------
function showPass(r, celebrate) {
  const cancelled = r.status === "cancelled";
  const pass = el("div", "pass"), main = el("div", "main"), stub = el("div", "stub"), fields = el("div", "fields");
  [["Passenger", r.name], ["CNIC", r.pid], ["Booking ID", r.id], ["Flight", "AP" + r.from + r.to + "-" + (r.slot + 1)],
   ["Date", dateText(r.date)], ["Departure", time(TIMES[r.slot])],
   ["Luggage", r.kg + " kg"], ["Ticket fare", money(r.fare)], ["Luggage fine", money(r.fine)]]
    .forEach(([k, v]) => { const d = el("div"); d.append(el("small", "", k), document.createTextNode(v)); fields.append(d); });
  main.append(el("div", "big", codes[r.from] + " ✈ " + codes[r.to]), el("div", "", cityName(r.from) + " to " + cityName(r.to)), fields);
  stub.append(el("small", "", "Seat"), el("div", "big", seatName(r.seat)), el("small", "", "Total bill"),
              el("strong", "", money(r.total)), el("div", "bars"), el("div", cancelled ? "stamp bad" : "stamp", cancelled ? "CANCELLED" : "CONFIRMED"));
  const head = el("h3");
  head.innerHTML = '<svg class="logo" width="30" height="30" aria-hidden="true"><use href="#logo"/></svg>';
  head.append("AirPass Boarding Pass");
  pass.append(head, main, stub);
  openOverlay(pass, true);
  if (celebrate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const colors = ["#F2B632","#D64545","#2FBF71","#0B6B3F","#ffffff"];
    for (let i = 0; i < 90; i++) {
      const p = el("span", "confetti");
      p.style.left = Math.random() * 100 + "vw"; p.style.background = colors[i % 5];
      p.style.animationDuration = 1.8 + Math.random() * 2 + "s"; p.style.animationDelay = Math.random() * 0.7 + "s";
      p.onanimationend = () => p.remove();
      document.body.append(p);
    }
  }
}

function drawLuggage() {
  const kg = Math.max(0, Math.min(100, Number($("kg").value) || 0)), fine = rules.getLuggageFine(kg);
  $("bag").textContent = kg + " kg";
  $("bag").classList.toggle("heavy", fine > 0);
  $("bag").style.scale = 0.8 + kg / 150;
  $("fine").textContent = money(fine);
  $("finenote").textContent = fine > 0 ? (kg - FREE_KG) + " kg over the free limit" : "Within the free limit. No fine.";
}

// ---------- Start: connect the buttons ----------
function start() {
  records.filter(r => r.status !== "cancelled").forEach(r => bookings.push({from: r.from, to: r.to, slot: r.slot, date: r.date, seat: r.seat}));

  for (const id of ["from", "to"]) {
    for (let i = 0; i < CITIES.length; i++) $(id).append(new Option(cityName(i), i));
    $(id).onchange = () => { slot = -1; picked = -1; refresh(true); drawSeats(true); };
  }
  $("to").value = 1;

  $("form").addEventListener("submit", e => {
    e.preventDefault();
    const t = now(), name = $("pname").value.trim(), pid = $("pid").value.trim(), text = $("kg").value.trim();
    const kg = Number(text);
    let error = "";
    if (picked < 0) error = "Select a seat on the seat map.";
    else if (!name) error = "Enter the passenger name.";
    else if (!pid) error = "Enter the CNIC number.";
    else if (text === "" || kg < 0 || kg > 100) error = "Enter a luggage weight from 0 to 100 kg.";
    let record;
    if (!error) {
      const fare = rules.getCurrentFare(from(), to(), slot, date), fine = rules.getLuggageFine(kg);
      const result = rules.bookSeat(from(), to(), slot, date, picked, t);
      if (result === 2) error = "This flight has just left. It now shows for tomorrow, so pick a seat again.";
      else if (result === 3) error = "That seat is already booked.";
      else if (result !== 0) error = "Check your details and try again.";
      else record = { id: records.reduce((m, r) => Math.max(m, r.id), 1000) + 1,
        from: from(), to: to(), slot, date, seat: picked, name, pid, kg, fare, fine, total: fare + fine };
    }
    $("error").textContent = error;
    if (error) {
      $("form").classList.remove("shake"); void $("form").offsetWidth; $("form").classList.add("shake");
      if (slot >= 0 && rules.hasDeparted(slot, date, t)) { refresh(); drawSeats(false); }
      return;
    }
    records.push(record);
    if (!save()) $("error").textContent = "This browser blocked saving. The booking will be lost when the page closes.";
    picked = -1; $("pname").value = ""; $("pid").value = "";
    refresh(); drawSeats(false); showPass(record, true);
  });

  let armed = false;
  $("reset").onclick = () => {
    if (!armed) { armed = true; $("reset").textContent = "Click again to delete everything";
      setTimeout(() => { armed = false; $("reset").textContent = "Delete all records"; }, 3500); return; }
    armed = false; $("reset").textContent = "Delete all records";
    records = []; save(); rules.clearBookings(); picked = -1; refresh(); drawSeats(false);
  };
  $("slider").oninput = () => { $("kg").value = $("slider").value; drawLuggage(); drawBill(); };   // calculator fills the booking form
  $("kg").oninput = () => { $("slider").value = Math.min(50, Number($("kg").value) || 0); drawLuggage(); drawBill(); };
  $("close").onclick = () => $("overlay").hidden = true;
  document.addEventListener("keydown", e => { if (e.key === "Escape") $("overlay").hidden = true; });

  refresh(true); drawSeats(true); drawLuggage(); tickClock(); setInterval(tickClock, 1000);
  // every 15 seconds, check whether a flight time has passed
  setInterval(() => { refresh(); drawSeats(false); }, 15000);
}
if (matchMedia("(prefers-reduced-motion: reduce)").matches) $("route").pauseAnimations();
start();
