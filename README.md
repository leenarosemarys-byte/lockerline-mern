# LockerLine

The parcel room of one apartment tower: 48 doors (20 small, 20 medium, 8 large). Couriers drop parcels, residents
collect them with a one-time code.

## Pickup codes

A drop answers with a six-digit code, once. The app stores only a **keyed SHA-256 (HMAC) of the code**, never the code
itself, and compares a presented code with `crypto.timingSafeEqual`, so how long the comparison takes gives nothing
away.

Why HMAC rather than bcrypt: a six-digit code has only a million values, so any plain hash of it can be reversed by
trying them all; the secret key (the `CODE_HASH_KEY` setting) is what makes the stored hash useless to someone who
reads the database. It is also fast and needs no extra library. Keep the real key out of the code and out of git.

## Running it

All you need is Docker. From this folder:

    docker compose build
    docker compose up -d

The wall then answers on port 8080, for example `http://localhost:8080/towers/A/doors`, and
`http://localhost:8080/healthz` says `{"status":"ok"}` once the database is reachable. The API docs are at
`http://localhost:8080/docs`.

- **The data** lives on the `mongo-data` volume, so `docker compose down` and `docker compose up -d` keep every
  parcel. (`docker compose down -v` would delete it.)
- **After a power cut or a reboot** both containers start again by themselves (`restart: unless-stopped`), as long as
  Docker itself starts with the machine: in Docker Desktop, turn on "Start Docker Desktop when you sign in".
- **Logs** go to stdout, one line per request and per event: `docker compose logs app`.

## Settings

Every setting is in `.env.example`. To change one, copy the file to `.env` (it stays out of git and out of the
image), change the line, and run `docker compose up -d` again. (`docker compose restart` would keep the old values.)

| Setting | Default | Meaning |
|---|---|---|
| `FREE_WINDOW_HOURS` | 48 | How long a pickup code stays valid after the drop |
| `CODE_HASH_KEY` | a development key | The secret behind the stored code hashes: set your own |
| `MONGODB_URI` | the `mongo` service | Where the data lives |
| `SEED_DIR` | `/app/seed` | The folder with `doors.csv` and `residents.csv` |
| `HOST`, `PORT` | `0.0.0.0`, `8080` | Where the app listens inside its container |

For example, a 24-hour window: put `FREE_WINDOW_HOURS=24` in `.env`, run `docker compose up -d`, and
`curl http://localhost:8080/settings` shows `"freeWindowHours":24`. No image is rebuilt.

## One parcel, from drop to collection

A courier drops a medium parcel for flat 302; the answer names the door and gives the one-time code:

    curl -X POST http://localhost:8080/drops -H "content-type: application/json" -d '{"sizeClass":"M","flat":"302"}'

    {"parcelId":"P001","door":"D21","sizeClass":"M","flat":"302","droppedAt":"2026-09-25T13:10:00Z","code":"482913","expiresAt":"2026-09-27T13:10:00Z"}

The wall now shows D21 holding:

    curl "http://localhost:8080/towers/A/doors?state=holding"

The times and the code are different on every real run: a reader uses their own code in the next curl.

The resident keys the code (use the one the drop gave you); the door opens and the dwell is stamped:

    curl -X POST http://localhost:8080/pickups -H "content-type: application/json" -d '{"code":"482913"}'

    {"parcelId":"P001","door":"D21","openedAt":"2026-09-25T15:40:00Z","dwellSeconds":9000}

13:10 to 15:40 is 2½ hours: `9000` seconds of dwell.

The parcel's history, oldest first:

    curl http://localhost:8080/parcels/P001

<!-- learntube:start -->
---

[![tests](https://github.com/leenarosemarys-byte/lockerline-mern/actions/workflows/tests.yml/badge.svg)](https://github.com/leenarosemarys-byte/lockerline-mern/actions/workflows/tests.yml)

### Progress

- [x] Ticket 1 · Forty-eight doors, and a wall you can look at
- [x] Ticket 2 · A courier asks for a door
- [x] Ticket 3 · The code that dies at midnight
- [x] Ticket 4 · Three ways to say no
- [x] Ticket 5 · The door opens, and the clock stops
- [x] Ticket 6 · A notebook nobody can rewrite
- [x] Ticket 7 · One file becomes an app
- [x] Ticket 8 · The rule table, and then the rule changes
- [x] Ticket 9 · It runs on a machine that isn't yours
- [x] Ticket 10 · It survives being switched off

Built by LEENA ROSE MARY S on [LearnTube Guided Projects](https://guidedprojects.learntube.ai).
<!-- learntube:end -->
