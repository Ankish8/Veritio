-- AI interviews: a guide per study, one session per interview, and the transcript.
--
-- Everything goes through the backend's service role. RLS is on without policies,
-- so no browser role can read these tables. The guide has a table of its own
-- because a study's `settings` are sent to participants' browsers, and people
-- should not see what the researcher hopes to hear.

-- 0. An earlier version used the same switch, which can still be on for everyone.
-- Nobody was let into this version yet, so the first run turns it off.
DO $$
BEGIN
  IF to_regclass('public.interview_guides') IS NULL AND to_regclass('public.feature_flags') IS NOT NULL THEN
    UPDATE public.feature_flags SET enabled = false WHERE key = 'ai_interview';
  END IF;
END $$;

-- 1. Every study type, plus the new one.
ALTER TABLE public.studies DROP CONSTRAINT IF EXISTS studies_study_type_check;
ALTER TABLE public.studies ADD CONSTRAINT studies_study_type_check
  CHECK (study_type IN (
    'card_sort',
    'tree_test',
    'survey',
    'prototype_test',
    'first_click',
    'first_impression',
    'live_website_test',
    'ai_interview'
  ));

COMMENT ON COLUMN public.studies.study_type IS
  'Type of study: card_sort, tree_test, survey, prototype_test, first_click, first_impression, live_website_test or ai_interview';

-- 2. The guide, saved while it is being written, so it may be incomplete.
CREATE TABLE IF NOT EXISTS public.interview_guides (
  study_id uuid PRIMARY KEY REFERENCES public.studies(id) ON DELETE CASCADE,
  guide jsonb NOT NULL,
  -- The last version without gaps. People are interviewed with this one, so
  -- editing a live study never shuts anyone out.
  finished_guide jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. One interview.
CREATE TABLE IF NOT EXISTS public.interview_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  study_id uuid NOT NULL REFERENCES public.studies(id) ON DELETE CASCADE,
  -- Exactly one of these two: a participant, or a team member trying it out.
  participant_id uuid REFERENCES public.participants(id) ON DELETE CASCADE,
  tested_by text,
  channel text NOT NULL DEFAULT 'text' CHECK (channel IN ('text', 'voice')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended')),
  end_reason text CHECK (end_reason IN ('completed', 'time_up', 'participant', 'distress')),
  -- The guide as it was when the interview started. Later edits don't change it.
  guide jsonb NOT NULL,
  state jsonb NOT NULL,
  revision integer NOT NULL DEFAULT 0,
  active_ms integer NOT NULL DEFAULT 0,
  consent_version text,
  consented_at timestamptz,
  -- What the other study types send when they submit: demographics and duplicate checks.
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_activity_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT interview_sessions_one_person CHECK (num_nonnulls(participant_id, tested_by) = 1)
);

CREATE UNIQUE INDEX IF NOT EXISTS interview_sessions_participant_key
  ON public.interview_sessions (participant_id) WHERE participant_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interview_sessions_study
  ON public.interview_sessions (study_id, started_at DESC, id);
CREATE INDEX IF NOT EXISTS idx_interview_sessions_tested_by
  ON public.interview_sessions (tested_by, started_at DESC) WHERE tested_by IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_interview_sessions_open
  ON public.interview_sessions (last_activity_at) WHERE status <> 'ended';

-- 4. The transcript.
CREATE TABLE IF NOT EXISTS public.interview_turns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
  study_id uuid NOT NULL REFERENCES public.studies(id) ON DELETE CASCADE,
  position integer NOT NULL,
  role text NOT NULL CHECK (role IN ('interviewer', 'participant')),
  kind text NOT NULL,
  question_id text,
  text text NOT NULL,
  at_ms integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT interview_turns_position_key UNIQUE (session_id, position)
);

CREATE INDEX IF NOT EXISTS idx_interview_turns_study ON public.interview_turns (study_id, id);

ALTER TABLE public.interview_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_turns ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.interview_guides, public.interview_sessions, public.interview_turns FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.interview_guides, public.interview_sessions, public.interview_turns TO service_role;

-- 5. Lines are numbered in the order they were said.
CREATE OR REPLACE FUNCTION public.add_interview_turns(p_session_id uuid, p_study_id uuid, p_turns jsonb)
RETURNS void
LANGUAGE sql
SET search_path = public
AS $$
  INSERT INTO public.interview_turns (session_id, study_id, position, role, kind, question_id, text, at_ms)
  SELECT
    p_session_id,
    p_study_id,
    (SELECT count(*) FROM public.interview_turns existing WHERE existing.session_id = p_session_id) + item.number - 1,
    item.turn ->> 'role',
    item.turn ->> 'kind',
    item.turn ->> 'questionId',
    item.turn ->> 'text',
    (item.turn ->> 'atMs')::numeric::integer
  FROM jsonb_array_elements(p_turns) WITH ORDINALITY AS item(turn, number);
$$;

-- Starts an interview. A participant has only one, so a second start returns the first.
CREATE OR REPLACE FUNCTION public.start_interview(
  p_study_id uuid,
  p_participant_id uuid,
  p_tested_by text,
  p_guide jsonb,
  p_state jsonb,
  p_turns jsonb,
  p_consent_version text,
  p_details jsonb,
  p_model text
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO public.interview_sessions (
    study_id, participant_id, tested_by, channel, status, guide, state, revision,
    consent_version, consented_at, details, model
  )
  VALUES (
    p_study_id, p_participant_id, p_tested_by, p_state ->> 'channel', p_state ->> 'status', p_guide, p_state,
    (p_state ->> 'revision')::integer, p_consent_version,
    CASE WHEN p_consent_version IS NOT NULL THEN now() END, coalesce(p_details, '{}'::jsonb), p_model
  )
  ON CONFLICT (participant_id) WHERE participant_id IS NOT NULL DO NOTHING
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    SELECT id INTO v_id FROM public.interview_sessions
    WHERE participant_id = p_participant_id AND study_id = p_study_id;
    RETURN v_id;
  END IF;

  PERFORM public.add_interview_turns(v_id, p_study_id, p_turns);
  RETURN v_id;
END;
$$;

-- Saves one step and its lines together. Returns false when another request got there first.
CREATE OR REPLACE FUNCTION public.record_interview_step(
  p_session_id uuid,
  p_expected_revision integer,
  p_state jsonb,
  p_turns jsonb,
  p_input_tokens integer,
  p_output_tokens integer
)
RETURNS boolean
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_study_id uuid;
BEGIN
  UPDATE public.interview_sessions
  SET
    state = p_state,
    revision = (p_state ->> 'revision')::integer,
    status = p_state ->> 'status',
    end_reason = p_state ->> 'endReason',
    active_ms = (p_state ->> 'activeMs')::numeric::integer,
    input_tokens = input_tokens + p_input_tokens,
    output_tokens = output_tokens + p_output_tokens,
    last_activity_at = now(),
    ended_at = CASE WHEN p_state ->> 'status' = 'ended' THEN now() END
  WHERE id = p_session_id AND revision = p_expected_revision AND status <> 'ended'
  RETURNING study_id INTO v_study_id;

  IF v_study_id IS NULL THEN
    RETURN false;
  END IF;

  PERFORM public.add_interview_turns(p_session_id, v_study_id, p_turns);
  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.add_interview_turns(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.start_interview(uuid, uuid, text, jsonb, jsonb, jsonb, text, jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_interview_step(uuid, integer, jsonb, jsonb, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_interview_turns(uuid, uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.start_interview(uuid, uuid, text, jsonb, jsonb, jsonb, text, jsonb, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_interview_step(uuid, integer, jsonb, jsonb, integer, integer) TO service_role;

-- 6. The switch that decides who can use this. Off until someone is allowed in /admin/feature-flags.
CREATE TABLE IF NOT EXISTS public.feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  enabled boolean NOT NULL DEFAULT false,
  scope text NOT NULL DEFAULT 'global',
  scope_ids text[] DEFAULT NULL,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.feature_flags TO service_role;
-- A switch can name people by email address, so only the backend may read them.
DROP POLICY IF EXISTS "Authenticated users can read feature flags" ON public.feature_flags;
REVOKE ALL ON public.feature_flags FROM anon, authenticated;
INSERT INTO public.feature_flags (key, name, description, enabled, scope)
VALUES ('ai_interview', 'AI Interview', 'AI-moderated research interviews study type', false, 'global')
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
