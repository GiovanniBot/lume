-- Notes ("anotações"): passages of a base the learner selected and kept, optionally with their own comment, so they
-- stay highlighted in the lesson and can be reviewed on the "Anotações" page. Unlike lessons, the learner owns them:
-- they read, add, change the comment of and delete their own notes. The agent only reads the latest comments, in
-- agent_get_context. Limits mirror packages/core/src/limits.ts (a test compares private.limits() with LIMITS).

-- ---------------------------------------------------------------------------
-- Limits: the same numbers plus the note ones.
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
    'retiredLessonsKept', 300,
    'notesPerUser', 1000,
    'notesCreatedPerDay', 100
  )
$$;

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

-- Anchored to the lesson's text: `block` is the index of a block of the body (as the app renders it) and the offsets
-- are character positions (UTF-16, as the browser counts) inside that block's text. A passage across several blocks
-- is anchored to the first one and keeps its full text in `quote`. Lessons are retired and the oldest retired ones
-- pruned: the note survives with `lesson_id` null and the title it had. Mirrors noteInputSchema in
-- packages/core/src/schemas.ts.
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  concept_id text not null references public.concepts (id) on delete cascade,
  lesson_id uuid references public.lessons (id) on delete set null,
  lesson_title text not null default ''
    constraint note_lesson_title_up_to_120_chars check (char_length(lesson_title) <= 120),
  quote text not null
    constraint note_quote_1_to_1000_chars check (btrim(quote) <> '' and char_length(quote) <= 1000),
  comment text
    constraint note_comment_1_to_1000_chars check (comment is null or (btrim(comment) <> '' and char_length(comment) <= 1000)),
  block integer not null
    constraint note_block_not_negative check (block >= 0),
  start_offset integer not null
    constraint note_start_not_negative check (start_offset >= 0),
  end_offset integer not null,
  constraint note_range_not_empty check (end_offset > start_offset),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index notes_user_time_idx on public.notes (user_id, created_at desc);
create index notes_lesson_idx on public.notes (lesson_id) where lesson_id is not null;

-- ---------------------------------------------------------------------------
-- Triggers: limits, the lesson's concept and title, and what the learner may change
-- ---------------------------------------------------------------------------

create function private.notes_before_write() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  in_total integer;
  lesson record;
begin
  if tg_op = 'UPDATE' then
    -- Only the comment changes (and the lesson link, when the lesson is deleted: `on delete set null`).
    new.id := old.id;
    new.user_id := old.user_id;
    new.concept_id := old.concept_id;
    new.lesson_id := case when new.lesson_id is null then null else old.lesson_id end;
    new.lesson_title := old.lesson_title;
    new.quote := old.quote;
    new.block := old.block;
    new.start_offset := old.start_offset;
    new.end_offset := old.end_offset;
    new.created_at := old.created_at;
    new.updated_at := case when new.comment is distinct from old.comment then now() else old.updated_at end;
    return new;
  end if;

  new.created_at := now();
  new.updated_at := new.created_at;
  -- The note belongs to the learner's own lesson, whose concept and title it takes.
  if new.lesson_id is not null then
    select l.concept_id, l.title into lesson
      from public.lessons as l
     where l.id = new.lesson_id and l.user_id = new.user_id;
    if not found then
      raise exception 'unknown lesson: %', new.lesson_id using errcode = 'foreign_key_violation';
    end if;
    new.concept_id := lesson.concept_id;
    new.lesson_title := lesson.title;
  end if;
  if not private.concept_visible(new.concept_id, new.user_id) then
    raise exception 'unknown concept: %', new.concept_id using errcode = 'foreign_key_violation';
  end if;

  perform private.lock_user(new.user_id);
  perform private.bump_rate(
    new.user_id, 'notes_created', coalesce(private.local_day_start(new.user_id), date_trunc('day', now())),
    private.limit_of('notesCreatedPerDay'),
    format('at most %s notes created per day', private.limit_of('notesCreatedPerDay'))
  );
  select count(*) into in_total from public.notes as n where n.user_id = new.user_id;
  if in_total >= private.limit_of('notesPerUser') then
    perform private.raise_limit(format('at most %s notes', private.limit_of('notesPerUser')));
  end if;
  return new;
end;
$$;

create trigger notes_before_write
before insert or update on public.notes
for each row execute function private.notes_before_write();

-- ---------------------------------------------------------------------------
-- Access: the learner reads, adds, comments and deletes their own notes. Not in Realtime: only the learner writes
-- them, from the screen that shows them.
-- ---------------------------------------------------------------------------

revoke all on public.notes from anon, authenticated;
alter table public.notes enable row level security;

grant select, delete on public.notes to authenticated;
grant insert (concept_id, lesson_id, lesson_title, quote, comment, block, start_offset, end_offset) on public.notes to authenticated;
grant update (comment) on public.notes to authenticated;
create policy notes_select on public.notes for select to authenticated
  using (user_id = (select auth.uid()));
create policy notes_insert on public.notes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy notes_update on public.notes for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notes_delete on public.notes for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- "Apagar meus dados" now also erases notes. From 20261207000003_lessons.sql, plus notes.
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
  delete from public.notes where user_id = learner;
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
-- Agent context: from 20261207000003_lessons.sql, plus `notes`: the 8 latest notes with a comment (concept, the
-- lesson's title, the passage cut to 101 characters and the comment to 201, so the reader can tell it was cut).
-- ---------------------------------------------------------------------------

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
    -- The learner's own words about a base: the latest notes that have a comment (what caught their attention or
    -- confused them). The text is cut here; the full note stays in the app.
    'notes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'conceptId', recent.concept_id,
        'lessonTitle', recent.lesson_title,
        'quote', recent.quote,
        'comment', recent.comment,
        'createdAt', recent.created_at
      ) order by recent.created_at desc, recent.id desc)
      from (
        select n.id, n.concept_id, n.lesson_title, left(n.quote, 101) as quote, left(n.comment, 201) as comment, n.created_at
          from public.notes as n
         where n.user_id = learner and n.comment is not null
         order by n.created_at desc, n.id desc
         limit 8
      ) as recent
    ), '[]'::jsonb),
    'limits', private.limits()
  );
end;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
