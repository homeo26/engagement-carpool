/* Engagement Carpool Organizer - frontend logic */
(function () {
  "use strict";

  var CAR_CAPACITY = 5;

  var state = { title: "", cars: [], unconfirmed: [], needRide: [], selfArranged: [] };

  // ---------- element refs ----------
  var $ = function (id) { return document.getElementById(id); };
  var titleInput = $("titleInput");
  var saveStatus = $("saveStatus");
  var saveText = $("saveText");
  var carEditors = $("carEditors");
  var unconfirmedEditor = $("unconfirmedEditor");
  var needRideEditor = $("needRideEditor");
  var selfArrangedEditor = $("selfArrangedEditor");
  var counters = $("counters");
  var carsViz = $("carsViz");
  var unconfirmedViz = $("unconfirmedViz");
  var needRideViz = $("needRideViz");
  var selfArrangedViz = $("selfArrangedViz");
  var unconfirmedCount = $("unconfirmedCount");
  var needRideCount = $("needRideCount");
  var selfArrangedCount = $("selfArrangedCount");

  // ---------- helpers ----------
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function uid() {
    return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }
  function initials(name) {
    var parts = (name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function filledPeople(car) {
    return (car.people || []).filter(function (p) { return (p.name || "").trim(); });
  }

  // ---------- save (debounced) ----------
  var saveTimer = null;
  function setStatus(kind, text) {
    saveStatus.className = "save-status" + (kind ? " " + kind : "");
    saveText.textContent = text;
  }
  function scheduleSave() {
    setStatus("saving", "Saving\u2026");
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(doSave, 500);
  }
  function doSave() {
    fetch("/api/data", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state)
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      var t = new Date();
      setStatus("", "Saved " + t.toLocaleTimeString());
    }).catch(function () {
      setStatus("error", "Save failed \u2013 retrying\u2026");
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(doSave, 2000);
    });
  }

  // ---------- LEFT: editors ----------
  function makeFlag(label, cls, on, onToggle) {
    var b = el("button", "flag " + cls + (on ? " on" : ""), label);
    b.type = "button";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.addEventListener("click", function () { onToggle(); });
    return b;
  }

  // 3-state gender toggle: unset -> Male -> Female -> unset
  function curGender(person) {
    return person.gender === "M" ? "M" : person.gender === "F" ? "F" : "";
  }
  function makeGenderToggle(person, onChange) {
    var g = curGender(person);
    var label = g === "M" ? "\u2642 M" : g === "F" ? "\u2640 F" : "\u2642\u2640";
    var cls = "flag flag-gender" + (g === "M" ? " g-m" : g === "F" ? " g-f" : "");
    var b = el("button", cls, label);
    b.type = "button";
    b.title = "Gender (click to cycle: \u2642 / \u2640 / unset)";
    b.addEventListener("click", function () {
      var c = curGender(person);
      person.gender = c === "" ? "M" : c === "M" ? "F" : "";
      onChange();
    });
    return b;
  }
  // small gender symbol shown in the visualization
  function genderSym(person) {
    var g = curGender(person);
    if (!g) return null;
    return el("span", "gsym " + (g === "M" ? "male" : "female"),
      g === "M" ? "\u2642" : "\u2640");
  }

  function renderCarEditors() {
    carEditors.innerHTML = "";
    state.cars.forEach(function (car, ci) {
      var wrap = el("div", "car-edit");

      var head = el("div", "car-edit-head");
      head.appendChild(el("span", "car-ico", "\uD83D\uDE97"));
      var nameInput = el("input", "car-name-input");
      nameInput.value = car.name || "";
      nameInput.placeholder = "Car name";
      nameInput.addEventListener("input", function () {
        car.name = nameInput.value; renderViz(); scheduleSave();
      });
      head.appendChild(nameInput);
      var cap = el("span", "seat-capacity",
        filledPeople(car).length + "/" + CAR_CAPACITY);
      head.appendChild(cap);
      var del = el("button", "btn-ghost", "\u2715");
      del.title = "Remove car";
      del.addEventListener("click", function () {
        state.cars.splice(ci, 1); render(); scheduleSave();
      });
      head.appendChild(del);
      wrap.appendChild(head);

      (car.people || []).forEach(function (p, pi) {
        wrap.appendChild(seatRow(car, p, pi, ci));
      });

      if (filledPeople(car).length < CAR_CAPACITY ||
          (car.people || []).length < CAR_CAPACITY) {
        var add = el("button", "btn add-seat", "+ Add person");
        add.addEventListener("click", function () {
          car.people = car.people || [];
          car.people.push({ name: "", driver: false, confirmed: true });
          render(); scheduleSave();
        });
        wrap.appendChild(add);
      }

      carEditors.appendChild(wrap);
    });
  }

  function seatRow(car, p, pi, ci) {
    var row = el("div", "seat-row");
    row.appendChild(el("span", "seat-num", String(pi + 1)));

    var name = el("input", "seat-name");
    name.value = p.name || "";
    name.placeholder = pi === 0 ? "Driver name" : "Passenger name";
    name.addEventListener("input", function () {
      p.name = name.value; updateCap(car); renderViz(); scheduleSave();
    });
    row.appendChild(name);

    row.appendChild(makeGenderToggle(p, function () { render(); scheduleSave(); }));

    row.appendChild(makeFlag("Driver", "flag-driver", !!p.driver, function () {
      var turnOn = !p.driver;
      car.people.forEach(function (q) { q.driver = false; });
      p.driver = turnOn;
      render(); scheduleSave();
    }));

    row.appendChild(makeFlag("Not sure", "flag-unsure", p.confirmed === false, function () {
      p.confirmed = (p.confirmed === false);
      render(); scheduleSave();
    }));

    var del = el("button", "btn-ghost", "\u2715");
    del.title = "Remove person";
    del.addEventListener("click", function () {
      car.people.splice(pi, 1); render(); scheduleSave();
    });
    row.appendChild(del);

    function updateCap(c) {
      var capEl = row.parentNode.querySelector(".seat-capacity");
      if (capEl) capEl.textContent = filledPeople(c).length + "/" + CAR_CAPACITY;
    }
    return row;
  }

  function renderSimpleList(container, list, opts) {
    container.innerHTML = "";
    list.forEach(function (person, i) {
      var row = el("div", "person-row");
      var name = el("input", "seat-name");
      name.value = person.name || "";
      name.placeholder = "Name";
      name.addEventListener("input", function () {
        person.name = name.value; renderViz(); scheduleSave();
      });
      row.appendChild(name);

      row.appendChild(makeGenderToggle(person, function () { render(); scheduleSave(); }));

      if (opts.hasCarFlag) {
        row.appendChild(makeFlag("Has car", "flag-car", !!person.hasCar, function () {
          person.hasCar = !person.hasCar; render(); scheduleSave();
        }));
      }

      var del = el("button", "btn-ghost", "\u2715");
      del.title = "Remove";
      del.addEventListener("click", function () {
        list.splice(i, 1); render(); scheduleSave();
      });
      row.appendChild(del);
      container.appendChild(row);
    });
  }

  // ---------- RIGHT: visualization ----------
  function counterCard(num, label, color) {
    var c = el("div", "counter");
    c.style.setProperty("--c", color);
    c.appendChild(el("div", "num", String(num)));
    c.appendChild(el("div", "lbl", label));
    return c;
  }

  function renderCounters() {
    var totalCars = state.cars.length;
    var assigned = 0, freeSeats = 0, unconfInCars = 0;
    var male = 0, female = 0;
    var cMale = 0, cFemale = 0;
    function tallyGender(p) {
      if (!(p.name || "").trim()) return;
      if (p.gender === "M") male++;
      else if (p.gender === "F") female++;
    }
    function tallyConfirmed(p) {
      if (!(p.name || "").trim()) return;
      if (p.gender === "M") cMale++;
      else if (p.gender === "F") cFemale++;
    }
    state.cars.forEach(function (car) {
      var fp = filledPeople(car);
      assigned += fp.length;
      freeSeats += Math.max(0, CAR_CAPACITY - fp.length);
      fp.forEach(function (p) {
        if (p.confirmed === false) unconfInCars++;
        else tallyConfirmed(p);
        tallyGender(p);
      });
    });
    state.unconfirmed.forEach(tallyGender);
    state.needRide.forEach(tallyGender);
    state.selfArranged.forEach(function (p) {
      tallyGender(p); tallyConfirmed(p);
    });

    var notSure = state.unconfirmed.filter(function (p) {
      return (p.name || "").trim();
    }).length;
    var needRide = state.needRide.filter(function (p) {
      return (p.name || "").trim();
    }).length;
    var selfArranged = state.selfArranged.filter(function (p) {
      return (p.name || "").trim();
    }).length;

    counters.innerHTML = "";
    var confirmed = (assigned - unconfInCars) + selfArranged;
    counters.appendChild(counterCard(confirmed, "Confirmed", "#3f9d6d"));
    counters.appendChild(counterCard(totalCars, "Cars", "#d6638a"));
    counters.appendChild(counterCard(assigned, "People seated", "#caa45b"));
    counters.appendChild(counterCard(freeSeats, "Free seats", "#3f9d6d"));
    counters.appendChild(counterCard(notSure + unconfInCars, "Not sure", "#d99021"));
    counters.appendChild(counterCard(needRide, "Needs a ride", "#b34a70"));
    counters.appendChild(counterCard(selfArranged, "On their own", "#3f9d6d"));
    counters.appendChild(counterCard(male, "\u2642 Male", "#3f6fd6"));
    counters.appendChild(counterCard(female, "\u2640 Female", "#d14f86"));
    counters.appendChild(counterCard(cMale, "\u2642 Confirmed", "#2f5fc0"));
    counters.appendChild(counterCard(cFemale, "\u2640 Confirmed", "#b83d72"));
  }

  function renderCars() {
    carsViz.innerHTML = "";
    if (!state.cars.length) {
      carsViz.appendChild(el("div", "empty-note",
        "No cars yet \u2013 add one on the left."));
      return;
    }
    state.cars.forEach(function (car) {
      var fp = filledPeople(car);
      var card = el("div", "car-card");

      var head = el("div", "car-card-head");
      head.appendChild(el("span", "ico", "\uD83D\uDE97"));
      head.appendChild(el("span", "nm", car.name || "Unnamed car"));
      head.appendChild(el("span", "occ", fp.length + "/" + CAR_CAPACITY));
      card.appendChild(head);

      var seats = el("div", "seats");
      for (var i = 0; i < CAR_CAPACITY; i++) {
        var p = (car.people || [])[i];
        var hasName = p && (p.name || "").trim();
        if (hasName) {
          var unconf = p.confirmed === false;
          var s = el("div", "seat" + (p.driver ? " is-driver" : "") +
            (unconf ? " unconfirmed" : ""));
          s.appendChild(el("span", "av", initials(p.name)));
          s.appendChild(el("span", "who", p.name));
          var gs = genderSym(p);
          if (gs) s.appendChild(gs);
          if (p.driver) s.appendChild(el("span", "tag driver", "\uD83D\uDE97 Driver"));
          if (unconf) s.appendChild(el("span", "tag unsure", "\u26A0 not sure"));
          seats.appendChild(s);
        } else {
          var e = el("div", "seat empty");
          e.appendChild(el("span", "who", "Empty seat"));
          seats.appendChild(e);
        }
      }
      card.appendChild(seats);
      carsViz.appendChild(card);
    });
  }

  function renderPeopleColumn(container, list, kind) {
    container.className = "people-viz " + kind;
    container.innerHTML = "";
    var people = list.filter(function (p) { return (p.name || "").trim(); });
    if (!people.length) {
      container.appendChild(el("div", "empty-note", "Nobody here \uD83C\uDF89"));
      return;
    }
    people.forEach(function (p) {
      var chip = el("div", "pchip");
      chip.appendChild(el("span", "av", initials(p.name)));
      chip.appendChild(el("span", "who", p.name));
      var gs = genderSym(p);
      if (gs) chip.appendChild(gs);
      if (kind === "ride") {
        chip.appendChild(el("span", "tag " + (p.hasCar ? "car" : "unconf"),
          p.hasCar ? "has car" : "no car"));
      }
      container.appendChild(chip);
    });
  }

  function renderViz() {
    renderCounters();
    renderCars();
    var nc = state.unconfirmed.filter(function (p) { return (p.name || "").trim(); }).length;
    var nr = state.needRide.filter(function (p) { return (p.name || "").trim(); }).length;
    var sa = state.selfArranged.filter(function (p) { return (p.name || "").trim(); }).length;
    unconfirmedCount.textContent = nc;
    needRideCount.textContent = nr;
    selfArrangedCount.textContent = sa;
    renderPeopleColumn(unconfirmedViz, state.unconfirmed, "unconf");
    renderPeopleColumn(needRideViz, state.needRide, "ride");
    renderPeopleColumn(selfArrangedViz, state.selfArranged, "self");
  }

  function render() {
    renderCarEditors();
    renderSimpleList(unconfirmedEditor, state.unconfirmed, { hasCarFlag: false });
    renderSimpleList(needRideEditor, state.needRide, { hasCarFlag: true });
    renderSimpleList(selfArrangedEditor, state.selfArranged, { hasCarFlag: false });
    renderViz();
  }

  // ---------- buttons ----------
  $("addCarBtn").addEventListener("click", function () {
    state.cars.push({
      id: uid(),
      name: "Car " + (state.cars.length + 1),
      people: [{ name: "", driver: true, confirmed: true }]
    });
    render(); scheduleSave();
  });
  $("addUnconfirmedBtn").addEventListener("click", function () {
    state.unconfirmed.push({ name: "" }); render(); scheduleSave();
  });
  $("addNeedRideBtn").addEventListener("click", function () {
    state.needRide.push({ name: "", hasCar: false }); render(); scheduleSave();
  });
  $("addSelfArrangedBtn").addEventListener("click", function () {
    state.selfArranged.push({ name: "" }); render(); scheduleSave();
  });
  titleInput.addEventListener("input", function () {
    state.title = titleInput.value; scheduleSave();
  });
  $("exportPdfBtn").addEventListener("click", function () {
    window.print();
  });

  // ---------- boot ----------
  function normalize(data) {
    data = data || {};
    state.title = data.title || "Our Engagement \u2013 Carpool Plan";
    state.cars = Array.isArray(data.cars) ? data.cars : [];
    state.unconfirmed = Array.isArray(data.unconfirmed) ? data.unconfirmed : [];
    state.needRide = Array.isArray(data.needRide) ? data.needRide : [];
    state.selfArranged = Array.isArray(data.selfArranged) ? data.selfArranged : [];
    state.cars.forEach(function (c) {
      if (!c.id) c.id = uid();
      if (!Array.isArray(c.people)) c.people = [];
      c.people.forEach(function (p) {
        if (typeof p.confirmed === "undefined") p.confirmed = true;
        if (typeof p.driver === "undefined") p.driver = false;
      });
    });
  }

  fetch("/api/data")
    .then(function (r) { return r.json(); })
    .then(function (data) {
      normalize(data);
      titleInput.value = state.title;
      render();
      setStatus("", "Loaded");
    })
    .catch(function () {
      normalize({});
      titleInput.value = state.title;
      render();
      setStatus("error", "Could not load \u2013 starting fresh");
    });
})();
