import * as XLSX from "@e965/xlsx";

export type QuestionDraft = {
  sourceRow: number;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  justification: string;
};

export type WorkbookPreview = {
  error?: string;
  questions: QuestionDraft[];
};

const REQUIRED_HEADERS = [
  "question",
  "option a",
  "option b",
  "option c",
  "option d",
  "correct answer",
] as const;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_QUESTIONS = 500;

export function validateQuestionDraft(question: QuestionDraft) {
  const issues: string[] = [];

  if (!question.question_text.trim()) issues.push("Question is required.");
  if (!question.option_a.trim()) issues.push("Option A is required.");
  if (!question.option_b.trim()) issues.push("Option B is required.");
  if (!question.option_c.trim()) issues.push("Option C is required.");
  if (!question.option_d.trim()) issues.push("Option D is required.");
  if (!/^[ABCD]$/i.test(question.correct_answer.trim())) {
    issues.push("Correct answer must be A, B, C, or D.");
  }

  return issues;
}

export function parseQuestionWorkbook(
  data: ArrayBuffer | Uint8Array,
): WorkbookPreview {
  if (data.byteLength === 0 || data.byteLength > MAX_FILE_SIZE) {
    return {
      error: "Choose an Excel file smaller than 10 MB.",
      questions: [],
    };
  }

  try {
    const workbook = XLSX.read(data, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    const sheet = firstSheetName ? workbook.Sheets[firstSheetName] : undefined;

    if (!sheet) {
      return { error: "The workbook does not contain a worksheet.", questions: [] };
    }

    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      raw: false,
      defval: "",
      blankrows: true,
    });
    const headers = rows[0]?.map((value) => String(value ?? "").trim().toLowerCase()) ?? [];

    if (
      REQUIRED_HEADERS.some((header, index) => headers[index] !== header) ||
      (headers[6] !== undefined &&
        headers[6] !== "" &&
        headers[6] !== "justification") ||
      headers.slice(7).some(Boolean) ||
      (headers[6] !== "justification" &&
        rows.slice(1).some((row) => String(row[6] ?? "").trim() !== ""))
    ) {
      return {
        error:
          "The first row must contain Question, Option A, Option B, Option C, Option D, Correct Answer, and optional Justification columns in that order.",
        questions: [],
      };
    }

    const questions: QuestionDraft[] = [];

    rows.slice(1).forEach((row, index) => {
      const values = Array.from({ length: 7 }, (_, column) =>
        String(row[column] ?? "").trim(),
      );

      if (values.every((value) => value === "")) return;

      questions.push({
        sourceRow: index + 2,
        question_text: values[0],
        option_a: values[1],
        option_b: values[2],
        option_c: values[3],
        option_d: values[4],
        correct_answer: values[5].toUpperCase(),
        justification: values[6],
      });
    });

    if (questions.length === 0) {
      return { error: "The worksheet does not contain any question rows.", questions };
    }

    if (questions.length > MAX_QUESTIONS) {
      return {
        error: `A question bank can contain at most ${MAX_QUESTIONS} questions.`,
        questions: [],
      };
    }

    return { questions };
  } catch {
    return {
      error: "This file could not be read as an Excel workbook.",
      questions: [],
    };
  }
}
