import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { UploadForm } from "@/app/faculty/question-banks/new/upload-form";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function NewQuestionBankContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; imported?: string }>;
}) {
  const params = await searchParams;

  if (!getSupabaseConfig()) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <h1>Connect Supabase to continue</h1>
          <p className="auth-intro">
            Add the project settings described in docs/SETUP.md before importing.
          </p>
        </section>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "faculty") {
    redirect(profile?.role === "student" ? "/student/dashboard" : "/login");
  }

  const imported = Number(params.imported);

  return (
    <main className="dashboard-shell">
      <header className="dashboard-topbar">
        <Link aria-label="CampusPrep home" className="brand" href="/">
          <span className="brand-mark">C</span>
          <span>CampusPrep</span>
        </Link>
        <Link className="text-link" href="/faculty/dashboard">
          Back to dashboard
        </Link>
      </header>
      <section className="dashboard-content">
        <p className="eyebrow">Faculty workspace</p>
        <h1>Import an MCQ question bank</h1>
        <p className="dashboard-lede">
          Upload an Excel workbook, review each question, fix or remove rows, and
          save the verified questions to your private bank.
        </p>
        <UploadForm
          error={params.error}
          imported={
            Number.isInteger(imported) && imported > 0 ? imported : undefined
          }
        />
      </section>
    </main>
  );
}

export default function NewQuestionBankPage(props: {
  searchParams: Promise<{ error?: string; imported?: string }>;
}) {
  return (
    <Suspense fallback={<main className="dashboard-shell" />}>
      <NewQuestionBankContent searchParams={props.searchParams} />
    </Suspense>
  );
}
