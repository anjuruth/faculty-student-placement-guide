import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { signOut } from "@/app/auth/actions";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function FacultyDashboardContent() {
  if (!getSupabaseConfig()) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <h1>Connect Supabase to continue</h1>
          <p className="auth-intro">
            Add the project URL and publishable key from your Supabase project to
            load a faculty dashboard.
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

  if (!profile || profile.role !== "faculty") {
    redirect(profile?.role === "student" ? "/student/dashboard" : "/login");
  }

  const [examResult, bankResult] = await Promise.all([
    supabase
      .from("exams")
      .select("id")
      .eq("faculty_id", user.id),
    supabase
      .from("question_banks")
      .select("id")
      .eq("faculty_id", user.id),
  ]);
  const bankIds = (bankResult.data ?? []).map((bank) => bank.id);
  const examIds = (examResult.data ?? []).map((exam) => exam.id);
  const [questionResult, attemptResult] = await Promise.all([
    bankIds.length > 0
      ? supabase
          .from("questions")
          .select("id", { count: "exact", head: true })
          .in("question_bank_id", bankIds)
      : Promise.resolve({ count: 0, error: null }),
    examIds.length > 0
      ? supabase
          .from("exam_attempts")
          .select("id", { count: "exact", head: true })
          .in("exam_id", examIds)
      : Promise.resolve({ count: 0, error: null }),
  ]);
  const loadError =
    examResult.error ||
    bankResult.error ||
    questionResult.error ||
    attemptResult.error;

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
        <p className="eyebrow">Faculty workspace</p>
        <h1>Welcome, {profile.full_name.split(" ")[0]}.</h1>
        <p className="dashboard-lede">
          Manage MCQ question banks and assessments for your students.
        </p>
        {loadError && (
          <p className="auth-notice auth-notice-error" role="alert">
            Dashboard statistics could not be loaded. Refresh the page or contact
            your administrator.
          </p>
        )}
        <div className="stat-grid">
          <article className="stat-card">
            <span>Exams created</span>
            <strong>{examResult.data?.length ?? 0}</strong>
          </article>
          <article className="stat-card">
            <span>Questions uploaded</span>
            <strong>{questionResult.count ?? 0}</strong>
          </article>
          <article className="stat-card">
            <span>Student attempts</span>
            <strong>{attemptResult.count ?? 0}</strong>
          </article>
        </div>
        <section className="empty-panel">
          <h2>Assessment tools</h2>
          <p>
            Upload an Excel question bank to get started. Exam creation and
            performance reporting will build on these verified MCQs.
          </p>
          <Link className="button button-dark dashboard-action" href="/faculty/question-banks/new">
            Import Excel question bank
          </Link>
        </section>
      </section>
    </main>
  );
}

export default function FacultyDashboardPage() {
  return (
    <Suspense fallback={<main className="dashboard-shell" />}>
      <FacultyDashboardContent />
    </Suspense>
  );
}
