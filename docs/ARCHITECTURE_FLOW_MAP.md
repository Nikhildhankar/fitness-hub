# Fitness Hub — System Flow & Architectural Map

This document maps the architectural topology, data boundaries, state machines, and end-to-end user flows across the **Fitness Hub** application.

---

## 1. High-Level System Architecture

```mermaid
graph TD
    subgraph Client ["Client (PWA — React 18 + Vite)"]
        UI["UI Layer (AppShell, Pages, Modals)"]
        AuthCtx["AuthContext (User, Consents, Active Injuries)"]
        OfflineSync["Offline Sync Engine (IndexedDB + UUIDv7)"]
        SafetyEval["Client Pure Safety Classifier (@fitness-hub/rules)"]
    end

    subgraph API ["Backend API (Node.js + Express)"]
        MW["Middleware (CSRF, Cookie Auth, Consent Check, Re-Auth)"]
        SafetyRouter["Free-Text Safety Router (Medical Emergency Interceptor)"]
        Crypto["Envelope Encryption (AES-256-GCM + Per-User DEKs)"]
        Routes["API Route Handlers (/injuries, /rehab, /sessions, /check-ins)"]
    end

    subgraph DataStore ["Data Storage & Isolation"]
        PG[("PostgreSQL 16 (Multi-Tenant with RLS)")]
        PrivateS3[("S3 Storage (Progress Photos — EXIF Stripped, 10m Signed URLs)")]
    end

    UI --> AuthCtx
    UI --> SafetyEval
    UI --> OfflineSync
    OfflineSync -->|Sync Queue| MW
    UI -->|Authenticated Fetch + X-CSRF-Token| MW
    MW --> SafetyRouter
    SafetyRouter --> Routes
    Routes --> Crypto
    Crypto --> PG
    Routes --> PrivateS3
```

---

## 2. Core Functional Flows

### Flow A: Injury Intake & Automatic Exercise Steering

When an athlete logs an injury or joint sore spot, the system immediately propagates safety constraints everywhere without clinician overhead or manual workout rebuilds.

```mermaid
sequenceDiagram
    autonumber
    actor User as Athlete
    participant UI as Injury Intake Modal
    participant Engine as @fitness-hub/rules
    participant API as /api/v1/injuries
    participant DB as Postgres (injuries)
    participant Workouts as Today Workout / Library

    User->>UI: Reports sore area (e.g. knee_r, pain: 4/10)
    UI->>API: POST /api/v1/injuries (encrypted notes with user DEK)
    API->>DB: INSERT into injuries (user_id = session.user_id)
    DB-->>API: 201 Created
    API-->>UI: Injury Record Created
    UI->>User: Toast notification & AuthContext updated
    Workouts->>Engine: classify(exercise, activeInjuries)
    Note over Engine: Pure zero-I/O rule evaluation
    alt Contraindicated Movement
        Engine-->>Workouts: Status = SKIP (e.g. Walking Lunges)
    else Modifiable Movement
        Engine-->>Workouts: Status = MODIFY (e.g. Box Squat to 90°)
    else Cleared Movement
        Engine-->>Workouts: Status = ALLOW (e.g. Bench Press)
    end
    Workouts->>User: Displays colored safety badges & auto-substitutions
```

---

### Flow B: Physio Rehab & Clinician Protocol Inviolability

Athletes can follow phase progressions based on published research or attach an inviolable protocol from their personal clinician. Note: Clinician protocols can never override red-flag screening, emergency pain stop, or safety blocks.

```mermaid
stateDiagram-v2
    [*] --> Phase1_Protect: Initial Soreness / Prescription Added

    state Phase1_Protect {
        [*] --> Isometrics: Tissue calming & unloading
        Isometrics --> ThresholdCheck1: Pain <= 2/10
    }

    Phase1_Protect --> Phase2_Mobilise: User confirms graduation criteria

    state Phase2_Mobilise {
        [*] --> ActiveROM: Controlled ROM & motor control
        ActiveROM --> ThresholdCheck2: Pain <= 3/10
    }

    Phase2_Mobilise --> Phase3_Strengthen: Criteria Met + Athlete Self-Report

    state Phase3_Strengthen {
        [*] --> ProgressiveLoading: Slow eccentric & dynamic loading
        ProgressiveLoading --> ThresholdCheck3: Pain <= 3/10
    }

    Phase3_Strengthen --> Phase4_Return: Functional Return Ladder Completed

    state Phase4_Return {
        [*] --> ReturnToSport: Multi-directional speed & full loading
    }

    Phase2_Mobilise --> Phase1_Protect: Flare-Up Triggered or Pain > Stop Threshold
    Phase3_Strengthen --> Phase2_Mobilise: Flare-Up Triggered or Pain > Stop Threshold
```

#### Protocol Priority Hierarchy:

1. **User-Entered Clinician Prescription** (`source: 'clinician'`): Read-only, stored encrypted with user DEK. Cannot override red-flag screening or safety blocks.
2. **Library Templates Based on Published Research** (`source: 'app_protocol'`): Progressions based on published research (e.g. Malliaras et al. for patellar tendon, McGill for lumbar spine) requiring named physiotherapist sign-off.

---

### Flow C: Workout Execution & Offline Resilient Sync (IndexedDB)

Workouts function seamlessly offline. Sets and exercises log to IndexedDB with RFC 9562 UUIDv7 identifiers and sync automatically when internet connectivity restores.

```mermaid
sequenceDiagram
    autonumber
    actor Athlete
    participant App as TodayWorkoutView
    participant IDB as IndexedDB (fh-{userId})
    participant Sync as Sync Engine
    participant API as /api/v1/sessions

    Athlete->>App: Logs Set (Weight, Reps, RPE)
    App->>IDB: Write to sets_cache & sync_queue (UUIDv7 clientId)
    App->>Athlete: Instant UI checkmark (0ms optimistic latency)

    alt Online
        Sync->>IDB: Read pending tasks from sync_queue
        Sync->>API: POST /api/v1/sessions/:id/sets (Idempotent by clientId)
        API-->>Sync: 201 Created (Set confirmed on server)
        Sync->>IDB: Remove task from sync_queue
    else Offline
        Sync->>Sync: Listen for 'online' event / exponential backoff
        Note over IDB: Retains sets safely in local store
    end
```

---

### Flow D: Weekly Check-In & Mindset Mode Guard

```mermaid
graph LR
    subgraph Input ["Sunday Check-In (90 Seconds)"]
        W["Scale Weight (Optional)"]
        P["Pain Rating (0–10)"]
        E["Energy Level (1–5)"]
        Photos["Private Photos (Stripped EXIF)"]
    end

    subgraph PrivacyFilter ["Display & Privacy Engine"]
        MM{"Mindset Mode Active?"}
        Hide["Numbers Hidden: Scale weight & measurements masked"]
        Show["Standard View: Weight average & metrics displayed"]
    end

    subgraph Storage ["Encrypted Ledger"]
        Ledger[("PostgreSQL check_ins (User Encrypted)")]
        S3Bucket[("Private S3 (10m Pre-signed URLs)")]
    end

    Input --> MM
    MM -- Yes --> Hide
    MM -- No --> Show
    Input --> Ledger
    Photos --> S3Bucket
```

---

## 3. Navigation & Screen Topology

```mermaid
graph TD
    AppShell["AppShell Layout (Header, Desktop Nav, Mobile Drawer, Toast)"]

    AppShell --> Today["/today — Today's Workout & Fast Set Logger"]
    AppShell --> Plan["/workouts — Workout Generator, Routines & Custom Builder"]
    AppShell --> History["/history — Workout Ledger, Calendar View & Exercise Tracker"]
    AppShell --> Injuries["/injuries — Injury Profile, Sore Spot Log & Physio Bridge"]
    AppShell --> Rehab["/rehab — Phased Physio Progression, Ladder & Flare-Up Triage"]
    AppShell --> CheckIns["/check-ins — Weekly Body Metrics, Readiness & Trends"]
    AppShell --> Progress["/progress — Private Photo Timeline & Side-by-Side Compare"]
    AppShell --> Library["/library — 150+ Exercise Directory & Clinical Safety Rules"]
    AppShell --> Settings["/settings — Athlete Profile, 2FA, DPDP Consents, Export & Delete"]
```

---

## 4. Security & Privacy Guarantees

| Boundary                   | Enforcement Mechanism                                                                                                 | Failure Behavior                                                                   |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| **Authentication**         | Argon2id password hash, signed session cookies, TOTP 2FA.                                                             | 401 Unauthorized with automatic redirect to `/login`.                              |
| **CSRF Defense**           | `X-CSRF-Token` header validation on all state-changing verbs (`POST`, `PUT`, `PATCH`, `DELETE`) with Origin checking. | 403 Forbidden with client auto-refresh. Pre-flight double-submit on auth routes.   |
| **Data Isolation**         | Explicit `WHERE user_id = req.user.id` on every query + PostgreSQL Row-Level Security (RLS).                          | 404 Not Found on foreign resource access (no leaking of resource existence).       |
| **Health Data Encryption** | AES-256-GCM envelope encryption per user with wrapped DEKs (`user-keys.js`).                                          | Encrypted blobs unreadable without user master credentials.                        |
| **Progress Photos**        | Sharp EXIF/GPS stripping, stored in private S3 buckets, presigned URLs expiring in 10 minutes.                        | Zero public access, zero biometric or model training exposure.                     |
| **Safety Interception**    | Pure deterministic zero-I/O regex pipeline (`safety-router.js`) for free-text notes.                                  | 100% hard refusal of acute medical emergencies and out-of-scope nutrition queries. |
