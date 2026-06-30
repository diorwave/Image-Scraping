# Road Sign Image Collector

A human-in-the-loop web app for collecting English road-sign images (US & UK)
— search, preview, manual approval, local YOLO sign detection, red-box review,
OpenAI vision validation, final approval, 1024×1024 processing, and ZIP export.

**Every step requires an explicit user action.** Nothing moves from search to
AI validation or export automatically.

## Pipeline

```
search → preview → manual approval → local AI sign detection → red rectangle
  → box approval → OpenAI validation → final approval → 1024×1024 processing
  → download / export
```

| Status flow (Image.status) |
|---|
| `found` → `manually_approved` → `detection_pending/processing` → `detection_ready` → `bbox_approved` → `ai_pending/processing` → `ai_accepted`/`ai_rejected` → `final_approved` → `processing` → `processed` |
| terminal: `rejected`, `detection_failed`, `bbox_rejected`, `failed` |

## Stack

Next.js (App Router) · TypeScript · TailwindCSS · shadcn/ui · PostgreSQL ·
Prisma · Redis · BullMQ · Openverse API · SerpApi · OpenAI vision ·
Python YOLO detection worker · Sharp · Archiver · local filesystem storage.

**Image sources:** Openverse first (free), SerpApi only as fallback when
Openverse returns too few candidates. No DataForSEO, Wikimedia, Flickr, raw
Google scraping, Anthropic, or dataset import.

## Architecture

- **Next.js app** — UI + API routes (`src/app`). API routes are thin: they
  validate input, update Postgres, and enqueue BullMQ jobs.
- **Worker process** (`src/workers`, run with `npm run worker`) — consumes the
  `search`, `download`, `detection`, `ai`, `processing`, `export` queues. This
  is where source search, image download, OpenAI calls, Sharp processing, and
  ZIP building happen.
- **Python detection worker** (`python-worker/`) — FastAPI service exposing
  `POST /detect`; runs the YOLO model and returns one bounding box.
- **Storage** — `STORAGE_DIR` holds `originals/ thumbnails/ cropped/ processed/ exports/`.

## Setup

```bash
# 1. Infra
docker compose up -d            # Postgres + Redis

# 2. Env
cp .env.example .env            # fill in SERPAPI_API_KEY, OPENAI_API_KEY, etc.

# 3. App deps + DB schema + Prisma client
npm install
npm run prisma:push             # or prisma:migrate for migrations
npm run prisma:generate

# 4. Python detection worker (separate terminal)
cd python-worker
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --port 8008    # auto-downloads yolov8n.pt on first run

# 5. Run the app + the BullMQ worker (two terminals)
npm run dev                     # http://localhost:3000
npm run worker                  # background queue consumers
```

> For real road-sign detection accuracy, point `YOLO_MODEL` at a traffic-sign-
> trained YOLO model. The default `yolov8n.pt` is a generic COCO model.

## Pages

- **Dashboard** `/` — counts across every pipeline stage.
- **Search** `/search` — keyword, country (US/UK/Both), target count, job history.
- **Preview** `/preview` — found images grid; approve/reject (+ bulk).
- **Sign Detection** `/detection` — run YOLO, red-box overlay, approve/reject box, retry.
- **AI Analysis** `/ai-analysis` — run OpenAI validation on box-approved images.
- **Final Review** `/final-review` — AI results + cropped sign; final approve/reject.
- **Processed** `/processed` — 1024×1024 results; individual + ZIP downloads.

## Cost control

- Openverse (free) is exhausted before SerpApi is touched.
- Provider results are cached in Redis by query + country + provider (1h).
- OpenAI is called **only** after manual approval **and** box approval.
- Bounding boxes come from the local YOLO worker, not from a paid API.

## Environment variables

See [.env.example](.env.example): `DATABASE_URL`, `REDIS_URL`,
`OPENVERSE_CLIENT_ID/SECRET`, `SERPAPI_API_KEY`, `OPENAI_API_KEY`,
`OPENAI_VISION_MODEL`, `STORAGE_DIR`, `PYTHON_DETECTION_WORKER_URL`.
