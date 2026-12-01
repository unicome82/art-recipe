-- Cap saved prompt fields so one account cannot store oversized rows.
-- NOT VALID enforces the limits on new writes without failing on any existing row.
alter table public.prompts
  add constraint prompts_subject_length check (char_length(subject) <= 500) not valid,
  add constraint prompts_options_size check (octet_length(options::text) <= 32768) not valid,
  add constraint prompts_typography_size check (octet_length(typography::text) <= 1024) not valid;
