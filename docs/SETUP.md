# CampusPrep setup

CampusPrep is a Next.js App Router application for faculty-led MCQ placement
preparation. It uses TypeScript, Tailwind CSS, Supabase Auth/PostgreSQL/Storage,
and SheetJS for Excel question banks.

> **Current implementation stage:** The responsive landing page, student
> registration/login, role-specific dashboard entry points, secure Excel
> question-bank import with editable preview, database schema, row-level
> security, and server-side exam start/save/score functions are in place. The
> exam-authoring, timed exam UI, results, and leaderboard workflows are the
> next implementation stages. Those require a configured Supabase project to
> verify end-to-end.

## 1. Open and run the project

1. Install [Node.js LTS](https://nodejs.org/) and [Git](https://git-scm.com/).
2. Clone this repository and open its folder in Visual Studio Code:

   ```bash
   git clone https://github.com/anjuruth/faculty-student-placement-guide.git
   cd faculty-student-placement-guide
   code .
   ```

3. Install packages and start the local development server:

   ```bash
   npm install
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

## 2. Create and connect Supabase

1. Create a project at [supabase.com/dashboard](https://supabase.com/dashboard).
   Save the database password securely; it is not needed in the browser app.
2. In the Supabase project, open **Project Settings → API**. Copy the Project
   URL and the **publishable key** (or legacy `anon` key). Do not use the
   `service_role`/secret key in this application.
3. In the repository root, copy `.env.example` to `.env.local` and replace the
   two placeholder values:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
   ```

   `.env.local` is ignored by Git. Restart `npm run dev` after changing it.
4. In Supabase, open **SQL Editor → New query**, paste the contents of
   `supabase/migrations/20261209120000_initial_schema.sql`, and run it. This
   creates the tables, starter departments/semesters, private question-bank
   storage bucket, RLS policies, safe student-facing views, and exam RPCs.
5. In **Authentication → URL Configuration**, set the local site URL to
   `http://localhost:3000`. Add your deployed Vercel URL to the redirect allow
   list when you deploy.
6. If email confirmation is enabled, confirm the registration email before
   signing in. The Auth trigger creates a student-only profile and stores the
   academic details supplied during registration. Students cannot access exams
   until staff verify those details.

## 3. Provision a faculty account

Faculty accounts are intentionally **not self-registered**. An administrator
creates the user in **Authentication → Users → Add user**. Then run the
following SQL in the SQL Editor, replacing both values with that user's Auth
UUID and full name:

```sql
update public.profiles
set full_name = 'Faculty Name', role = 'faculty'
where id = 'AUTH-USER-UUID';

insert into public.faculty_profiles (user_id)
values ('AUTH-USER-UUID')
on conflict (user_id) do nothing;
```

Only the administrator should run this SQL. The public registration endpoint
always creates a student role, regardless of user-supplied metadata.

## 4. Verify a student academic profile

After checking a student's department, admission year, academic year, and
semester against college records, an administrator can enable exam access:

```sql
update public.student_profiles
set academic_verified = true
where user_id = 'STUDENT-AUTH-USER-UUID';
```

Students can read their own academic details but cannot change the department or
semester themselves. This keeps exam assignment filters tied to verified records.

## 5. Verify the setup

```bash
npm test
npm run lint
npm run build
```

Open `/signup`, register a student with a department and semester, and sign in
at `/login`. Faculty accounts use the same login page and are sent to their
faculty dashboard after the administrator provisions them.

## 6. Deploy to Vercel

1. Push this repository to GitHub and import it from
   [vercel.com/new](https://vercel.com/new).
2. In Vercel **Project Settings → Environment Variables**, add
   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Preview and
   Production.
3. Deploy, then add the Vercel production URL to Supabase's Auth URL
   configuration.
4. Never add a Supabase service-role/secret key to a `NEXT_PUBLIC_*` variable or
   browser code.

## Project map

```text
src/app/                 Next.js routes and server actions
src/lib/supabase/        Browser/server session configuration
supabase/migrations/     PostgreSQL schema, RLS, and exam functions
.env.example             Local environment variable names (no secrets)
```

For question-bank import, sign in with a faculty account and open
**Import Excel question bank** from the faculty dashboard. The form accepts
`.xlsx` and `.xls` files under 10 MB, previews up to 500 rows, validates the
required headers and answer letters, and saves accepted MCQs and the original
file to Supabase.

All current assessments are MCQ-only. Correct answers remain in the protected
`questions` table; students get prompt-only views. The database calculates
scores inside `submit_exam` and prevents direct student writes to attempts and
answers.
