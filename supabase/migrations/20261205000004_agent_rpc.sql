-- Agent tokens and the RPC functions the MCP server calls.
-- The MCP server reaches these RPCs with one of two identities:
--   * a personal agent token (`lume_...`) sent with the anon key, for clients without OAuth;
--   * the learner's own JWT (issued by Supabase's OAuth server to ChatGPT, Claude, ...) with
--     `token => null`, so the request runs as that user through RLS-scoped PostgREST.
-- Both paths go through the same functions, so validation and rate limits live in one place.
-- Every agent_* function is SECURITY DEFINER, resolves the caller to a learner first and
-- touches only that learner's rows. search_path is pinned to '' and names are qualified.

create function private.hash_token(token text) returns text
language sql immutable parallel safe
set search_path = ''
as $$
  select encode(sha256(convert_to(token, 'UTF8')), 'hex')
$$;

-- Resolves the caller to a learner, or fails with one generic message for any problem
-- (unknown, revoked, malformed token; anonymous caller without one), so the error says
-- nothing about which tokens exist.
-- A null token means "the signed-in user": the OAuth path calls with the user's JWT, so the
-- learner is auth.uid(), and only when the JWT's role is `authenticated` (never anon).
create function private.agent_user(token text) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid;
  claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
begin
  if token is null then
    if claims ->> 'role' = 'authenticated' then
      learner := auth.uid();
    end if;
    if learner is null then
      raise exception 'invalid agent token' using errcode = 'invalid_authorization_specification';
    end if;
    return learner;
  end if;

  update public.agent_tokens as t
     set last_used_at = now()
   where t.token_hash = private.hash_token(token) and t.revoked_at is null
  returning t.user_id into learner;

  if learner is null then
    raise exception 'invalid agent token' using errcode = 'invalid_authorization_specification';
  end if;
  return learner;
end;
$$;

-- Text fields from agent JSON: trimmed, blank becomes null (the NOT NULL checks then speak up).
create function private.json_text(value jsonb, key text) returns text
language sql immutable
set search_path = ''
as $$
  select nullif(btrim(value ->> key), '')
$$;

create function private.json_text_array(value jsonb, key text) returns text[]
language plpgsql immutable
set search_path = ''
as $$
begin
  if value -> key is null or jsonb_typeof(value -> key) = 'null' then
    return '{}';
  end if;
  if jsonb_typeof(value -> key) <> 'array' then
    raise exception '% must be an array of strings', key using errcode = 'invalid_parameter_value';
  end if;
  return array(select btrim(item) from jsonb_array_elements_text(value -> key) as item);
end;
$$;

-- ---------------------------------------------------------------------------
-- Called by the web app (learner signed in)
-- ---------------------------------------------------------------------------

-- Creates a token and returns it. This is the only moment the token is visible.
create function public.create_agent_token(name text) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := auth.uid();
  token text := 'lume_' || encode(extensions.gen_random_bytes(32), 'hex');
begin
  if learner is null then
    raise exception 'not signed in' using errcode = 'insufficient_privilege';
  end if;
  insert into public.agent_tokens (user_id, name, token_hash)
  values (learner, btrim(create_agent_token.name), private.hash_token(token));
  return token;
end;
$$;

-- "Apagar meus dados": everything study-related goes; the account itself stays
-- (deleting an auth user needs the service role, outside the reach of the web app).
create function public.delete_my_data() returns void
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
-- Called by the MCP server (anon key + personal token, or the user's JWT + null token)
-- ---------------------------------------------------------------------------

create function public.agent_get_context(token text) returns jsonb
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
    'limits', private.limits()
  );
end;
$$;

create function public.agent_list_questions(token text, concept_id text) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', q.id,
      'conceptId', q.concept_id,
      'prompt', q.prompt,
      'code', q.code,
      'correctAnswer', q.correct_answer,
      'wrongAnswers', q.wrong_answers,
      'explanation', q.explanation,
      'createdAt', q.created_at
    ) order by q.created_at)
    from public.questions as q
    where q.user_id = learner and q.concept_id = agent_list_questions.concept_id and q.retired_at is null
  ), '[]'::jsonb);
end;
$$;

-- All or nothing: one invalid question rejects the whole batch, with its index in the error.
create function public.agent_create_questions(token text, questions jsonb) returns jsonb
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
begin
  if jsonb_typeof(questions) is distinct from 'array' or jsonb_array_length(questions) = 0 then
    raise exception 'questions must be a non-empty array' using errcode = 'invalid_parameter_value';
  end if;

  for item in select value from jsonb_array_elements(questions) loop
    begin
      if jsonb_typeof(item) <> 'object' then
        raise exception 'must be an object' using errcode = 'invalid_parameter_value';
      end if;
      insert into public.questions (user_id, concept_id, prompt, code, correct_answer, wrong_answers, explanation, source)
      values (
        learner,
        private.json_text(item, 'conceptId'),
        private.json_text(item, 'prompt'),
        -- Code keeps its indentation; only an all-blank code block becomes null.
        case when btrim(coalesce(item ->> 'code', '')) = '' then null else item ->> 'code' end,
        private.json_text(item, 'correctAnswer'),
        private.json_text_array(item, 'wrongAnswers'),
        private.json_text(item, 'explanation'),
        'agent'
      )
      returning id into created;
    exception when others then
      raise exception 'questions[%] rejected: %', position, sqlerrm using errcode = sqlstate;
    end;
    ids := ids || to_jsonb(created);
    position := position + 1;
  end loop;

  return ids;
end;
$$;

create function public.agent_retire_question(token text, question_id uuid) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
begin
  update public.questions as q
     set retired_at = now()
   where q.id = agent_retire_question.question_id and q.user_id = learner and q.retired_at is null;
  if not found then
    raise exception 'question not found: %', question_id using errcode = 'no_data_found';
  end if;
end;
$$;

-- Adds a personal concept and returns its id (`slug.xxxxxx`). It goes into the track's last chapter,
-- 'personal'. Agents written before tracks existed send `area`; every old area id is a track id.
create function public.agent_add_concept(token text, concept jsonb) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
  slug text := private.json_text(concept, 'slug');
  concept_track text := coalesce(private.json_text(concept, 'track'), private.json_text(concept, 'area'));
  prerequisites text[] := private.json_text_array(concept, 'prerequisites');
  new_id text;
  unknown text;
begin
  if slug is null or slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(slug) > 60 then
    raise exception 'slug must be lowercase letters, digits and hyphens (max 60)' using errcode = 'invalid_parameter_value';
  end if;

  select p into unknown from unnest(prerequisites) as p where not private.concept_visible(p, learner) limit 1;
  if unknown is not null then
    raise exception 'unknown prerequisite: %', unknown using errcode = 'foreign_key_violation';
  end if;

  new_id := public.personal_concept_id(slug, learner);
  insert into public.concepts (id, owner_id, track, chapter, title, summary, position, prerequisites)
  values (
    new_id, learner, concept_track, 'personal',
    private.json_text(concept, 'title'),
    coalesce(private.json_text(concept, 'summary'), ''),
    -- After everything already in the track, so personal concepts follow the catalog.
    (select coalesce(max(c.position), 0) + 1 from public.concepts as c
      where c.track = concept_track and (c.owner_id is null or c.owner_id = learner)),
    prerequisites
  );
  return new_id;
exception when unique_violation then
  raise exception 'concept already exists: %', new_id using errcode = 'unique_violation';
end;
$$;

create function public.agent_add_journal(token text, entry jsonb) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  learner uuid := private.agent_user(token);
  created uuid;
begin
  insert into public.journal (user_id, concept_id, kind, text, learner_words)
  values (
    learner,
    private.json_text(entry, 'conceptId'),
    private.json_text(entry, 'kind'),
    private.json_text(entry, 'text'),
    coalesce((entry ->> 'learnerWords')::boolean, false)
  )
  returning id into created;
  return created;
end;
$$;

-- null leaves a field unchanged. study_tracks is deduped and put in map order; the table check
-- rejects unknown tracks.
create function public.agent_update_profile(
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
              order by array_position(array['web', 'css', 'js', 'browser', 'ts', 'react', 'git', 'tools', 'testing', 'backend', 'craft', 'career'], t) nulls last, t
           )
         end
   where p.user_id = learner;
end;
$$;

-- Default privileges would expose these to everyone; grant exactly what each caller needs.
-- The agent_* RPCs go to `anon` (personal token path) and to `authenticated` (OAuth path: the
-- remote MCP server forwards the learner's JWT and passes `token => null`).
revoke all on function
  public.create_agent_token(text),
  public.delete_my_data(),
  public.agent_get_context(text),
  public.agent_list_questions(text, text),
  public.agent_create_questions(text, jsonb),
  public.agent_retire_question(text, uuid),
  public.agent_add_concept(text, jsonb),
  public.agent_add_journal(text, jsonb),
  public.agent_update_profile(text, text, text[], text[])
from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

grant execute on function public.create_agent_token(text), public.delete_my_data() to authenticated;
grant execute on function
  public.agent_get_context(text),
  public.agent_list_questions(text, text),
  public.agent_create_questions(text, jsonb),
  public.agent_retire_question(text, uuid),
  public.agent_add_concept(text, jsonb),
  public.agent_add_journal(text, jsonb),
  public.agent_update_profile(text, text, text[], text[])
to anon, authenticated;
