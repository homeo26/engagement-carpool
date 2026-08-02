# 💍 Engagement Carpool Organizer

A tiny local web app for planning **who rides in which car** to an event when
the venue is far and people are coordinating lifts. I built it to organize
transport for my own engagement — assigning guests to cars, tracking who's
confirmed, who still needs a ride, and who's coming on their own.

Everything runs on your machine. State is stored in a human-readable
`data.yaml` file and **auto-saves** on every edit — no database, no accounts,
no cloud.

---

## Features

- **Split layout** — editors on the left, a live visualization on the right.
- **Cars** — each car seats up to 5, with the first person marked as the
  **driver** 🚗. Assign passengers and see seats fill up in real time.
- **Four people groups**, each with its own live counter:
  - 🚗 **Cars** — people assigned to a ride.
  - ❓ **Not sure** — people you're not yet confident will come.
  - 🙋 **Needs a ride** — confirmed guests with no car yet (with a *has car / no
    car* flag).
  - ✅ **Coming on their own** — guests who will definitely come and arrange
    their own transport.
- **Per-person "Not sure" flag** ⚠ — mark someone inside a car as unconfirmed
  without removing them.
- **Gender** ♂/♀ per person, with headline metrics:
  - **Confirmed** total (excludes *not sure* and *needs a ride*).
  - **♂ / ♀ Male / Female** (everyone) and **♂ / ♀ Confirmed** breakdowns.
- **YAML auto-save** — every change is written to `data.yaml` (debounced),
  with a "Saved ✓" status indicator. You can also hand-edit the file and
  reload.
- **Export to PDF** — one click opens the print dialog with a print-tuned
  layout (visualization only) so you can *Save as PDF* and share it.
- **Fully offline** — binds to `localhost` only; nothing leaves your machine.

## Tech stack

- **Backend:** Python 3 standard library HTTP server (`http.server`) +
  [PyYAML](https://pyyaml.org/) for reading/writing `data.yaml`.
- **Frontend:** plain HTML, CSS, and vanilla JavaScript — no build step, no
  frameworks, no npm.

## Requirements

- Python 3.8+
- PyYAML

```bash
python3 -m pip install --user pyyaml
```

## Run

```bash
git clone https://github.com/homeo26/engagement-carpool.git
cd engagement-carpool
python3 server.py
```

Then open <http://localhost:8000> in your browser.

On first run the app seeds `data.yaml` from `data.example.yaml` (sample
fictional guests) so you have something to look at. Edit freely — your changes
save automatically.

To use a different port:

```bash
PORT=9000 python3 server.py
```

## How the data works

- All state lives in **`data.yaml`** next to `server.py`.
- The browser talks to two endpoints:
  - `GET /api/data` — load current state.
  - `POST /api/data` — save state (called automatically after each edit).
- Writes are atomic (written to a temp file, then renamed) so the file is never
  left half-written.
- **Your real `data.yaml` is git-ignored** — it holds actual guest names and is
  never committed. The repo ships `data.example.yaml` instead.

Example shape:

```yaml
title: Our Engagement – Carpool Plan
cars:
  - id: car1
    name: Car 1
    people:
      - name: Sam Rivera
        driver: true
        confirmed: true      # false = "not sure" ⚠
        gender: M            # M | F | omitted
unconfirmed: []              # "Not sure" pool
needRide: []                 # "Needs a ride" pool (people may have hasCar: true)
selfArranged: []             # "Coming on their own"
```

## Project structure

```
engagement-carpool/
├── server.py            # local HTTP server + YAML persistence
├── index.html           # page structure (split layout)
├── style.css            # styling + print/PDF stylesheet
├── app.js               # state, editors, visualization, auto-save
├── data.example.yaml    # sample data (seeds data.yaml on first run)
├── data.yaml            # your live data (git-ignored)
└── README.md
```

## Notes & limitations

- Designed for **local, single-user** use. There's no authentication because it
  only listens on `localhost` — don't expose it to a network as-is.
- For a shareable snapshot, use **Export PDF** rather than sending the raw file.
- Back up your list anytime by copying `data.yaml` somewhere safe.

## License

MIT — see [LICENSE](LICENSE).
