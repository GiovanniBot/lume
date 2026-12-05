-- Limits enforced by triggers. They run for every writer (the web app with the learner's JWT,
-- the agent RPCs, even a SQL console), so no client can go past them.
-- Trigger functions are SECURITY DEFINER because they read and prune rows the caller
-- may not see or delete; each one pins search_path to '' and qualifies every name.

-- The numbers, in one place. Mirrors LIMITS in packages/core/src/limits.ts
-- (a test compares them) and is returned to the agent by agent_get_context.
create function private.limits() returns jsonb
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
    'revokedAgentTokensKept', 20
  )
$$;

create function private.limit_of(name text) returns integer
language sql immutable parallel safe
set search_path = ''
as $$
  select (private.limits() ->> name)::integer
$$;

create function private.raise_limit(message text) returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'limit reached: %', message using errcode = 'check_violation';
end;
$$;

-- Serialises a learner's writes inside the transaction, so two parallel inserts
-- can't both pass a "count < limit" check.
create function private.lock_user(user_id uuid) returns void
language sql
set search_path = ''
as $$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(user_id::text, 0))
$$;

create function private.is_valid_timezone(name text) returns boolean
language sql stable
set search_path = ''
as $$
  select exists (select 1 from pg_catalog.pg_timezone_names as tz where tz.name = is_valid_timezone.name)
$$;

-- "Today" for a learner starts at local midnight.
create function private.local_day_start(user_id uuid) returns timestamptz
language sql stable
set search_path = ''
as $$
  select (date_trunc('day', now() at time zone p.timezone)) at time zone p.timezone
  from public.profiles as p
  where p.user_id = local_day_start.user_id
$$;

create function private.concept_visible(concept_id text, user_id uuid) returns boolean
language sql stable
set search_path = ''
as $$
  select exists (
    select 1 from public.concepts as c
    where c.id = concept_visible.concept_id
      and (c.owner_id is null or c.owner_id = concept_visible.user_id)
  )
$$;

-- Adds one to a fixed-window counter and fails past `max_count`.
-- When the failure aborts the transaction, the increment is rolled back too.
create function private.bump_rate(user_id uuid, kind text, window_start timestamptz, max_count integer, message text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  current_count integer;
begin
  insert into private.rate_limits as r (user_id, kind, window_start, count)
  values (bump_rate.user_id, bump_rate.kind, bump_rate.window_start, 1)
  on conflict on constraint rate_limits_pkey do update
    set count = case when r.window_start = excluded.window_start then r.count + 1 else 1 end,
        window_start = excluded.window_start
  returning r.count into current_count;

  if current_count > max_count then
    perform private.raise_limit(message);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create function private.profiles_before_write() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_valid_timezone(new.timezone) then
    raise exception 'unknown timezone: %', new.timezone using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create trigger profiles_before_write
before insert or update on public.profiles
for each row execute function private.profiles_before_write();

-- ---------------------------------------------------------------------------
-- concepts (personal)
-- ---------------------------------------------------------------------------

create function private.concepts_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owned integer;
begin
  new.created_at := now();
  if new.owner_id is null then
    return new; -- global catalog, written only by migrations
  end if;

  perform private.lock_user(new.owner_id);
  select count(*) into owned from public.concepts where owner_id = new.owner_id;
  if owned >= private.limit_of('personalConceptsPerUser') then
    perform private.raise_limit(format('at most %s personal concepts', private.limit_of('personalConceptsPerUser')));
  end if;
  return new;
end;
$$;

create trigger concepts_before_insert
before insert on public.concepts
for each row execute function private.concepts_before_insert();

-- ---------------------------------------------------------------------------
-- questions
-- ---------------------------------------------------------------------------

create function private.questions_before_write() returns trigger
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
  else
    new.id := old.id;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;

  if not private.concept_visible(new.concept_id, new.user_id) then
    raise exception 'unknown concept: %', new.concept_id using errcode = 'foreign_key_violation';
  end if;

  perform private.lock_user(new.user_id);

  if tg_op = 'INSERT' then
    perform private.bump_rate(
      new.user_id, 'questions_created', date_trunc('hour', now()),
      private.limit_of('questionsCreatedPerHour'),
      format('at most %s questions created per hour', private.limit_of('questionsCreatedPerHour'))
    );
  end if;

  -- Active-count limits apply whenever a question becomes (or stays) active somewhere new.
  becomes_active := new.retired_at is null and (
    tg_op = 'INSERT' or old.retired_at is not null or old.concept_id <> new.concept_id
  );
  if becomes_active then
    select count(*) filter (where q.concept_id = new.concept_id), count(*)
      into in_concept, in_total
      from public.questions as q
     where q.user_id = new.user_id and q.retired_at is null and q.id <> new.id;

    if in_concept >= private.limit_of('activeQuestionsPerConcept') then
      perform private.raise_limit(format('at most %s active questions per concept (%s)',
        private.limit_of('activeQuestionsPerConcept'), new.concept_id));
    end if;
    if in_total >= private.limit_of('activeQuestionsPerUser') then
      perform private.raise_limit(format('at most %s active questions', private.limit_of('activeQuestionsPerUser')));
    end if;
  end if;
  return new;
end;
$$;

create trigger questions_before_write
before insert or update on public.questions
for each row execute function private.questions_before_write();

-- Retired questions are kept for the answer history, but only the most recent ones.
create function private.questions_prune_retired() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.questions
   where id in (
     select q.id from public.questions as q
      where q.user_id = new.user_id and q.retired_at is not null
      order by q.retired_at desc, q.id desc
     offset private.limit_of('retiredQuestionsKept')
   );
  return null;
end;
$$;

create trigger questions_prune_retired
after update of retired_at on public.questions
for each row when (new.retired_at is not null and old.retired_at is null)
execute function private.questions_prune_retired();

-- ---------------------------------------------------------------------------
-- mastery
-- ---------------------------------------------------------------------------

create function private.mastery_before_write() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.concept_id := old.concept_id;
  end if;
  if not private.concept_visible(new.concept_id, new.user_id) then
    raise exception 'unknown concept: %', new.concept_id using errcode = 'foreign_key_violation';
  end if;
  if new.last_question_id is not null and not exists (
    select 1 from public.questions as q where q.id = new.last_question_id and q.user_id = new.user_id
  ) then
    raise exception 'unknown question: %', new.last_question_id using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger mastery_before_write
before insert or update on public.mastery
for each row execute function private.mastery_before_write();

-- ---------------------------------------------------------------------------
-- answers: concept comes from the question; each answer counts towards the streak
-- ---------------------------------------------------------------------------

create function private.answers_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  select q.concept_id into new.concept_id
    from public.questions as q
   where q.id = new.question_id and q.user_id = new.user_id;
  if not found then
    raise exception 'unknown question: %', new.question_id using errcode = 'foreign_key_violation';
  end if;
  -- Answers may be sent a little late (flaky connection), but never from the future.
  new.answered_at := least(coalesce(new.answered_at, now()), now());
  return new;
end;
$$;

create trigger answers_before_insert
before insert on public.answers
for each row execute function private.answers_before_insert();

create function private.answers_after_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.study_days as s (user_id, day, reviews)
  select new.user_id, (new.answered_at at time zone p.timezone)::date, 1
    from public.profiles as p
   where p.user_id = new.user_id
  on conflict (user_id, day) do update set reviews = s.reviews + 1;

  delete from public.answers
   where id in (
     select a.id from public.answers as a
      where a.user_id = new.user_id
      order by a.answered_at desc, a.id desc
     offset private.limit_of('answersKept')
   );
  return null;
end;
$$;

create trigger answers_after_insert
after insert on public.answers
for each row execute function private.answers_after_insert();

-- ---------------------------------------------------------------------------
-- journal
-- ---------------------------------------------------------------------------

create function private.journal_before_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.created_at := now();
  if new.concept_id is not null and not private.concept_visible(new.concept_id, new.user_id) then
    raise exception 'unknown concept: %', new.concept_id using errcode = 'foreign_key_violation';
  end if;
  perform private.lock_user(new.user_id);
  perform private.bump_rate(
    new.user_id, 'journal_entries', coalesce(private.local_day_start(new.user_id), date_trunc('day', now())),
    private.limit_of('journalEntriesPerDay'),
    format('at most %s journal entries per day', private.limit_of('journalEntriesPerDay'))
  );
  return new;
end;
$$;

create trigger journal_before_insert
before insert on public.journal
for each row execute function private.journal_before_insert();

create function private.journal_after_insert() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.journal
   where id in (
     select j.id from public.journal as j
      where j.user_id = new.user_id
      order by j.created_at desc, j.id desc
     offset private.limit_of('journalEntriesKept')
   );
  return null;
end;
$$;

create trigger journal_after_insert
after insert on public.journal
for each row execute function private.journal_after_insert();

-- ---------------------------------------------------------------------------
-- agent_tokens
-- ---------------------------------------------------------------------------

create function private.agent_tokens_before_write() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active integer;
begin
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.user_id := old.user_id;
    new.token_hash := old.token_hash;
    new.created_at := old.created_at;
    -- A revoked token stays revoked.
    new.revoked_at := coalesce(old.revoked_at, new.revoked_at);
    return new;
  end if;

  new.created_at := now();
  new.revoked_at := null;
  perform private.lock_user(new.user_id);
  select count(*) into active from public.agent_tokens where user_id = new.user_id and revoked_at is null;
  if active >= private.limit_of('activeAgentTokens') then
    perform private.raise_limit(format('at most %s active agent tokens', private.limit_of('activeAgentTokens')));
  end if;
  return new;
end;
$$;

create trigger agent_tokens_before_write
before insert or update on public.agent_tokens
for each row execute function private.agent_tokens_before_write();

create function private.agent_tokens_prune_revoked() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.agent_tokens
   where id in (
     select t.id from public.agent_tokens as t
      where t.user_id = new.user_id and t.revoked_at is not null
      order by t.revoked_at desc, t.id desc
     offset private.limit_of('revokedAgentTokensKept')
   );
  return null;
end;
$$;

create trigger agent_tokens_prune_revoked
after update of revoked_at on public.agent_tokens
for each row when (new.revoked_at is not null and old.revoked_at is null)
execute function private.agent_tokens_prune_revoked();
