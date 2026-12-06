-- A new track, `devops` (DevOps e infraestrutura), between `backend` and `craft` on the map. The track list
-- mirrors TRACKS in packages/core/src/types.ts: the two checks that know it are re-created with the same
-- names, and the two agent RPCs that order by it are replaced (their latest definitions, unchanged except
-- for the new track). The concepts themselves come in the next migration, 20261207000002_seed_concepts.sql.

alter table public.concepts drop constraint concept_track_is_known;
alter table public.concepts
  add constraint concept_track_is_known check (
    track in ('web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'devops', 'craft', 'career')
  );

alter table public.profiles drop constraint profile_study_tracks_are_known;
alter table public.profiles
  add constraint profile_study_tracks_are_known check (
    study_tracks <@ array['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'devops', 'craft', 'career']
    and cardinality(study_tracks) <= 13
  );

-- From 20261206000001_exercises.sql, with `devops` in the track order.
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
    'limits', private.limits()
  );
end;
$$;

-- From 20261205000004_agent_rpc.sql, with `devops` in the track order. `create or replace` keeps the grants.
create or replace function public.agent_update_profile(
  token text,
  learning_profile text,
  interests text[],
  study_tracks text[] default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  update public.profiles as p
     set learning_profile = coalesce(btrim(agent_update_profile.learning_profile), p.learning_profile),
         interests = case
           when agent_update_profile.interests is null then p.interests
           else array(select btrim(i) from unnest(agent_update_profile.interests) as i)
         end,
         study_tracks = case
           when agent_update_profile.study_tracks is null then p.study_tracks
           else array(
             select t from (select distinct btrim(item) as t from unnest(agent_update_profile.study_tracks) as item) as d
              order by array_position(array['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'devops', 'craft', 'career'], t) nulls last, t
           )
         end
   where p.user_id = learner;
end;
$$;
