import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { signOut } from "@/app/auth/actions";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function StudentDashboardContent() {
  if (!getSupabaseConfig()) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <h1>Connect Supabase to continue</h1>
          <p className="auth-intro">
            Add the project URL and publishable key from your Supabase project to
            load a student dashboard.
          </p>
          <Link className="button button-dark" href="/">
            Return home
          </Link>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "student") {
    redirect(profile?.role === "faculty" ? "/faculty/dashboard" : "/login");
  }

  const [studentResult, examCountResult, attemptResult] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("admission_year, academic_year, academic_verified, departments(department_name), semesters(semester_number)")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("student_available_exams").select("exam_id", { count: "exact", head: true }),
    supabase
      .from("exam_attempts")
      .select("id, score, submission_time")
      .eq("student_id", user.id)
      .eq("status", "completed")
      .order("submission_time", { ascending: false }),
  ]);
  const loadError =
    studentResult.error || examCountResult.error || attemptResult.error;
  const attempts = attemptResult.data ?? [];
  const highestScore = attempts.reduce(
    (highest, attempt) => Math.max(highest, attempt.score ?? 0),
    0,
  );
  const student = studentResult.data;
  const department = Array.isArray(student?.departments)
    ? student.departments[0]
    : student?.departments;
  const semester = Array.isArray(student?.semesters)
    ? student.semesters[0]
    : student?.semesters;

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link aria-label="CampusPrep home" className="brand" href="/">
          <span className="brand-mark">C</span>
          <span>CampusPrep</span>
        </Link>
        <form action={signOut}>
          <button className="signout-button" type="submit">
            Sign out
          </button>
        </form>
      </header>
      <section className="dashboard-content">
        <p className="eyebrow">Student workspace</p>
        <h1>Welcome, {profile.full_name.split(" ")[0]}.</h1>
        <p className="dashboard-lede">
          {department?.department_name ?? "Academic profile incomplete"}
          {student && semester
            ? ` · Year ${student.academic_year} · Semester ${semester.semester_number}`
            : ""}
        </p>
        {student && !student.academic_verified && (
          <p className="auth-notice auth-notice-success" role="status">
            Your account is ready. A college staff member must verify your
            academic details before assigned exams become available.
          </p>
        )}
        {loadError && (
          <p className="auth-notice auth-notice-error" role="alert">
            Dashboard information could not be loaded. Refresh the page or contact
            your administrator.
          </p>
        )}
        <div className="stat-grid">
          <article className="stat-card">
            <span>Available exams</span>
            <strong>{examCountResult.count ?? 0}</strong>
          </article>
          <article className="stat-card">
            <span>Completed attempts</span>
            <strong>{attempts.length}</strong>
          </article>
          <article className="stat-card">
            <span>Highest score</span>
            <strong>{attempts.length > 0 ? highestScore : "—"}</strong>
          </article>
        </div>
        <section className="empty-panel">
          <h2>Your assessment space</h2>
          <p>
            Exams assigned to your department and semester will appear here when
            faculty publishes them. Your scores are calculated and saved by the
            database after submission.
          </p>
        </section>
      </section>
    </main>
  );
}

export default function StudentDashboardPage() {
  return (
    <Suspense fallback={<main className="dashboard-shell" />}>
      <StudentDashboardContent />
    </Suspense>
  );
}
