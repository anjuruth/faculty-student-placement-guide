create extension if not exists pgcrypto;

create type public.profile_role as enum ('student', 'faculty');

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  department_name text not null unique check (char_length(trim(department_name)) between 2 and 100)
);

create table public.semesters (
  id uuid primary key default gen_random_uuid(),
  semester_number smallint not null unique check (semester_number between 1 and 12)
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 100),
  email text not null,
  role public.profile_role not null default 'student',
  created_at timestamptz not null default now()
);

create table public.student_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  admission_year smallint not null check (admission_year between 2000 and 2100),
  department_id uuid not null references public.departments (id),
  academic_year smallint not null check (academic_year between 1 and 8),
  semester_id uuid not null references public.semesters (id),
  academic_verified boolean not null default false
);

create table public.faculty_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  faculty_details jsonb not null default '{}'::jsonb
);

create table public.question_banks (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles (id) on delete cascade,
  bank_name text not null check (char_length(trim(bank_name)) between 1 and 120),
  excel_file_path text,
  created_at timestamptz not null default now(),
  unique (faculty_id, bank_name)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  question_bank_id uuid not null references public.question_banks (id) on delete cascade,
  question_text text not null check (char_length(trim(question_text)) > 0),
  option_a text not null check (char_length(trim(option_a)) > 0),
  option_b text not null check (char_length(trim(option_b)) > 0),
  option_c text not null check (char_length(trim(option_c)) > 0),
  option_d text not null check (char_length(trim(option_d)) > 0),
  correct_answer char(1) not null check (correct_answer in ('A', 'B', 'C', 'D')),
  justification text,
  created_at timestamptz not null default now()
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  faculty_id uuid not null references public.profiles (id) on delete cascade,
  exam_name text not null check (char_length(trim(exam_name)) between 1 and 160),
  exam_category text not null check (char_length(trim(exam_category)) between 1 and 100),
  description text not null default '',
  duration integer not null check (duration between 1 and 1440),
  total_marks numeric(8, 2) not null check (total_marks > 0),
  marks_per_question numeric(8, 2) not null check (marks_per_question > 0),
  negative_marks numeric(8, 2) not null default 0 check (negative_marks >= 0),
  start_time timestamptz not null,
  end_time timestamptz not null,
  max_attempts smallint not null default 1 check (max_attempts between 1 and 20),
  is_published boolean not null default false,
  allow_answer_review boolean not null default false,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table public.exam_departments (
  exam_id uuid not null references public.exams (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  primary key (exam_id, department_id)
);

create table public.exam_semesters (
  exam_id uuid not null references public.exams (id) on delete cascade,
  semester_id uuid not null references public.semesters (id) on delete cascade,
  primary key (exam_id, semester_id)
);

create table public.exam_academic_years (
  exam_id uuid not null references public.exams (id) on delete cascade,
  academic_year smallint not null check (academic_year between 1 and 8),
  primary key (exam_id, academic_year)
);

create table public.exam_questions (
  exam_id uuid not null references public.exams (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  position integer not null check (position > 0),
  primary key (exam_id, question_id),
  unique (exam_id, position)
);

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  start_time timestamptz not null default now(),
  submission_time timestamptz,
  score numeric(8, 2),
  status text not null default 'in_progress'
    check (status in ('in_progress', 'completed')),
  created_at timestamptz not null default now(),
  check (
    (status = 'in_progress' and submission_time is null and score is null)
    or (status = 'completed' and submission_time is not null and score is not null)
  )
);

create index exam_attempts_student_exam_idx
  on public.exam_attempts (student_id, exam_id);
create index exams_schedule_idx on public.exams (is_published, start_time, end_time);
create index questions_bank_idx on public.questions (question_bank_id);

create table public.student_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.exam_attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  selected_answer char(1) not null check (selected_answer in ('A', 'B', 'C', 'D')),
  is_correct boolean,
  answered_at timestamptz not null default now(),
  unique (attempt_id, question_id)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), 'New student'),
    new.email,
    'student'
  );

  if new.raw_user_meta_data ?& array[
    'admission_year', 'department_id', 'academic_year', 'semester_id'
  ] then
    insert into public.student_profiles (
      user_id, admission_year, department_id, academic_year, semester_id
    )
    values (
      new.id,
      (new.raw_user_meta_data ->> 'admission_year')::smallint,
      (new.raw_user_meta_data ->> 'department_id')::uuid,
      (new.raw_user_meta_data ->> 'academic_year')::smallint,
      (new.raw_user_meta_data ->> 'semester_id')::uuid
    );
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_faculty()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'faculty'
  );
$$;

create or replace function public.owns_question_bank(bank_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.question_banks
    where id = bank_id and faculty_id = (select auth.uid())
  );
$$;

create or replace function public.owns_exam(target_exam_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.exams
    where id = target_exam_id and faculty_id = (select auth.uid())
  );
$$;

alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.faculty_profiles enable row level security;
alter table public.departments enable row level security;
alter table public.semesters enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;
alter table public.exams enable row level security;
alter table public.exam_departments enable row level security;
alter table public.exam_semesters enable row level security;
alter table public.exam_academic_years enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.student_answers enable row level security;

create policy "Profiles can be read by their owner"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "Students can update their own name"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

create policy "Students can read their own academic profile"
  on public.student_profiles for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Faculty can read their own profile"
  on public.faculty_profiles for select to authenticated
  using (user_id = (select auth.uid()) and public.is_faculty());
create policy "Faculty can update their own profile"
  on public.faculty_profiles for update to authenticated
  using (user_id = (select auth.uid()) and public.is_faculty())
  with check (user_id = (select auth.uid()) and public.is_faculty());

create policy "Academic options are readable"
  on public.departments for select to anon, authenticated using (true);
create policy "Semester options are readable"
  on public.semesters for select to anon, authenticated using (true);

create policy "Faculty manage their question banks"
  on public.question_banks for all to authenticated
  using (faculty_id = (select auth.uid()) and public.is_faculty())
  with check (faculty_id = (select auth.uid()) and public.is_faculty());

create policy "Faculty manage questions in their banks"
  on public.questions for all to authenticated
  using (public.owns_question_bank(question_bank_id) and public.is_faculty())
  with check (public.owns_question_bank(question_bank_id) and public.is_faculty());

create policy "Faculty manage their exams"
  on public.exams for all to authenticated
  using (faculty_id = (select auth.uid()) and public.is_faculty())
  with check (faculty_id = (select auth.uid()) and public.is_faculty());

create policy "Faculty manage their exam departments"
  on public.exam_departments for all to authenticated
  using (public.owns_exam(exam_id) and public.is_faculty())
  with check (public.owns_exam(exam_id) and public.is_faculty());
create policy "Faculty manage their exam semesters"
  on public.exam_semesters for all to authenticated
  using (public.owns_exam(exam_id) and public.is_faculty())
  with check (public.owns_exam(exam_id) and public.is_faculty());
create policy "Faculty manage their exam academic years"
  on public.exam_academic_years for all to authenticated
  using (public.owns_exam(exam_id) and public.is_faculty())
  with check (public.owns_exam(exam_id) and public.is_faculty());
create policy "Faculty manage their exam questions"
  on public.exam_questions for all to authenticated
  using (public.owns_exam(exam_id) and public.is_faculty())
  with check (
    public.owns_exam(exam_id)
    and public.is_faculty()
    and public.owns_question_bank(
      (select question_bank_id from public.questions where id = question_id)
    )
  );

create policy "Students and faculty can read permitted attempts"
  on public.exam_attempts for select to authenticated
  using (
    student_id = (select auth.uid())
    or public.owns_exam(exam_id)
  );

create policy "Students can read reviewed answers after completion"
  on public.student_answers for select to authenticated
  using (
    exists (
      select 1
      from public.exam_attempts attempt
      join public.exams exam on exam.id = attempt.exam_id
      where attempt.id = attempt_id
        and attempt.status = 'completed'
        and (
          (attempt.student_id = (select auth.uid()) and exam.allow_answer_review)
          or public.owns_exam(attempt.exam_id)
        )
    )
  );

create view public.student_available_exams
with (security_barrier = true)
as
select
  exam.id as exam_id,
  exam.exam_name,
  exam.exam_category,
  exam.description,
  exam.duration,
  exam.total_marks,
  exam.marks_per_question,
  exam.negative_marks,
  exam.start_time,
  exam.end_time,
  exam.max_attempts,
  exam.allow_answer_review,
  count(exam_question.question_id)::integer as question_count
from public.exams exam
join public.student_profiles student on student.user_id = (select auth.uid())
join public.profiles profile
  on profile.id = student.user_id and profile.role = 'student'
left join public.exam_questions exam_question on exam_question.exam_id = exam.id
where exam.is_published
  and student.academic_verified
  and (
    not exists (
      select 1 from public.exam_departments filter
      where filter.exam_id = exam.id
    )
    or exists (
      select 1 from public.exam_departments filter
      where filter.exam_id = exam.id
        and filter.department_id = student.department_id
    )
  )
  and (
    not exists (
      select 1 from public.exam_semesters filter
      where filter.exam_id = exam.id
    )
    or exists (
      select 1 from public.exam_semesters filter
      where filter.exam_id = exam.id
        and filter.semester_id = student.semester_id
    )
  )
  and (
    not exists (
      select 1 from public.exam_academic_years filter
      where filter.exam_id = exam.id
    )
    or exists (
      select 1 from public.exam_academic_years filter
      where filter.exam_id = exam.id
        and filter.academic_year = student.academic_year
    )
  )
group by exam.id;

grant select on public.student_available_exams to authenticated;

create view public.student_exam_questions
with (security_barrier = true)
as
select
  attempt.id as attempt_id,
  question.id as question_id,
  exam_question.position,
  question.question_text,
  question.option_a,
  question.option_b,
  question.option_c,
  question.option_d
from public.exam_attempts attempt
join public.exam_questions exam_question on exam_question.exam_id = attempt.exam_id
join public.questions question on question.id = exam_question.question_id
where attempt.student_id = (select auth.uid())
  and attempt.status = 'in_progress'
  and exists (
    select 1 from public.profiles profile
    where profile.id = attempt.student_id and profile.role = 'student'
  )
  and now() < attempt.start_time
    + make_interval(mins => (
      select exam.duration from public.exams exam where exam.id = attempt.exam_id
    ));

grant select on public.student_exam_questions to authenticated;

create view public.student_attempt_answers
with (security_barrier = true)
as
select answer.attempt_id, answer.question_id, answer.selected_answer
from public.student_answers answer
join public.exam_attempts attempt on attempt.id = answer.attempt_id
where attempt.student_id = (select auth.uid())
  and attempt.status = 'in_progress'
  and exists (
    select 1 from public.profiles profile
    where profile.id = attempt.student_id and profile.role = 'student'
  );

grant select on public.student_attempt_answers to authenticated;

create or replace function public.start_exam(target_exam_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_student public.student_profiles%rowtype;
  target_exam public.exams%rowtype;
  new_attempt_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'student'
  ) then
    raise exception 'Only student accounts can start exams';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(target_exam_id::text || (select auth.uid())::text, 0)
  );

  select * into current_student
  from public.student_profiles
  where user_id = (select auth.uid());
  if not found then
    raise exception 'Student profile not found';
  end if;
  if not current_student.academic_verified then
    raise exception 'Academic profile must be verified before taking exams';
  end if;

  select * into target_exam
  from public.exams
  where id = target_exam_id and is_published;
  if not found or now() < target_exam.start_time or now() > target_exam.end_time then
    raise exception 'Exam is not available';
  end if;

  if exists (
    select 1 from public.exam_departments
    where exam_id = target_exam_id
  ) and not exists (
    select 1 from public.exam_departments
    where exam_id = target_exam_id
      and department_id = current_student.department_id
  ) then
    raise exception 'Exam is not assigned to your department';
  end if;

  if exists (
    select 1 from public.exam_semesters
    where exam_id = target_exam_id
  ) and not exists (
    select 1 from public.exam_semesters
    where exam_id = target_exam_id
      and semester_id = current_student.semester_id
  ) then
    raise exception 'Exam is not assigned to your semester';
  end if;

  if exists (
    select 1 from public.exam_academic_years
    where exam_id = target_exam_id
  ) and not exists (
    select 1 from public.exam_academic_years
    where exam_id = target_exam_id
      and academic_year = current_student.academic_year
  ) then
    raise exception 'Exam is not assigned to your academic year';
  end if;

  if exists (
    select 1 from public.exam_attempts
    where exam_id = target_exam_id
      and student_id = (select auth.uid())
      and status = 'in_progress'
  ) then
    raise exception 'An attempt is already in progress';
  end if;

  if (
    select count(*) from public.exam_attempts
    where exam_id = target_exam_id
      and student_id = (select auth.uid())
  ) >= target_exam.max_attempts then
    raise exception 'Maximum attempts reached';
  end if;

  if not exists (
    select 1 from public.exam_questions where exam_id = target_exam_id
  ) then
    raise exception 'Exam has no questions';
  end if;

  insert into public.exam_attempts (exam_id, student_id)
  values (target_exam_id, (select auth.uid()))
  returning id into new_attempt_id;

  return new_attempt_id;
end;
$$;

create or replace function public.save_exam_answer(
  target_attempt_id uuid,
  target_question_id uuid,
  answer char(1)
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_exam_id uuid;
  target_duration integer;
begin
  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'student'
  ) then
    raise exception 'Only student accounts can submit exam answers';
  end if;

  if answer not in ('A', 'B', 'C', 'D') then
    raise exception 'Answer must be A, B, C, or D';
  end if;

  select attempt.exam_id, exam.duration
  into target_exam_id, target_duration
  from public.exam_attempts attempt
  join public.exams exam on exam.id = attempt.exam_id
  where attempt.id = target_attempt_id
    and attempt.student_id = (select auth.uid())
    and attempt.status = 'in_progress';

  if not found
    or now() > (
      select start_time + make_interval(mins => target_duration)
      from public.exam_attempts where id = target_attempt_id
    ) then
    raise exception 'Attempt is not active';
  end if;

  if not exists (
    select 1 from public.exam_questions
    where exam_id = target_exam_id and question_id = target_question_id
  ) then
    raise exception 'Question is not part of this exam';
  end if;

  insert into public.student_answers (attempt_id, question_id, selected_answer)
  values (target_attempt_id, target_question_id, answer)
  on conflict (attempt_id, question_id)
  do update set selected_answer = excluded.selected_answer, answered_at = now();
end;
$$;

create or replace function public.submit_exam(target_attempt_id uuid)
returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_exam_id uuid;
  target_duration integer;
  final_score numeric(8, 2);
begin
  if not exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'student'
  ) then
    raise exception 'Only student accounts can submit exams';
  end if;

  select attempt.exam_id, exam.duration
  into target_exam_id, target_duration
  from public.exam_attempts attempt
  join public.exams exam on exam.id = attempt.exam_id
  where attempt.id = target_attempt_id
    and attempt.student_id = (select auth.uid())
    and attempt.status = 'in_progress';

  if not found then
    raise exception 'Attempt is not active';
  end if;

  update public.student_answers answer_row
  set is_correct = answer_row.selected_answer = question.correct_answer
  from public.questions question
  where answer_row.attempt_id = target_attempt_id
    and answer_row.question_id = question.id;

  select greatest(
    0,
    coalesce(sum(
      case
        when answer_row.id is null then 0
        when answer_row.is_correct then exam.marks_per_question
        else -exam.negative_marks
      end
    ), 0)
  )::numeric(8, 2)
  into final_score
  from public.exams exam
  left join public.student_answers answer_row
    on answer_row.attempt_id = target_attempt_id
  where exam.id = target_exam_id;

  update public.exam_attempts
  set status = 'completed',
      score = final_score,
      submission_time = least(
        now(),
        start_time + make_interval(mins => target_duration)
      )
  where id = target_attempt_id;

  return final_score;
end;
$$;

revoke all on function public.start_exam(uuid) from public;
revoke all on function public.save_exam_answer(uuid, uuid, char) from public;
revoke all on function public.submit_exam(uuid) from public;
grant execute on function public.start_exam(uuid) to authenticated;
grant execute on function public.save_exam_answer(uuid, uuid, char) to authenticated;
grant execute on function public.submit_exam(uuid) to authenticated;

insert into public.departments (department_name) values
  ('Computer Science / CSE'),
  ('Artificial Intelligence / AI'),
  ('Civil Engineering'),
  ('Mechanical Engineering')
on conflict (department_name) do nothing;

insert into public.semesters (semester_number)
select generate_series(1, 8)::smallint
on conflict (semester_number) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'question-banks',
  'question-banks',
  false,
  10485760,
  array[
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel'
  ]
)
on conflict (id) do nothing;

create policy "Faculty upload their own question-bank spreadsheets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'question-banks'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_faculty()
  );

create policy "Faculty read their own question-bank spreadsheets"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'question-banks'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_faculty()
  );

create policy "Faculty delete their own question-bank spreadsheets"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'question-banks'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_faculty()
  );
