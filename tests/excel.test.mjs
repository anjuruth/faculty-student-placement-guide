import assert from "node:assert/strict";
import test from "node:test";

import * as XLSX from "@e965/xlsx";

import {
  parseQuestionWorkbook,
  validateQuestionDraft,
} from "../src/lib/questions/excel.ts";

function createWorkbook(rows) {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Questions");
  return XLSX.write(workbook, { bookType: "xlsx", type: "buffer" });
}

test("parses the required MCQ columns and optional justification", () => {
  const result = parseQuestionWorkbook(
    createWorkbook([
      ["Question", "Option A", "Option B", "Option C", "Option D", "Correct Answer", "Justification"],
      ["What is 2 + 2?", "3", "4", "5", "6", "b", "Basic arithmetic"],
    ]),
  );

  assert.equal(result.error, undefined);
  assert.equal(result.questions.length, 1);
  assert.deepEqual(result.questions[0], {
    sourceRow: 2,
    question_text: "What is 2 + 2?",
    option_a: "3",
    option_b: "4",
    option_c: "5",
    option_d: "6",
    correct_answer: "B",
    justification: "Basic arithmetic",
  });
});

test("rejects a workbook with incorrectly ordered headers", () => {
  const result = parseQuestionWorkbook(
    createWorkbook([
      ["Question", "Option B", "Option A", "Option C", "Option D", "Correct Answer"],
      ["A question", "B", "A", "C", "D", "A"],
    ]),
  );

  assert.match(result.error, /first row must contain/i);
});

test("reports invalid answer keys and required fields for preview correction", () => {
  const result = parseQuestionWorkbook(
    createWorkbook([
      ["Question", "Option A", "Option B", "Option C", "Option D", "Correct Answer"],
      ["", "A", "B", "C", "D", "E"],
    ]),
  );

  assert.equal(result.questions.length, 1);
  assert.deepEqual(validateQuestionDraft(result.questions[0]), [
    "Question is required.",
    "Correct answer must be A, B, C, or D.",
  ]);
});

test("rejects empty or oversized workbook bytes", () => {
  assert.match(parseQuestionWorkbook(new Uint8Array()).error, /smaller than 10 MB/i);
  assert.match(
    parseQuestionWorkbook(new Uint8Array(10 * 1024 * 1024 + 1)).error,
    /smaller than 10 MB/i,
  );
});
