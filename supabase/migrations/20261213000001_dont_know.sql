-- "Não sei" in the daily review: the learner says they never studied a concept instead of guessing between the
-- options. It is saved as a wrong answer (the app schedules it the same way, and it still asks for reinforcement),
-- flagged so the agent can tell a gap (teach from the start) from a confusion (a specific wrong option picked).

alter table public.answers
  add column dont_know boolean not null default false,
  add constraint answer_dont_know_is_wrong_with_no_option check (not dont_know or (not correct and chosen_answer = ''));

grant insert (dont_know) on public.answers to authenticated;

-- ---------------------------------------------------------------------------
-- Agent context: from 20261207000004_notes.sql, plus "Não sei": `dontKnow` on each recent mistake, `dontKnowCount`
-- (in the same 14 days) on each concept to reinforce, whose `wrongCount` still counts them, and the top wrong answers
-- leave them out (they chose no option).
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
    -- The wrong option chosen is where the confusion is, so the agent gets it verbatim. "Não sei" has no option: it
    -- comes flagged, as a gap to teach from the start.
    'recentMistakes', coalesce((
      select jsonb_agg(jsonb_build_object(
        'conceptId', recent.concept_id,
        'prompt', recent.prompt,
        'correctAnswer', recent.correct_answer,
        'chosenAnswer', recent.chosen_answer,
        'dontKnow', recent.dont_know,
        'answeredAt', recent.answered_at
      ) order by recent.answered_at desc)
      from (
        select a.concept_id, q.prompt, q.correct_answer, a.chosen_answer, a.dont_know, a.answered_at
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
        'dontKnowCount', weak.dont_know_count,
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
                   count(*) filter (where a.dont_know and a.answered_at > now() - interval '14 days') as dont_know_count,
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
             where w.user_id = learner and w.concept_id = weak.concept_id and not w.correct and not w.dont_know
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
