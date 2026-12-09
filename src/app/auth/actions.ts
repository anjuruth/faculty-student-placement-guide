"use server";

import { redirect } from "next/navigation";

import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signIn(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/login?error=setup");
  }

  const email = formString(formData, "email");
  const password = formString(formData, "password");

  if (!email || !password) {
    redirect("/login?error=invalid");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    redirect("/login?error=invalid");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();

  if (profileError || !profile) {
    await supabase.auth.signOut();
    redirect("/login?error=profile");
  }

  redirect(profile.role === "faculty" ? "/faculty/dashboard" : "/student/dashboard");
}

export async function signUpStudent(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/signup?error=setup");
  }

  const fullName = formString(formData, "full_name");
  const email = formString(formData, "email");
  const password = formString(formData, "password");
  const admissionYear = Number(formString(formData, "admission_year"));
  const departmentId = formString(formData, "department_id");
  const academicYear = Number(formString(formData, "academic_year"));
  const semesterId = formString(formData, "semester_id");

  if (
    fullName.length < 2 ||
    !email ||
    password.length < 8 ||
    !Number.isInteger(admissionYear) ||
    !departmentId ||
    !Number.isInteger(academicYear) ||
    !semesterId
  ) {
    redirect("/signup?error=invalid");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        admission_year: admissionYear,
        department_id: departmentId,
        academic_year: academicYear,
        semester_id: semesterId,
      },
    },
  });

  if (error) {
    redirect("/signup?error=registration");
  }

  redirect("/login?registered=1");
}

export async function signOut() {
  if (getSupabaseConfig()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }

  redirect("/");
}
