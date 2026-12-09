import { Suspense } from "react";

import { SignupForm } from "@/app/auth/signup-form";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function SignupPageContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  let departments: { id: string; label: string }[] = [];
  let semesters: { id: string; label: string }[] = [];

  if (getSupabaseConfig()) {
    const supabase = await createClient();
    const [departmentResult, semesterResult] = await Promise.all([
      supabase.from("departments").select("id, department_name").order("department_name"),
      supabase.from("semesters").select("id, semester_number").order("semester_number"),
    ]);

    departments =
      departmentResult.data?.map(({ id, department_name }) => ({
        id,
        label: department_name,
      })) ?? [];
    semesters =
      semesterResult.data?.map(({ id, semester_number }) => ({
        id,
        label: `Semester ${semester_number}`,
      })) ?? [];
  }

  return (
    <SignupForm
      departments={departments}
      error={params.error}
      semesters={semesters}
    />
  );
}

export default function SignupPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<main className="auth-shell" />}>
      <SignupPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
