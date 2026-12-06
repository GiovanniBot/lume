-- Explanations read the code aloud in plain language, lap by lap in loops: they need more room than 800 characters.
alter table public.questions drop constraint question_explanation_1_to_800_chars;
alter table public.questions
  add constraint question_explanation_1_to_2000_chars check (btrim(explanation) <> '' and char_length(explanation) <= 2000);
