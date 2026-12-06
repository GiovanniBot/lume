-- Coding exercises: small JavaScript tasks the learner's agent writes for a concept, which the learner
-- solves in the app's editor (tests run in the browser, in a sandbox). The agent writes the exercise;
-- only the learner writes their progress (code, runs, when it first passed). There is never a solution.
-- Limits mirror packages/core/src/limits.ts (a test compares private.limits() with LIMITS).

-- ---------------------------------------------------------------------------
-- Limits: the same numbers plus the exercise ones.
-- ---------------------------------------------------------------------------

create or replace function private.limits() returns jsonb
language sql immutable parallel safe
set search_path = ''
as $$
  select jsonb_build_object(
    'activeQuestionsPerConcept', 20,
    'activeQuestionsPerUser', 600,
    'questionsCreatedPerHour', 40,
    'retiredQuestionsKept', 600,
    'personalConceptsPerUser', 50,
    'journalEntriesPerDay', 40,
    'journalEntriesKept', 500,
    'answersKept', 1000,
    'activeAgentTokens', 5,
    'revokedAgentTokensKept', 20,
    'activeExercisesPerConcept', 10,
    'activeExercisesPerUser', 300,
    'exercisesCreatedPerDay', 30,
    'retiredExercisesKept', 300
  )
$$;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

-- Tests are a JSON array of 1–20 objects, each exactly { name, code }: name 1–160 characters,
-- code 1–2000 characters (not blank). Mirrors exerciseTestSchema in packages/core/src/schemas.ts.
-- One check per step: SQL does not promise to evaluate `and` left to right, and the JSON functions
-- raise on the wrong type instead of returning false.
create function public.exercise_tests_valid(tests jsonb) returns boolean
language plpgsql immutable parallel safe
set search_path = ''
as $$
declare
  test jsonb;
begin
  if jsonb_typeof(tests) is distinct from 'array' then
    return false;
  end if;
  if jsonb_array_length(tests) not between 1 and 20 then
    return false;
  end if;
  for test in select value from jsonb_array_elements(tests) loop
    if jsonb_typeof(test) <> 'object' then
      return false;
    end if;
    if (select array_agg(key order by key) from jsonb_object_keys(test) as key) is distinct from array['code', 'name'] then
      return false;
    end if;
    if jsonb_typeof(test -> 'name') <> 'string' or jsonb_typeof(test -> 'code') <> 'string' then
      return false;
    end if;
    if btrim(test ->> 'name') = '' or char_length(test ->> 'name') > 160
       or btrim(test ->> 'code') = '' or char_length(test ->> 'code') > 2000 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id text not null references public.concepts (id) on delete cascade,
  -- Mirrors EXERCISE_LANGUAGES in packages/core/src/types.ts.
  language text not null default 'javascript'
    constraint exercise_language_is_known check (language in ('javascript')),
  title text not null
    constraint exercise_title_1_to_120_chars check (btrim(title) <> '' and char_length(title) <= 120),
  prompt text not null
    constraint exercise_prompt_1_to_4000_chars check (btrim(prompt) <> '' and char_length(prompt) <= 4000),
  starter_code text not null default ''
    constraint exercise_starter_code_max_4000_chars check (char_length(starter_code) <= 4000),
  tests jsonb not null
    constraint exercise_tests_1_to_20_valid check (public.exercise_tests_valid(tests)),
  hints text[] not null default '{}'
    constraint exercise_hints_max_3_of_300_chars check (cardinality(hints) <= 3 and public.texts_within(hints, 300)),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  -- The learner's progress, written only by the learner.
  code text
    constraint exercise_code_max_20000_chars check (char_length(code) <= 20000),
  attempts integer not null default 0
    constraint exercise_attempts_positive check (attempts >= 0),
  passed_at timestamptz,
  last_run_at timestamptz,
  last_passed integer,
  last_total integer,
  constraint exercise_last_run_counts check (
    (last_passed is null and last_total is null)
    or (last_total between 1 and 20 and last_passed between 0 and last_total)
  )
);
create index exercises_active_idx on public.exercises (user_id, concept_id) where retired_at is null;
create index exercises_retired_idx on public.exercises (user_id, retired_at) where retired_at is not null;

-- ---------------------------------------------------------------------------
-- Triggers: limits, and the split between what the agent writes and what the learner writes
-- ---------------------------------------------------------------------------

create function private.exercises_before_write() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  becomes_active boolean;
  in_concept integer;
  in_total integer;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    -- A new exercise starts with no progress, whoever creates it.
    new.code := null;
    new.attempts := 0;
    new.passed_at := null;
    new.last_run_at := null;
    new.last_passed := null;
    new.last_total := null;
  else
    -- The exercise itself never changes after it is created; only progress and retirement do.
    new.id := old.id;
    new.user_id := old.user_id;
    new.concept_id := old.concept_id;
    new.language := old.language;
    new.title := old.title;
    new.prompt := old.prompt;
    new.starter_code := old.starter_code;
    new.tests := old.tests;
    new.hints := old.hints;
    new.created_at := old.created_at;
    -- The first time every test passed stays; attempts only grow.
    new.passed_at := coalesce(old.passed_at, new.passed_at);
    new.attempts := greatest(old.attempts, new.attempts);
  end if;

  if not private.concept_visible(new.concept_id, new.user_id) then
    raise exception 'unknown concept: %', new.concept_id using errcode = 'foreign_key_violation';
  end if;

  perform private.lock_user(new.user_id);

  if tg_op = 'INSERT' then
    perform private.bump_rate(
      new.user_id, 'exercises_created', coalesce(private.local_day_start(new.user_id), date_trunc('day', now())),
      private.limit_of('exercisesCreatedPerDay'),
      format('at most %s exercises created per day', private.limit_of('exercisesCreatedPerDay'))
    );
  end if;

  becomes_active := new.retired_at is null and (tg_op = 'INSERT' or old.retired_at is not null);
  if becomes_active then
    select count(*) filter (where e.concept_id = new.concept_id), count(*)
      into in_concept, in_total
      from public.exercises as e
     where e.user_id = new.user_id and e.retired_at is null and e.id <> new.id;

    if in_concept >= private.limit_of('activeExercisesPerConcept') then
      perform private.raise_limit(format('at most %s active exercises per concept (%s)',
        private.limit_of('activeExercisesPerConcept'), new.concept_id));
    end if;
    if in_total >= private.limit_of('activeExercisesPerUser') then
      perform private.raise_limit(format('at most %s active exercises', private.limit_of('activeExercisesPerUser')));
    end if;
  end if;
  return new;
end;
$$;

create trigger exercises_before_write
before insert or update on public.exercises
for each row execute function private.exercises_before_write();

-- Retired exercises keep the learner's code for a while, but only the most recent ones.
create function private.exercises_prune_retired() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.exercises
   where id in (
     select e.id from public.exercises as e
      where e.user_id = new.user_id and e.retired_at is not null
      order by e.retired_at desc, e.id desc
     offset private.limit_of('retiredExercisesKept')
   );
  return null;
end;
$$;

create trigger exercises_prune_retired
after update of retired_at on public.exercises
for each row when (new.retired_at is not null and old.retired_at is null)
execute function private.exercises_prune_retired();

-- ---------------------------------------------------------------------------
-- Access: the learner reads their exercises and writes only their progress.
-- Exercises are created and retired by the agent, through the RPCs below.
-- ---------------------------------------------------------------------------

revoke all on public.exercises from anon, authenticated;
alter table public.exercises enable row level security;

grant select on public.exercises to authenticated;
grant update (code, attempts, passed_at, last_run_at, last_passed, last_total) on public.exercises to authenticated;
create policy exercises_select on public.exercises for select to authenticated
  using (user_id = (select auth.uid()));
create policy exercises_update on public.exercises for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on function public.exercise_tests_valid(jsonb) from public, anon, authenticated;
-- The CHECK constraint calls it while the learner writes, so it stays executable.
grant execute on function public.exercise_tests_valid(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- "Apagar meus dados" now also erases exercises.
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_data() returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := auth.uid();
begin
  if learner is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  delete from public.answers where user_id = learner;
  delete from public.mastery where user_id = learner;
  delete from public.questions where user_id = learner;
  delete from public.exercises where user_id = learner;
  delete from public.journal where user_id = learner;
  delete from public.study_days where user_id = learner;
  delete from public.agent_tokens where user_id = learner;
  delete from public.concepts where owner_id = learner;
  update public.profiles
     set display_name = '', learning_profile = '', interests = '{}', daily_goal = 10, reminder_time = null,
         study_tracks = null
   where user_id = learner;
end;
$$;

-- ---------------------------------------------------------------------------
-- Agent RPCs (anon key + personal token, or the learner's JWT + null token; see 20261205000004)
-- ---------------------------------------------------------------------------

-- The context now carries a compact summary of exercises per concept: how many, solved, attempted,
-- not started, and the pass ratio of the most recent run. Everything else is unchanged.
create or replace function public.agent_get_context(token text) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  return jsonb_build_object(
    'profile', (
      select jsonb_build_object(
        'displayName', p.display_name,
        'learningProfile', p.learning_profile,
        'interests', p.interests,
        'dailyGoal', p.daily_goal,
        'timezone', p.timezone,
        'studyTracks', to_jsonb(p.study_tracks)
      )
      from public.profiles as p where p.user_id = learner
    ),
    'concepts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'track', c.track,
        'chapter', c.chapter,
        'depth', c.depth,
        'title', c.title,
        'summary', c.summary,
        'personal', c.owner_id is not null,
        'prerequisites', c.prerequisites,
        'activeQuestions', counts.active,
        'box', m.box,
        'dueOn', m.due_on,
        'correctCount', coalesce(m.correct_count, 0),
        'wrongCount', coalesce(m.wrong_count, 0)
      ) order by array_position(array['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'craft', 'career'], c.track), c.position, c.id)
      from public.concepts as c
      left join public.mastery as m on m.user_id = learner and m.concept_id = c.id
      cross join lateral (
        select count(*) as active from public.questions as q
         where q.user_id = learner and q.concept_id = c.id and q.retired_at is null
      ) as counts
      where c.owner_id is null or c.owner_id = learner
    ), '[]'::jsonb),
    -- The wrong option chosen is where the confusion is, so the agent gets it verbatim.
    'recentMistakes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'conceptId', recent.concept_id,
        'prompt', recent.prompt,
        'correctAnswer', recent.correct_answer,
        'chosenAnswer', recent.chosen_answer,
        'answeredAt', recent.answered_at
      ) order by recent.answered_at desc)
      from (
        select a.concept_id, q.prompt, q.correct_answer, a.chosen_answer, a.answered_at
          from public.answers as a
          join public.questions as q on q.id = a.question_id
         where a.user_id = learner and not a.correct
         order by a.answered_at desc
         limit 30
      ) as recent
    ), '[]'::jsonb),
    'journal', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', recent.id,
        'conceptId', recent.concept_id,
        'kind', recent.kind,
        'text', recent.text,
        'learnerWords', recent.learner_words,
        'createdAt', recent.created_at
      ) order by recent.created_at desc)
      from (
        select j.* from public.journal as j
         where j.user_id = learner
         order by j.created_at desc
         limit 30
      ) as recent
    ), '[]'::jsonb),
    'exercises', coalesce((
      select jsonb_agg(jsonb_build_object(
        'conceptId', summary.concept_id,
        'total', summary.total,
        'solved', summary.solved,
        'attempted', summary.attempted,
        'notStarted', summary.not_started,
        'lastPassed', summary.last_passed,
        'lastTotal', summary.last_total,
        'lastRunAt', summary.last_run_at
      ) order by summary.concept_id)
      from (
        select e.concept_id,
               count(*) as total,
               count(*) filter (where e.passed_at is not null) as solved,
               count(*) filter (where e.passed_at is null and (e.attempts > 0 or e.code is not null)) as attempted,
               count(*) filter (where e.passed_at is null and e.attempts = 0 and e.code is null) as not_started,
               (array_agg(e.last_passed order by e.last_run_at desc nulls last))[1] as last_passed,
               (array_agg(e.last_total order by e.last_run_at desc nulls last))[1] as last_total,
               max(e.last_run_at) as last_run_at
          from public.exercises as e
         where e.user_id = learner and e.retired_at is null
         group by e.concept_id
      ) as summary
    ), '[]'::jsonb),
    'limits', private.limits()
  );
end;
$$;

-- The learner's active exercises (of one concept, or all with a null concept), with their progress
-- and the learner's latest code, so the agent can see how it went and adapt.
create function public.agent_list_exercises(token text, concept_id text default null) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', e.id,
      'conceptId', e.concept_id,
      'language', e.language,
      'title', e.title,
      'prompt', e.prompt,
      'starterCode', e.starter_code,
      'tests', e.tests,
      'hints', e.hints,
      'createdAt', e.created_at,
      'code', e.code,
      'attempts', e.attempts,
      'passedAt', e.passed_at,
      'lastRunAt', e.last_run_at,
      'lastPassed', e.last_passed,
      'lastTotal', e.last_total
    ) order by e.concept_id, e.created_at)
    from public.exercises as e
    where e.user_id = learner and e.retired_at is null
      and (agent_list_exercises.concept_id is null or e.concept_id = agent_list_exercises.concept_id)
  ), '[]'::jsonb);
end;
$$;

-- All or nothing: one invalid exercise rejects the whole batch, with its index in the error.
-- Only the known fields are accepted, so nothing like a `solution` can be stored.
create function public.agent_create_exercises(token text, exercises jsonb) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
  item jsonb;
  position integer := 0;
  created uuid;
  ids jsonb := '[]'::jsonb;
  unknown text;
begin
  if jsonb_typeof(exercises) is distinct from 'array' or jsonb_array_length(exercises) = 0 then
    raise exception 'exercises must be a non-empty array' using errcode = 'invalid_parameter_value';
  end if;

  for item in select value from jsonb_array_elements(exercises) loop
    begin
      if jsonb_typeof(item) <> 'object' then
        raise exception 'must be an object' using errcode = 'invalid_parameter_value';
      end if;
      select key into unknown from jsonb_object_keys(item) as key
       where key not in ('conceptId', 'language', 'title', 'prompt', 'starterCode', 'tests', 'hints')
       limit 1;
      if unknown is not null then
        raise exception 'unknown field: %', unknown using errcode = 'invalid_parameter_value';
      end if;
      if item -> 'starterCode' is not null and jsonb_typeof(item -> 'starterCode') not in ('string', 'null') then
        raise exception 'starterCode must be a string' using errcode = 'invalid_parameter_value';
      end if;
      insert into public.exercises (user_id, concept_id, language, title, prompt, starter_code, tests, hints)
      values (
        learner,
        private.json_text(item, 'conceptId'),
        coalesce(private.json_text(item, 'language'), 'javascript'),
        private.json_text(item, 'title'),
        private.json_text(item, 'prompt'),
        -- Code keeps its indentation.
        coalesce(item ->> 'starterCode', ''),
        coalesce(item -> 'tests', 'null'::jsonb),
        private.json_text_array(item, 'hints')
      )
      returning id into created;
    exception when others then
      raise exception 'exercises[%] rejected: %', position, sqlerrm using errcode = sqlstate;
    end;
    ids := ids || to_jsonb(created);
    position := position + 1;
  end loop;

  return ids;
end;
$$;

create function public.agent_retire_exercise(token text, exercise_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  update public.exercises as e
     set retired_at = now()
   where e.id = agent_retire_exercise.exercise_id and e.user_id = learner and e.retired_at is null;
  if not found then
    raise exception 'exercise not found: %', exercise_id using errcode = 'no_data_found';
  end if;
end;
$$;

revoke all on function
  public.agent_list_exercises(text, text),
  public.agent_create_exercises(text, jsonb),
  public.agent_retire_exercise(text, uuid)
from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant execute on function
  public.agent_list_exercises(text, text),
  public.agent_create_exercises(text, jsonb),
  public.agent_retire_exercise(text, uuid)
to anon, authenticated;
