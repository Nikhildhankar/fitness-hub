-- Fitness Hub: PostgreSQL 16 schema (source of truth for migration 001)
-- Conventions:
--   * UUID primary keys. Client-generated ids use UUIDv7 and are stored in client_id where noted.
--   * Sensitive free text is application-encrypted: columns named *_enc hold an AES-256-GCM envelope
--     (nonce and key id are stored inside the envelope bytes by the application).
--   * Every user-owned table has user_id and row-level security forced on.
--   * No nutrition tables exist by design.

CREATE EXTENSION IF NOT EXISTS citext;

-- Roles (created idempotently; passwords are set by deployment tooling, never here)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app') THEN CREATE ROLE app NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'readonly_ai') THEN CREATE ROLE readonly_ai NOLOGIN; END IF;
END $$;

-- Helper used by row-level security policies. The API sets it per request: SET LOCAL app.user_id = '<uuid>'.
CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$ SELECT NULLIF(current_setting('app.user_id', true), '')::uuid $$;

-- ---------- Enumerated types ----------
CREATE TYPE user_role        AS ENUM ('user', 'reviewer', 'editor', 'admin');
CREATE TYPE content_status   AS ENUM ('draft', 'in_review', 'published', 'retired');
CREATE TYPE body_region      AS ENUM ('neck','upper_back','lower_back','shoulder_l','shoulder_r','elbow_l','elbow_r',
  'wrist_hand_l','wrist_hand_r','chest','core','hip_l','hip_r','knee_l','knee_r','ankle_foot_l','ankle_foot_r');
CREATE TYPE rule_action      AS ENUM ('block', 'modify', 'warn', 'allow');
CREATE TYPE severity_band    AS ENUM ('mild', 'moderate', 'high');
CREATE TYPE injury_status    AS ENUM ('active', 'recovering', 'resolved');
CREATE TYPE consent_type     AS ENUM ('health_data', 'photos', 'ai_coach', 'ai_context_workouts', 'ai_context_measurements',
  'ai_context_readiness', 'ai_context_health_profile', 'ai_context_injuries', 'media_upload', 'reminders', 'analytics');
CREATE TYPE token_purpose    AS ENUM ('verify_email', 'reset_password', 'change_email');
CREATE TYPE media_kind       AS ENUM ('exercise_image', 'exercise_video', 'custom_image', 'custom_video', 'progress_photo');
CREATE TYPE media_status     AS ENUM ('pending', 'ready', 'rejected', 'deleted');
CREATE TYPE photo_angle      AS ENUM ('front', 'side', 'back');
CREATE TYPE plan_source      AS ENUM ('app_protocol', 'clinician');
CREATE TYPE rehab_state      AS ENUM ('not_started', 'phase_1', 'phase_2', 'phase_3', 'return', 'completed', 'paused', 'needs_review');
CREATE TYPE session_status   AS ENUM ('in_progress', 'paused', 'finished', 'abandoned');
CREATE TYPE job_status       AS ENUM ('queued', 'running', 'done', 'failed', 'expired');
CREATE TYPE job_kind         AS ENUM ('export', 'deletion', 'physio_report');
CREATE TYPE urgency_level    AS ENUM ('emergency', 'same_day', 'soon');

-- ---------- Accounts, auth, consent, audit ----------
CREATE TABLE users (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 citext NOT NULL UNIQUE,
  email_verified_at     timestamptz,
  password_hash         text NOT NULL,                -- argon2id
  display_name          text,
  dob_enc               bytea NOT NULL,               -- encrypted date of birth, used only for the age gate
  timezone              text NOT NULL DEFAULT 'Asia/Kolkata',
  locale                text NOT NULL DEFAULT 'en',
  week_starts_on        smallint NOT NULL DEFAULT 1 CHECK (week_starts_on BETWEEN 0 AND 6),
  goal                  text,
  experience            text CHECK (experience IN ('beginner','intermediate','advanced')),
  equipment             text[] NOT NULL DEFAULT '{}',
  max_sessions_per_week smallint CHECK (max_sessions_per_week BETWEEN 1 AND 14),
  mindset_mode          boolean NOT NULL DEFAULT false,
  role                  user_role NOT NULL DEFAULT 'user',
  profile_version       integer NOT NULL DEFAULT 1,
  totp_secret_enc       bytea,
  totp_enabled          boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  deletion_requested_at timestamptz,                  -- start of the 7-day grace window
  deleted_at            timestamptz
);

CREATE TABLE user_data_keys (                          -- per-user data key, wrapped by KMS; destroying a row crypto-shreds the user
  user_id     uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  key_id      text NOT NULL,
  wrapped_key bytea NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  rotated_at  timestamptz
);

CREATE TABLE auth_sessions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    bytea NOT NULL UNIQUE,                -- hash of the cookie value; the value itself is never stored
  csrf_hash     bytea NOT NULL,
  user_agent    text,
  ip_hash       bytea,
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  expires_at    timestamptz NOT NULL,
  revoked_at    timestamptz,
  reauth_at     timestamptz
);
CREATE INDEX ON auth_sessions (user_id, revoked_at);

CREATE TABLE auth_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     token_purpose NOT NULL,
  token_hash  bytea NOT NULL UNIQUE,
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz
);

CREATE TABLE recovery_codes (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash bytea NOT NULL,
  used_at   timestamptz
);

CREATE TABLE consent_ledger (                          -- append-only
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type         consent_type NOT NULL,
  version      text NOT NULL,
  granted      boolean NOT NULL,
  at           timestamptz NOT NULL DEFAULT now(),
  ip_hash      bytea
);
CREATE INDEX ON consent_ledger (user_id, type, at DESC);

CREATE TABLE audit_log (                               -- append-only, hash-chained
  id          bigserial PRIMARY KEY,
  at          timestamptz NOT NULL DEFAULT now(),
  actor_id    uuid,                                    -- null for system
  actor_kind  text NOT NULL CHECK (actor_kind IN ('user','staff','service')),
  action      text NOT NULL,                           -- e.g. injury.read, export.created, protocol.published
  subject_user uuid,
  object_type text,
  object_id   text,
  prev_hash   bytea,
  hash        bytea NOT NULL
);
CREATE INDEX ON audit_log (subject_user, at DESC);

CREATE TABLE idempotency_keys (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key         uuid NOT NULL,
  method      text NOT NULL,
  path        text NOT NULL,
  response_status smallint,
  response_body   jsonb,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, key)
);

CREATE TABLE user_onboarding (
  user_id      uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  current_step smallint NOT NULL DEFAULT 1,
  step_data    jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- ---------- Reviewers and media ----------
CREATE TABLE reviewers (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  credential    text NOT NULL,
  registration_no text,
  scope         text[] NOT NULL DEFAULT '{}',
  active        boolean NOT NULL DEFAULT true
);

CREATE TABLE media_asset (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid REFERENCES users(id) ON DELETE CASCADE,   -- null for library media
  kind          media_kind NOT NULL,
  status        media_status NOT NULL DEFAULT 'pending',
  object_key    text NOT NULL UNIQUE,
  content_type  text NOT NULL,
  bytes         integer NOT NULL CHECK (bytes > 0),
  width         integer,
  height        integer,
  duration_s    integer,
  licence       text,                                        -- required for library media
  source        text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (owner_id IS NOT NULL OR licence IS NOT NULL)
);
CREATE INDEX ON media_asset (owner_id, kind);

-- ---------- Exercise library and tagging ----------
CREATE TABLE exercises (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug           text NOT NULL UNIQUE,
  name           text NOT NULL,
  difficulty     smallint NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
  equipment      text[] NOT NULL DEFAULT '{}',
  places         text[] NOT NULL DEFAULT '{}',               -- home, gym, office, outdoor
  movement_pattern text NOT NULL,                            -- push, pull, squat, hinge, carry, core, mobility, stretch, cardio
  primary_muscles   text[] NOT NULL,
  secondary_muscles text[] NOT NULL DEFAULT '{}',
  steps          jsonb NOT NULL,                             -- ordered instructions
  mistakes       jsonb NOT NULL,                             -- at least 3
  cues           jsonb NOT NULL,
  tempo          text,
  default_prescription jsonb,                                -- sets, reps, time, rest
  is_loaded      boolean NOT NULL DEFAULT false,             -- drives the warm-up reminder
  status         content_status NOT NULL DEFAULT 'draft',
  reviewer_id    uuid REFERENCES reviewers(id),
  reviewed_on    date,
  version        integer NOT NULL DEFAULT 1,
  content_hash   bytea,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'published' OR (reviewer_id IS NOT NULL AND reviewed_on IS NOT NULL))
);
CREATE INDEX ON exercises USING gin (equipment);
CREATE INDEX ON exercises USING gin (primary_muscles);
CREATE INDEX ON exercises (status, movement_pattern, difficulty);

CREATE TABLE exercise_alias (
  exercise_id uuid NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  alias       text NOT NULL,
  locale      text NOT NULL DEFAULT 'en',
  PRIMARY KEY (exercise_id, alias, locale)
);

CREATE TABLE exercise_tag (                                 -- body regions loaded and stress tags (see docs/SAFETY_RULES.md)
  exercise_id uuid NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  region      body_region,
  region_role text CHECK (region_role IN ('primary','secondary')),
  stress_tag  text,
  CHECK ((region IS NOT NULL) <> (stress_tag IS NOT NULL)),
  CHECK (region IS NULL OR region_role IS NOT NULL)
);
CREATE INDEX ON exercise_tag (exercise_id);
CREATE INDEX ON exercise_tag (region);
CREATE INDEX ON exercise_tag (stress_tag);

CREATE TABLE exercise_media (
  exercise_id uuid NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
  media_id    uuid NOT NULL REFERENCES media_asset(id),
  position    smallint NOT NULL DEFAULT 0,
  PRIMARY KEY (exercise_id, media_id)
);

CREATE TABLE custom_exercises (                              -- always unverified, never used by AI, substitution or rehab
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   uuid,
  name        text NOT NULL,
  equipment   text[] NOT NULL DEFAULT '{}',
  muscles     text[] NOT NULL DEFAULT '{}',
  movement_pattern text,
  notes       text,
  media_id    uuid REFERENCES media_asset(id),
  based_on_exercise_id uuid REFERENCES exercises(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);

-- ---------- Injuries and injury rules ----------
CREATE TABLE injuries (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  area               body_region NOT NULL,
  side               text NOT NULL DEFAULT 'na' CHECK (side IN ('left','right','both','na')),
  onset_on           date,
  cause_enc          bytea,
  severity           smallint NOT NULL CHECK (severity BETWEEN 0 AND 10),
  diagnosis_enc      bytea,
  clinician_confirmed boolean NOT NULL DEFAULT false,
  notes_enc          bytea,
  status             injury_status NOT NULL DEFAULT 'active',
  resolved_on        date,
  last_reviewed_at   timestamptz NOT NULL DEFAULT now(),     -- drives the 4-week stale check
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON injuries (user_id, status);

CREATE TABLE injury_update (                                 -- append-only
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  injury_id   uuid NOT NULL REFERENCES injuries(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL DEFAULT now(),
  severity    smallint CHECK (severity BETWEEN 0 AND 10),
  status      injury_status,
  note_enc    bytea
);
CREATE INDEX ON injury_update (injury_id, at DESC);

CREATE TABLE health_profile (
  user_id     uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  conditions_enc bytea,                                      -- encrypted JSON: items with self_reported or clinician_confirmed
  surgeries_enc  bytea,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE injury_rule (                                   -- clinical content owned by reviewers; empty until supplied
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  injury_area         body_region NOT NULL,
  severity_band       severity_band,
  requires_confirmed  boolean NOT NULL DEFAULT false,
  match_region        body_region,
  match_stress_tag    text,
  match_exercise_id   uuid REFERENCES exercises(id),
  action              rule_action NOT NULL,
  modify_to_exercise_id uuid REFERENCES exercises(id),
  modify_note         text,
  reason_user         text NOT NULL,
  applies_when_resolved boolean NOT NULL DEFAULT false,
  status              content_status NOT NULL DEFAULT 'draft',
  reviewer_id         uuid REFERENCES reviewers(id),
  source              text,
  reviewed_on         date,
  version             integer NOT NULL DEFAULT 1,
  CHECK (match_region IS NOT NULL OR match_stress_tag IS NOT NULL OR match_exercise_id IS NOT NULL),
  CHECK (status <> 'published' OR (reviewer_id IS NOT NULL AND source IS NOT NULL AND reviewed_on IS NOT NULL))
);
CREATE INDEX ON injury_rule (injury_area, status);

-- ---------- Plans, programs, sessions ----------
CREATE TABLE workout_plans (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   uuid,
  name        text NOT NULL,
  is_template boolean NOT NULL DEFAULT false,
  origin      text NOT NULL DEFAULT 'manual' CHECK (origin IN ('manual','time_box','program','coach')),
  profile_version integer NOT NULL DEFAULT 1,
  rule_version    text NOT NULL DEFAULT '1.0',
  content_version text NOT NULL DEFAULT '1.0',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);

CREATE TABLE plan_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id       uuid NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  section       text NOT NULL CHECK (section IN ('warmup','main','cooldown','prehab')),
  position      integer NOT NULL,
  exercise_id   uuid REFERENCES exercises(id),
  custom_exercise_id uuid REFERENCES custom_exercises(id),
  prescription  jsonb NOT NULL,                              -- sets, reps or duration, rest, intensity
  blocked_reason text,                                       -- set when an injury rule blocks a saved item
  CHECK ((exercise_id IS NOT NULL) <> (custom_exercise_id IS NOT NULL))
);
CREATE INDEX ON plan_items (plan_id, section, position);

CREATE TABLE plan_schedule (
  user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  weekday   smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  plan_id   uuid NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, weekday, plan_id)
);

CREATE TABLE programs (                                      -- library programs (content)
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  name        text NOT NULL,
  weeks       smallint NOT NULL CHECK (weeks BETWEEN 1 AND 24),
  equipment   text[] NOT NULL DEFAULT '{}',
  level       text NOT NULL,
  definition  jsonb NOT NULL,                                -- weeks, days, items referencing exercise ids
  status      content_status NOT NULL DEFAULT 'draft'
);

CREATE TABLE user_programs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  program_id  uuid NOT NULL REFERENCES programs(id),
  personal_definition jsonb,                                 -- editable copy
  started_on  date NOT NULL,
  current_week smallint NOT NULL DEFAULT 1,
  paused      boolean NOT NULL DEFAULT false
);

CREATE TABLE workout_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   uuid NOT NULL,
  plan_id     uuid REFERENCES workout_plans(id) ON DELETE SET NULL,
  status      session_status NOT NULL DEFAULT 'in_progress',
  started_at  timestamptz NOT NULL,
  finished_at timestamptz,
  local_date  date NOT NULL,                                 -- the day the session started in the user's time zone
  perceived_effort smallint CHECK (perceived_effort BETWEEN 1 AND 10),
  notes_enc   bytea,
  plan_snapshot jsonb,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);
CREATE INDEX ON workout_sessions (user_id, started_at DESC);

CREATE TABLE exercise_sets (                                 -- append-only from the client; deletions are tombstones
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   uuid NOT NULL,
  session_id  uuid NOT NULL REFERENCES workout_sessions(id) ON DELETE CASCADE,
  exercise_id uuid REFERENCES exercises(id),
  custom_exercise_id uuid REFERENCES custom_exercises(id),
  set_index   smallint NOT NULL,
  reps        smallint CHECK (reps >= 0),
  weight_kg   numeric(6,2) CHECK (weight_kg >= 0),
  duration_s  integer CHECK (duration_s >= 0),
  rpe         numeric(3,1) CHECK (rpe BETWEEN 1 AND 10),
  is_warmup   boolean NOT NULL DEFAULT false,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id),
  CHECK ((exercise_id IS NOT NULL) <> (custom_exercise_id IS NOT NULL))
);
CREATE INDEX ON exercise_sets (session_id, set_index);
CREATE INDEX ON exercise_sets (user_id, exercise_id, created_at DESC);

CREATE TABLE pain_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   uuid,
  session_id  uuid REFERENCES workout_sessions(id) ON DELETE SET NULL,
  exercise_id uuid REFERENCES exercises(id),
  injury_id   uuid REFERENCES injuries(id) ON DELETE SET NULL,
  at          timestamptz NOT NULL DEFAULT now(),
  kind        text NOT NULL CHECK (kind IN ('pain_button','check_in_before','check_in_after','flare_up')),
  pain_0_10   smallint NOT NULL CHECK (pain_0_10 BETWEEN 0 AND 10),
  region      body_region,
  sensation   text[],                                        -- chosen from a fixed list in the UI
  guidance_shown text,                                       -- stop | modify | see_clinician
  note_enc    bytea,
  UNIQUE (user_id, client_id)
);
CREATE INDEX ON pain_events (user_id, at DESC);

-- ---------- Progress ----------
CREATE TABLE check_ins (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week_start  date NOT NULL,
  weight_kg_enc bytea,
  measurements_enc bytea,                                    -- JSON: waist, chest, hip, arm, thigh (cm)
  energy      smallint CHECK (energy BETWEEN 1 AND 5),
  pain_0_10   smallint CHECK (pain_0_10 BETWEEN 0 AND 10),
  injury_status_enc bytea,
  note_enc    bytea,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start)
);

CREATE TABLE progress_photos (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  check_in_id uuid REFERENCES check_ins(id) ON DELETE CASCADE,
  media_id    uuid NOT NULL REFERENCES media_asset(id),
  week_start  date NOT NULL,
  angle       photo_angle NOT NULL,
  note_enc    bytea,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start, angle)
);

CREATE TABLE readiness_entries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  on_date     date NOT NULL,
  sleep       smallint NOT NULL CHECK (sleep BETWEEN 1 AND 5),
  soreness    smallint NOT NULL CHECK (soreness BETWEEN 1 AND 5),
  energy      smallint NOT NULL CHECK (energy BETWEEN 1 AND 5),
  UNIQUE (user_id, on_date)
);

-- ---------- Rehab content (owned by reviewers) and user rehab state ----------
CREATE TABLE rehab_protocols (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  area        body_region NOT NULL,
  title       text NOT NULL,
  audience    text NOT NULL,
  exclusions  jsonb NOT NULL,
  red_flags   jsonb NOT NULL,
  source      text,
  reviewer_id uuid REFERENCES reviewers(id),
  reviewed_on date,
  status      content_status NOT NULL DEFAULT 'draft',
  version     integer NOT NULL DEFAULT 1,
  content_hash bytea,
  CHECK (status <> 'published' OR (reviewer_id IS NOT NULL AND source IS NOT NULL AND reviewed_on IS NOT NULL))
);

CREATE TABLE rehab_phases (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocol_id  uuid NOT NULL REFERENCES rehab_protocols(id) ON DELETE CASCADE,
  position     smallint NOT NULL,                            -- 1,2,3 then return
  name         text NOT NULL,
  goals        jsonb NOT NULL,
  frequency    text NOT NULL,
  stop_threshold jsonb NOT NULL,
  graduation_criteria jsonb NOT NULL,                        -- typed criteria, see docs/SAFETY_RULES.md
  UNIQUE (protocol_id, position)
);

CREATE TABLE rehab_exercises (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phase_id      uuid NOT NULL REFERENCES rehab_phases(id) ON DELETE CASCADE,
  exercise_id   uuid NOT NULL REFERENCES exercises(id),
  position      smallint NOT NULL,
  dose          jsonb NOT NULL,                              -- sets, reps, hold_s, rest_s
  cues          jsonb NOT NULL,
  stop_rules    jsonb NOT NULL,
  easier_exercise_id uuid REFERENCES exercises(id),
  harder_exercise_id uuid REFERENCES exercises(id),
  kind          text NOT NULL CHECK (kind IN ('rehab','stretch','mobility','prehab'))
);
CREATE INDEX ON rehab_exercises (phase_id, position);

CREATE TABLE user_rehab_plans (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  injury_id   uuid NOT NULL REFERENCES injuries(id) ON DELETE CASCADE,
  source      plan_source NOT NULL,
  protocol_id uuid REFERENCES rehab_protocols(id),
  clinician_protocol_enc bytea,                              -- user-entered protocol, stored as given
  clinician_name_enc bytea,
  state       rehab_state NOT NULL DEFAULT 'not_started',
  current_phase_id uuid REFERENCES rehab_phases(id),
  phase_started_on date,
  started_on  date NOT NULL DEFAULT current_date,
  CHECK ((source = 'app_protocol' AND protocol_id IS NOT NULL) OR (source = 'clinician'))
);
CREATE INDEX ON user_rehab_plans (user_id, state);

CREATE TABLE return_stages (                                 -- entered by the user or clinician; never created by the AI
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rehab_plan_id uuid NOT NULL REFERENCES user_rehab_plans(id) ON DELETE CASCADE,
  position    smallint NOT NULL,
  name        text NOT NULL,
  criteria_enc bytea NOT NULL,
  entered_by  text NOT NULL CHECK (entered_by IN ('user','clinician_via_user')),
  confirmed_at timestamptz
);

CREATE TABLE rehab_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id   uuid,
  rehab_plan_id uuid NOT NULL REFERENCES user_rehab_plans(id) ON DELETE CASCADE,
  phase_id    uuid REFERENCES rehab_phases(id),
  on_date     date NOT NULL,
  completed_items jsonb NOT NULL,
  pain_before smallint CHECK (pain_before BETWEEN 0 AND 10),
  pain_after  smallint CHECK (pain_after BETWEEN 0 AND 10),
  note_enc    bytea,
  UNIQUE (user_id, client_id)
);
CREATE INDEX ON rehab_logs (rehab_plan_id, on_date DESC);

CREATE TABLE flare_ups (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  injury_id   uuid REFERENCES injuries(id) ON DELETE SET NULL,
  rehab_plan_id uuid REFERENCES user_rehab_plans(id) ON DELETE SET NULL,
  at          timestamptz NOT NULL DEFAULT now(),
  suspected_triggers text[],                                 -- from a fixed list: exercise, load, sleep, stress, other
  trigger_exercise_id uuid REFERENCES exercises(id),
  step_back_from uuid REFERENCES rehab_phases(id),
  step_back_to uuid REFERENCES rehab_phases(id),
  note_enc    bytea
);

CREATE TABLE red_flag_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  area        body_region,                                   -- null means general
  trigger_phrases text[] NOT NULL,
  questions   jsonb,
  urgency     urgency_level NOT NULL,
  user_text   text NOT NULL,
  reviewer_id uuid REFERENCES reviewers(id),
  reviewed_on date,
  status      content_status NOT NULL DEFAULT 'draft',
  CHECK (status <> 'published' OR (reviewer_id IS NOT NULL AND reviewed_on IS NOT NULL))
);

CREATE TABLE safety_event (                                  -- append-only; no free text from the user
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at          timestamptz NOT NULL DEFAULT now(),
  source      text NOT NULL CHECK (source IN ('coach','rehab','session','check_in')),
  route       text NOT NULL,                                 -- safety_pathway, refused, fallback
  rule_id     uuid REFERENCES red_flag_rules(id),
  acknowledged_at timestamptz
);

-- ---------- AI coach ----------
CREATE TABLE coach_conversations (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  saved       boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz                                    -- 30 days unless saved
);

CREATE TABLE coach_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES coach_conversations(id) ON DELETE CASCADE,
  role        text NOT NULL CHECK (role IN ('user','assistant')),
  content_enc bytea NOT NULL,
  context_sources text[] NOT NULL DEFAULT '{}',              -- consented sources used for this turn
  rule_version text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON coach_messages (conversation_id, created_at);

CREATE TABLE coach_plans (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  conversation_id uuid REFERENCES coach_conversations(id) ON DELETE SET NULL,
  proposal    jsonb NOT NULL,                                -- exercise ids, prescriptions, reasons
  rule_check  jsonb NOT NULL,                                -- results from the rules engine
  rule_version text NOT NULL,
  decision    text NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending','accepted','rejected','edited')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  decided_at  timestamptz
);

CREATE TABLE ai_usage (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  on_date     date NOT NULL,
  messages    integer NOT NULL DEFAULT 0,
  tokens_in   integer NOT NULL DEFAULT 0,
  tokens_out  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, on_date)
);

-- ---------- Notifications and jobs ----------
CREATE TABLE reminder_settings (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('workout','check_in','rehab')),
  enabled     boolean NOT NULL DEFAULT false,
  weekdays    smallint[] NOT NULL DEFAULT '{}',
  at_local    time,
  quiet_start time,
  quiet_end   time,
  channel     text NOT NULL DEFAULT 'email' CHECK (channel IN ('email','web_push')),
  PRIMARY KEY (user_id, kind)
);

CREATE TABLE jobs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind        job_kind NOT NULL,
  status      job_status NOT NULL DEFAULT 'queued',
  result_key  text,                                          -- object key of the export or report
  expires_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX ON jobs (user_id, kind, created_at DESC);

-- ---------- Row-level security ----------
-- Not covered by RLS because they are read before a user is known: users, auth_sessions, auth_tokens, recovery_codes.
-- Only the auth module touches these, through dedicated repository functions that always filter by token hash or user id,
-- with tests in M2. audit_log and content tables are not user-owned.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'user_data_keys','consent_ledger','idempotency_keys',
    'custom_exercises','injuries','injury_update','health_profile','workout_plans','plan_items','plan_schedule',
    'user_programs','workout_sessions','exercise_sets','pain_events','check_ins','progress_photos','readiness_entries',
    'user_rehab_plans','return_stages','rehab_logs','flare_ups','safety_event','coach_conversations','coach_messages',
    'coach_plans','ai_usage','reminder_settings','jobs'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY owner_isolation ON %I USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
  END LOOP;
END $$;

-- media_asset: owners see their own rows; library rows (owner_id null) are readable by everyone
ALTER TABLE media_asset ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_asset FORCE ROW LEVEL SECURITY;
CREATE POLICY media_read  ON media_asset FOR SELECT USING (owner_id IS NULL OR owner_id = app_user_id());
CREATE POLICY media_write ON media_asset FOR ALL USING (owner_id = app_user_id()) WITH CHECK (owner_id = app_user_id());

-- ---------- Grants ----------
GRANT USAGE ON SCHEMA public TO app, readonly_ai;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app;

-- append-only tables: remove update and delete from the application role
REVOKE UPDATE, DELETE ON consent_ledger, audit_log, injury_update, safety_event FROM app;
-- audit_log is not user-owned and has no RLS; only the service layer writes to it.

-- the AI service role is read-only, RLS applies, and it sees only what the context assembler selects
GRANT SELECT ON exercises, exercise_tag, exercise_alias, injury_rule, rehab_protocols, rehab_phases, rehab_exercises,
  workout_sessions, exercise_sets, check_ins, readiness_entries, injuries, user_rehab_plans, rehab_logs TO readonly_ai;
GRANT INSERT ON coach_plans, coach_messages, ai_usage TO readonly_ai;   -- drafts and logs only; plans stay 'pending' until the user accepts

-- ---------- Seeds that are safe to ship (taxonomy only, no clinical content) ----------
-- Body regions are enum values. Stress tags are free-text validated in the application against docs/SAFETY_RULES.md.
