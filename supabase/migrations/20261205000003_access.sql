-- Who can do what. Supabase grants anon/authenticated everything in `public` by default,
-- so start from nothing and grant only what the web app needs. Column-level grants keep
-- learners away from columns the server owns (user_id, created_at, token_hash, ...).
-- RLS then limits every row to its owner: user_id = auth.uid().

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;

-- CHECK constraints call these while the learner writes, so they stay executable.
grant execute on function
  public.normalize_option(text),
  public.texts_within(text[], integer),
  public.options_are_distinct(text, text[]),
  public.personal_concept_id(text, uuid)
to anon, authenticated;

alter table public.concepts enable row level security;
alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.mastery enable row level security;
alter table public.answers enable row level security;
alter table public.journal enable row level security;
alter table public.study_days enable row level security;
alter table public.agent_tokens enable row level security;
alter table private.rate_limits enable row level security;

-- concepts: the global catalog plus the learner's own personal concepts.
grant select on public.concepts to authenticated;
grant insert (id, owner_id, track, chapter, title, summary, position, prerequisites) on public.concepts to authenticated;
create policy concepts_select on public.concepts for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy concepts_insert on public.concepts for insert to authenticated
  with check (owner_id = (select auth.uid()));

-- profiles: created by the signup trigger; the learner reads and edits their own.
grant select on public.profiles to authenticated;
grant update (display_name, learning_profile, interests, daily_goal, reminder_time, timezone, study_tracks)
  on public.profiles to authenticated;
create policy profiles_select on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- questions: created by the agent (or imported); the learner may only retire them.
grant select on public.questions to authenticated;
grant insert (concept_id, prompt, code, correct_answer, wrong_answers, explanation, source)
  on public.questions to authenticated;
grant update (retired_at) on public.questions to authenticated;
create policy questions_select on public.questions for select to authenticated
  using (user_id = (select auth.uid()));
create policy questions_insert on public.questions for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy questions_update on public.questions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- mastery: written by the review screen (insert or upsert).
grant select on public.mastery to authenticated;
grant insert (concept_id, box, due_on, correct_count, wrong_count, last_question_id, last_reviewed_at),
  update (box, due_on, correct_count, wrong_count, last_question_id, last_reviewed_at)
  on public.mastery to authenticated;
create policy mastery_select on public.mastery for select to authenticated
  using (user_id = (select auth.uid()));
create policy mastery_insert on public.mastery for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy mastery_update on public.mastery for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- answers: an append-only log.
grant select on public.answers to authenticated;
grant insert (question_id, correct, chosen_answer, duration_ms, answered_at) on public.answers to authenticated;
create policy answers_select on public.answers for select to authenticated
  using (user_id = (select auth.uid()));
create policy answers_insert on public.answers for insert to authenticated
  with check (user_id = (select auth.uid()));

-- journal: the learner can read, add and delete their own entries.
grant select, delete on public.journal to authenticated;
grant insert (concept_id, kind, text, learner_words) on public.journal to authenticated;
create policy journal_select on public.journal for select to authenticated
  using (user_id = (select auth.uid()));
create policy journal_insert on public.journal for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy journal_delete on public.journal for delete to authenticated
  using (user_id = (select auth.uid()));

-- study_days: maintained by the answers trigger; read-only for the learner.
grant select on public.study_days to authenticated;
create policy study_days_select on public.study_days for select to authenticated
  using (user_id = (select auth.uid()));

-- agent_tokens: created through create_agent_token(); the hash is never readable.
grant select (id, user_id, name, created_at, last_used_at, revoked_at) on public.agent_tokens to authenticated;
grant update (revoked_at) on public.agent_tokens to authenticated;
create policy agent_tokens_select on public.agent_tokens for select to authenticated
  using (user_id = (select auth.uid()));
create policy agent_tokens_update on public.agent_tokens for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
