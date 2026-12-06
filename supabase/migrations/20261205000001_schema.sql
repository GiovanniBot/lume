-- Lume schema: tables, CHECK constraints and indexes.
-- Limits mirror packages/core/src/limits.ts; constraint names describe the rule so that
-- an error reaching the agent or the app is readable on its own.

create extension if not exists pgcrypto with schema extensions;

-- Internal helpers, triggers and counters live in `private`, which the API never exposes.
create schema private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Helpers used by CHECK constraints (immutable, so Postgres accepts them there).
-- ---------------------------------------------------------------------------

-- Two options are "the same" when they differ only in case or whitespace.
-- Mirrors normalizeOption() in packages/core/src/text.ts.
create function public.normalize_option(value text) returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select lower(btrim(regexp_replace(value, '\s+', ' ', 'g')))
$$;

-- Every item is non-blank and at most `max_length` characters, in a one-dimensional array.
create function public.texts_within(items text[], max_length integer) returns boolean
language sql immutable parallel safe
set search_path = ''
as $$
  select coalesce(array_ndims(items), 1) = 1
     and coalesce(bool_and(item is not null and btrim(item) <> '' and char_length(item) <= max_length), true)
  from unnest(items) as item
$$;

-- Wrong answers are distinct from each other and from the correct one.
create function public.options_are_distinct(correct text, wrong text[]) returns boolean
language sql immutable parallel safe
set search_path = ''
as $$
  select count(distinct normalized) = count(*)
     and coalesce(bool_and(normalized <> public.normalize_option(correct)), true)
  from (select public.normalize_option(item) as normalized from unnest(wrong) as item) as options
$$;

-- Personal concepts are `slug.xxxxxx`, xxxxxx = first 6 hex chars of sha256(owner id).
-- Learners can reuse slugs without clashing, and global ids (no dot) can't be squatted.
-- Mirrors personalConceptId() in packages/core/src/ids.ts.
create function public.personal_concept_id(slug text, owner uuid) returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select slug || '.' || left(encode(sha256(convert_to(owner::text, 'UTF8')), 'hex'), 6)
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.concepts (
  id text primary key,
  owner_id uuid references auth.users (id) on delete cascade,
  -- Tracks and depths mirror TRACKS and DEPTHS in packages/core/src/types.ts.
  track text not null
    constraint concept_track_is_known check (
      track in ('web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'craft', 'career')
    ),
  -- Chapter id, unique inside the track; personal concepts live in the last chapter, 'personal'.
  chapter text not null
    constraint concept_chapter_is_slug check (chapter ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  -- null for personal concepts.
  depth text
    constraint concept_depth_is_known check (depth in ('foundation', 'essential', 'deep')),
  title text not null
    constraint concept_title_1_to_80_chars check (btrim(title) <> '' and char_length(title) <= 80),
  summary text not null default ''
    constraint concept_summary_max_300_chars check (char_length(summary) <= 300),
  position integer not null default 0,
  prerequisites text[] not null default '{}'
    constraint concept_prerequisites_max_10 check (cardinality(prerequisites) <= 10 and public.texts_within(prerequisites, 80)),
  created_at timestamptz not null default now(),
  constraint concept_id_format check (
    char_length(id) <= 80
    and split_part(id, '.', 1) ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and (
      (owner_id is null and strpos(id, '.') = 0)
      or (owner_id is not null and id = public.personal_concept_id(split_part(id, '.', 1), owner_id))
    )
  ),
  constraint concept_personal_chapter check (
    (owner_id is null and chapter <> 'personal')
    or (owner_id is not null and chapter = 'personal' and depth is null)
  )
);
create index concepts_owner_idx on public.concepts (owner_id) where owner_id is not null;
create index concepts_track_position_idx on public.concepts (track, position);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default ''
    constraint profile_display_name_max_60_chars check (char_length(display_name) <= 60),
  learning_profile text not null default ''
    constraint profile_learning_profile_max_4000_chars check (char_length(learning_profile) <= 4000),
  interests text[] not null default '{}'
    constraint profile_interests_max_12_of_60_chars check (cardinality(interests) <= 12 and public.texts_within(interests, 60)),
  daily_goal integer not null default 10
    constraint profile_daily_goal_3_to_20 check (daily_goal between 3 and 20),
  reminder_time time,
  -- Validated against pg_timezone_names by a trigger (a CHECK can't read catalogs).
  timezone text not null default 'America/Sao_Paulo',
  -- Tracks the learner chose to focus on; null until they answer (or skip) the first question.
  study_tracks text[]
    constraint profile_study_tracks_are_known check (
      study_tracks <@ array['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'craft', 'career']
      and cardinality(study_tracks) <= 12
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id text not null references public.concepts (id) on delete cascade,
  prompt text not null
    constraint question_prompt_1_to_600_chars check (btrim(prompt) <> '' and char_length(prompt) <= 600),
  code text
    constraint question_code_max_1200_chars check (char_length(code) <= 1200),
  correct_answer text not null
    constraint question_correct_answer_1_to_300_chars check (btrim(correct_answer) <> '' and char_length(correct_answer) <= 300),
  wrong_answers text[] not null
    constraint question_wrong_answers_4_to_12_of_300_chars check (
      cardinality(wrong_answers) between 4 and 12 and public.texts_within(wrong_answers, 300)
    ),
  explanation text not null
    constraint question_explanation_1_to_800_chars check (btrim(explanation) <> '' and char_length(explanation) <= 800),
  source text not null default 'import'
    constraint question_source_is_known check (source in ('agent', 'import')),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  constraint question_options_distinct check (public.options_are_distinct(correct_answer, wrong_answers))
);
create index questions_active_idx on public.questions (user_id, concept_id) where retired_at is null;
create index questions_retired_idx on public.questions (user_id, retired_at) where retired_at is not null;

create table public.mastery (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id text not null references public.concepts (id) on delete cascade,
  box smallint not null default 0
    constraint mastery_box_0_to_5 check (box between 0 and 5),
  due_on date not null,
  correct_count integer not null default 0 constraint mastery_correct_count_positive check (correct_count >= 0),
  wrong_count integer not null default 0 constraint mastery_wrong_count_positive check (wrong_count >= 0),
  last_question_id uuid references public.questions (id) on delete set null,
  last_reviewed_at timestamptz,
  primary key (user_id, concept_id)
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id uuid references public.questions (id) on delete set null,
  -- Filled from the question by a trigger, so clients never send it.
  concept_id text not null references public.concepts (id) on delete cascade,
  correct boolean not null,
  chosen_answer text not null
    constraint answer_chosen_answer_max_300_chars check (char_length(chosen_answer) <= 300),
  duration_ms integer not null default 0
    constraint answer_duration_0_to_1_hour check (duration_ms between 0 and 3600000),
  answered_at timestamptz not null default now()
);
create index answers_user_time_idx on public.answers (user_id, answered_at desc);

create table public.journal (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id text references public.concepts (id) on delete set null,
  kind text not null
    constraint journal_kind_is_known check (kind in ('insight', 'difficulty', 'analogy', 'session')),
  text text not null
    constraint journal_text_1_to_1000_chars check (btrim(text) <> '' and char_length(text) <= 1000),
  learner_words boolean not null default false,
  created_at timestamptz not null default now()
);
create index journal_user_time_idx on public.journal (user_id, created_at desc);

create table public.study_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  reviews integer not null default 0 constraint study_day_reviews_positive check (reviews >= 0),
  primary key (user_id, day)
);

create table public.agent_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null
    constraint agent_token_name_1_to_60_chars check (btrim(name) <> '' and char_length(name) <= 60),
  -- sha256 of the token, hex. The token itself is shown once and never stored.
  token_hash text not null unique
    constraint agent_token_hash_is_sha256 check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);
create index agent_tokens_user_idx on public.agent_tokens (user_id);

-- Fixed-window counters for rate limits. Counting rows instead would let a learner
-- delete rows to get around the limit; these counters only ever go up within a window.
create table private.rate_limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  window_start timestamptz not null,
  count integer not null,
  primary key (user_id, kind)
);
