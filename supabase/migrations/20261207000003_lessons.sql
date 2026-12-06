-- Lessons ("lições"): a short base explanation of one concept, written by the learner's agent, that the learner
-- reads before the concept's coding exercises. With the exercises they make the study path ("o caminho"; the
-- order lives in packages/core/src/path.ts). At most one active lesson per concept and learner: creating a new one
-- retires the previous one in the same statement, so the agent can rewrite a base. The agent writes the lesson;
-- the learner only marks it read. Limits mirror packages/core/src/limits.ts (a test compares private.limits()
-- with LIMITS). A lesson is either the base of the next concept on the path (`reason` 'path') or a reinforcement
-- ('reinforcement', "reforço") aimed at a confusion the learner showed by answering wrong; the context RPC lists the
-- concepts that need one.

-- ---------------------------------------------------------------------------
-- Limits: the same numbers plus the lesson ones.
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
    'retiredExercisesKept', 300,
    'activeLessonsPerUser', 300,
    'lessonsCreatedPerDay', 30,
    'retiredLessonsKept', 300
  )
$$;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

-- The body is plain text with light markup (paragraphs, `## ` subtitles, `code`, fenced blocks, `- ` lists,
-- **bold**); the app renders it, never as HTML. Mirrors lessonInputSchema in packages/core/src/schemas.ts.
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id text not null references public.concepts (id) on delete cascade,
  title text not null
    constraint lesson_title_1_to_120_chars check (btrim(title) <> '' and char_length(title) <= 120),
  body text not null
    constraint lesson_body_200_to_6000_chars check (char_length(btrim(body)) >= 200 and char_length(body) <= 6000),
  -- Mirrors LESSON_REASONS in packages/core/src/types.ts.
  reason text not null default 'path'
    constraint lesson_reason_is_known check (reason in ('path', 'reinforcement')),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  -- When the learner finished reading it; written only by the learner (the time is the server's).
  read_at timestamptz
);
create unique index lessons_one_active_per_concept on public.lessons (user_id, concept_id) where retired_at is null;
create index lessons_retired_idx on public.lessons (user_id, retired_at) where retired_at is not null;

-- ---------------------------------------------------------------------------
-- Triggers: limits, one active lesson per concept, and what the learner may change
-- ---------------------------------------------------------------------------

create function private.lessons_before_write() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  in_total integer;
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.read_at := null;
    new.retired_at := null;
  else
    -- The lesson itself never changes after it is created; only reading and retirement do.
    new.id := old.id;
    new.user_id := old.user_id;
    new.concept_id := old.concept_id;
    new.title := old.title;
    new.body := old.body;
    new.reason := old.reason;
    new.created_at := old.created_at;
    -- Retirement is final (a rewrite is a new lesson), and the first reading stays, timed by the server.
    new.retired_at := coalesce(old.retired_at, new.retired_at);
    new.read_at := case
      when old.read_at is not null then old.read_at
      when new.read_at is not null then now()
    end;
  end if;

  if not private.concept_visible(new.concept_id, new.user_id) then
    raise exception 'unknown concept: %', new.concept_id using errcode = 'foreign_key_violation';
  end if;

  perform private.lock_user(new.user_id);

  if tg_op = 'INSERT' then
    perform private.bump_rate(
      new.user_id, 'lessons_created', coalesce(private.local_day_start(new.user_id), date_trunc('day', now())),
      private.limit_of('lessonsCreatedPerDay'),
      format('at most %s lessons created per day', private.limit_of('lessonsCreatedPerDay'))
    );

    -- The lesson this one replaces does not count: it is retired just below.
    select count(*) into in_total
      from public.lessons as l
     where l.user_id = new.user_id and l.retired_at is null and l.concept_id <> new.concept_id;
    if in_total >= private.limit_of('activeLessonsPerUser') then
      perform private.raise_limit(format('at most %s active lessons', private.limit_of('activeLessonsPerUser')));
    end if;

    -- One active lesson per concept: the new one replaces the old in the same statement.
    update public.lessons as l
       set retired_at = now()
     where l.user_id = new.user_id and l.concept_id = new.concept_id and l.retired_at is null;
  end if;
  return new;
end;
$$;

create trigger lessons_before_write
before insert or update on public.lessons
for each row execute function private.lessons_before_write();

-- Retired lessons are kept for a while, but only the most recent ones.
create function private.lessons_prune_retired() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.lessons
   where id in (
     select l.id from public.lessons as l
      where l.user_id = new.user_id and l.retired_at is not null
      order by l.retired_at desc, l.id desc
     offset private.limit_of('retiredLessonsKept')
   );
  return null;
end;
$$;

create trigger lessons_prune_retired
after update of retired_at on public.lessons
for each row when (new.retired_at is not null and old.retired_at is null)
execute function private.lessons_prune_retired();

-- ---------------------------------------------------------------------------
-- Access: the learner reads their lessons and marks them read. The agent creates and retires them through the
-- RPCs below; "Apagar meus dados" erases them.
-- ---------------------------------------------------------------------------

revoke all on public.lessons from anon, authenticated;
alter table public.lessons enable row level security;

grant select on public.lessons to authenticated;
grant update (read_at) on public.lessons to authenticated;
create policy lessons_select on public.lessons for select to authenticated
  using (user_id = (select auth.uid()));
create policy lessons_update on public.lessons for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Live arrival: lessons join questions and exercises in the Realtime publication (see 20261206000002_realtime.sql).
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'lessons'
  ) then
    alter publication supabase_realtime add table public.lessons;
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- "Apagar meus dados" now also erases lessons. From 20261206000001_exercises.sql, plus lessons.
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
  delete from public.lessons where user_id = learner;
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

-- From 20261207000001_devops_track.sql, plus two parts:
-- - `path`: per concept on the study path (active lessons and exercises), whether it has a lesson and whether it was
--   read, how many exercises and how many solved, and its place on the path (the lesson's creation time, else the
--   first exercise's), in path order. Mirrors summarizePath in packages/core/src/path.ts.
-- - `reinforcement`: the concepts the learner is getting wrong ("reforço"): at least 2 wrong answers in the last 14
--   days, or a wrong most recent answer; most errors first, at most 8. For each, the wrong options chosen most (up
--   to 3), the latest error, the active lesson's creation time and reason (to tell whether the base came before the
--   error) and how many active exercises are still unsolved.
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
      ) order by array_position(array['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'devops', 'craft', 'career'], c.track), c.position, c.id)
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
    'path', coalesce((
      select jsonb_agg(jsonb_build_object(
        'conceptId', step.concept_id,
        'hasLesson', step.has_lesson,
        'lessonRead', step.lesson_read,
        'exercises', step.exercises,
        'exercisesSolved', step.exercises_solved,
        'placedAt', step.placed_at
      ) order by step.placed_at, step.concept_id)
      from (
        select items.concept_id,
               bool_or(items.is_lesson) as has_lesson,
               bool_or(items.is_lesson and items.done) as lesson_read,
               count(*) filter (where not items.is_lesson) as exercises,
               count(*) filter (where not items.is_lesson and items.done) as exercises_solved,
               coalesce(max(items.created_at) filter (where items.is_lesson), min(items.created_at)) as placed_at
          from (
            select l.concept_id, true as is_lesson, l.read_at is not null as done, l.created_at
              from public.lessons as l
             where l.user_id = learner and l.retired_at is null
            union all
            select e.concept_id, false as is_lesson, e.passed_at is not null as done, e.created_at
              from public.exercises as e
             where e.user_id = learner and e.retired_at is null
          ) as items
         group by items.concept_id
      ) as step
    ), '[]'::jsonb),
    'reinforcement', coalesce((
      select jsonb_agg(jsonb_build_object(
        'conceptId', weak.concept_id,
        'wrongCount', weak.wrong_count,
        'lastWrongAt', weak.last_wrong_at,
        'topWrongAnswers', top.answers,
        'lessonCreatedAt', lesson.created_at,
        'lessonReason', lesson.reason,
        'openExercises', open_exercises.n
      ) order by weak.wrong_count desc, weak.last_wrong_at desc, weak.concept_id)
      from (
        select per_concept.*
          from (
            select a.concept_id,
                   count(*) filter (where not a.correct and a.answered_at > now() - interval '14 days') as wrong_count,
                   max(a.answered_at) filter (where not a.correct) as last_wrong_at,
                   (array_agg(a.correct order by a.answered_at desc))[1] as last_correct
              from public.answers as a
             where a.user_id = learner
             group by a.concept_id
          ) as per_concept
         where per_concept.wrong_count >= 2 or not per_concept.last_correct
         order by per_concept.wrong_count desc, per_concept.last_wrong_at desc, per_concept.concept_id
         limit 8
      ) as weak
      cross join lateral (
        select coalesce(jsonb_agg(chosen.chosen_answer order by chosen.times desc, chosen.chosen_answer), '[]'::jsonb) as answers
          from (
            select w.chosen_answer, count(*) as times
              from public.answers as w
             where w.user_id = learner and w.concept_id = weak.concept_id and not w.correct
               and (w.answered_at > now() - interval '14 days' or w.answered_at = weak.last_wrong_at)
             group by w.chosen_answer
             order by count(*) desc, w.chosen_answer
             limit 3
          ) as chosen
      ) as top
      left join public.lessons as lesson
        on lesson.user_id = learner and lesson.concept_id = weak.concept_id and lesson.retired_at is null
      cross join lateral (
        select count(*) as n from public.exercises as e
         where e.user_id = learner and e.concept_id = weak.concept_id and e.retired_at is null and e.passed_at is null
      ) as open_exercises
    ), '[]'::jsonb),
    'limits', private.limits()
  );
end;
$$;

-- The learner's active lessons (of one concept, or all with a null concept), with whether they were read. The
-- body comes only for one concept (all of them could be a few megabytes); `bodyLength` always comes.
create function public.agent_list_lessons(token text, concept_id text default null) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', l.id,
      'conceptId', l.concept_id,
      'title', l.title,
      'body', case when agent_list_lessons.concept_id is not null then l.body end,
      'bodyLength', char_length(l.body),
      'reason', l.reason,
      'createdAt', l.created_at,
      'readAt', l.read_at
    ) order by l.created_at, l.id)
    from public.lessons as l
    where l.user_id = learner and l.retired_at is null
      and (agent_list_lessons.concept_id is null or l.concept_id = agent_list_lessons.concept_id)
  ), '[]'::jsonb);
end;
$$;

-- One lesson; a lesson already active for the concept is retired by the insert trigger. Only the known fields are
-- accepted.
create function public.agent_create_lesson(token text, lesson jsonb) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
  unknown text;
  created uuid;
begin
  if jsonb_typeof(lesson) is distinct from 'object' then
    raise exception 'lesson must be an object' using errcode = 'invalid_parameter_value';
  end if;
  select key into unknown from jsonb_object_keys(lesson) as key
   where key not in ('conceptId', 'title', 'body', 'reason')
   limit 1;
  if unknown is not null then
    raise exception 'unknown lesson field: %', unknown using errcode = 'invalid_parameter_value';
  end if;
  insert into public.lessons (user_id, concept_id, title, body, reason)
  values (
    learner,
    private.json_text(lesson, 'conceptId'),
    private.json_text(lesson, 'title'),
    private.json_text(lesson, 'body'),
    coalesce(private.json_text(lesson, 'reason'), 'path')
  )
  returning id into created;
  return created;
end;
$$;

create function public.agent_retire_lesson(token text, lesson_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  update public.lessons as l
     set retired_at = now()
   where l.id = agent_retire_lesson.lesson_id and l.user_id = learner and l.retired_at is null;
  if not found then
    raise exception 'lesson not found: %', lesson_id using errcode = 'no_data_found';
  end if;
end;
$$;

revoke all on function
  public.agent_list_lessons(text, text),
  public.agent_create_lesson(text, jsonb),
  public.agent_retire_lesson(text, uuid)
from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant execute on function
  public.agent_list_lessons(text, text),
  public.agent_create_lesson(text, jsonb),
  public.agent_retire_lesson(text, uuid)
to anon, authenticated;
