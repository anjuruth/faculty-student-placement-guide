"use server";

import { redirect } from "next/navigation";

import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import {
  parseQuestionWorkbook,
  validateQuestionDraft,
  type QuestionDraft,
} from "@/lib/questions/excel";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

function isQuestionDraft(value: unknown): value is QuestionDraft {
  if (typeof value !== "object" || value === null) return false;

  const question = value as Record<string, unknown>;
  return (
    Number.isInteger(question.sourceRow) &&
    typeof question.question_text === "string" &&
    typeof question.option_a === "string" &&
    typeof question.option_b === "string" &&
    typeof question.option_c === "string" &&
    typeof question.option_d === "string" &&
    typeof question.correct_answer === "string" &&
    typeof question.justification === "string"
  );
}

export async function createQuestionBank(formData: FormData) {
  if (!getSupabaseConfig()) {
    redirect("/faculty/question-banks/new?error=setup");
  }

  const nameValue = formData.get("bank_name");
  const fileValue = formData.get("file");
  const questionsValue = formData.get("questions");
  const bankName = typeof nameValue === "string" ? nameValue.trim() : "";

  if (
    bankName.length < 1 ||
    bankName.length > 120 ||
    !(fileValue instanceof File) ||
    typeof questionsValue !== "string"
  ) {
    redirect("/faculty/question-banks/new?error=invalid");
  }

  const extension = fileValue.name.split(".").at(-1)?.toLowerCase();
  if (
    (extension !== "xlsx" && extension !== "xls") ||
    fileValue.size === 0 ||
    fileValue.size > MAX_FILE_SIZE
  ) {
    redirect("/faculty/question-banks/new?error=file");
  }

  let editedQuestions: unknown;
  try {
    editedQuestions = JSON.parse(questionsValue);
  } catch {
    redirect("/faculty/question-banks/new?error=invalid");
  }

  if (
    !Array.isArray(editedQuestions) ||
    editedQuestions.length === 0 ||
    editedQuestions.length > 500 ||
    !editedQuestions.every(isQuestionDraft)
  ) {
    redirect("/faculty/question-banks/new?error=invalid");
  }

  const parsedWorkbook = parseQuestionWorkbook(await fileValue.arrayBuffer());
  if (parsedWorkbook.error) {
    redirect("/faculty/question-banks/new?error=excel");
  }

  const originalRowNumbers = new Set(
    parsedWorkbook.questions.map((question) => question.sourceRow),
  );
  const sourceRows = new Set<number>();
  const questions = editedQuestions as QuestionDraft[];

  if (
    questions.some(
      (question) =>
        !originalRowNumbers.has(question.sourceRow) ||
        validateQuestionDraft(question).length > 0,
    )
  ) {
    redirect("/faculty/question-banks/new?error=invalid");
  }

  questions.forEach((question) => sourceRows.add(question.sourceRow));
  if (sourceRows.size !== questions.length) {
    redirect("/faculty/question-banks/new?error=invalid");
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
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "faculty") {
    redirect("/student/dashboard");
  }

  const filePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
  const { error: uploadError } = await supabase.storage
    .from("question-banks")
    .upload(filePath, fileValue, {
      contentType:
        extension === "xlsx"
          ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          : "application/vnd.ms-excel",
      upsert: false,
    });

  if (uploadError) {
    redirect("/faculty/question-banks/new?error=storage");
  }

  const { data: bank, error: bankError } = await supabase
    .from("question_banks")
    .insert({
      faculty_id: user.id,
      bank_name: bankName,
      excel_file_path: filePath,
    })
    .select("id")
    .single();

  if (bankError || !bank) {
    const { error: cleanupError } = await supabase.storage
      .from("question-banks")
      .remove([filePath]);
    if (cleanupError) {
      console.error("Could not remove an unlinked question-bank upload.", cleanupError);
    }
    redirect("/faculty/question-banks/new?error=database");
  }

  const { error: questionError } = await supabase.from("questions").insert(
    questions.map((question) => ({
      question_bank_id: bank.id,
      question_text: question.question_text.trim(),
      option_a: question.option_a.trim(),
      option_b: question.option_b.trim(),
      option_c: question.option_c.trim(),
      option_d: question.option_d.trim(),
      correct_answer: question.correct_answer.trim().toUpperCase(),
      justification: question.justification.trim() || null,
    })),
  );

  if (questionError) {
    const { error: bankCleanupError } = await supabase
      .from("question_banks")
      .delete()
      .eq("id", bank.id);
    const { error: fileCleanupError } = await supabase.storage
      .from("question-banks")
      .remove([filePath]);
    if (bankCleanupError || fileCleanupError) {
      console.error("Could not completely roll back a question-bank import.", {
        bankCleanupError,
        fileCleanupError,
      });
    }
    redirect("/faculty/question-banks/new?error=database");
  }

  redirect(`/faculty/question-banks/new?imported=${questions.length}`);
}
