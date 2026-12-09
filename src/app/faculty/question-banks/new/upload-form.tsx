"use client";

import { useState } from "react";

import { createQuestionBank } from "@/app/faculty/question-banks/actions";
import {
  parseQuestionWorkbook,
  validateQuestionDraft,
  type QuestionDraft,
} from "@/lib/questions/excel";

const errorMessages: Record<string, string> = {
  database: "The question bank could not be saved. Check the bank name and try again.",
  excel: "The uploaded file does not match the required Excel structure.",
  file: "Choose a non-empty .xlsx or .xls file smaller than 10 MB.",
  invalid: "Review the bank name and question rows, then try again.",
  setup: "Connect Supabase before importing question banks.",
  storage: "The original Excel file could not be uploaded to private storage.",
};

export function UploadForm({
  error,
  imported,
}: {
  error?: string;
  imported?: number;
}) {
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [fileError, setFileError] = useState("");
  const [reading, setReading] = useState(false);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    setQuestions([]);
    setFileError("");

    if (!file) return;

    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      setFileError("Only .xlsx and .xls Excel files are accepted.");
      return;
    }

    setReading(true);
    const result = parseQuestionWorkbook(await file.arrayBuffer());
    setQuestions(result.questions);
    setFileError(result.error ?? "");
    setReading(false);
  }

  function updateQuestion(
    sourceRow: number,
    field: keyof Omit<QuestionDraft, "sourceRow">,
    value: string,
  ) {
    setQuestions((current) =>
      current.map((question) =>
        question.sourceRow === sourceRow
          ? { ...question, [field]: value }
          : question,
      ),
    );
  }

  const validCount = questions.filter(
    (question) => validateQuestionDraft(question).length === 0,
  ).length;

  return (
    <form
      action={createQuestionBank}
      className="upload-layout"
      onSubmit={(event) => {
        if (reading || validCount === 0 || fileError) {
          event.preventDefault();
        }
      }}
    >
      {imported !== undefined && (
        <p className="auth-notice auth-notice-success" role="status">
          Successfully imported {imported} MCQ{imported === 1 ? "" : "s"}.
        </p>
      )}
      {errorMessages[error ?? ""] && (
        <p className="auth-notice auth-notice-error" role="alert">
          {errorMessages[error ?? ""]}
        </p>
      )}
      <div className="upload-fields">
        <div className="field">
          <label htmlFor="bank_name">Question-bank name</label>
          <input
            id="bank_name"
            maxLength={120}
            name="bank_name"
            placeholder="e.g. Quantitative aptitude practice"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="file">Excel question sheet (.xlsx or .xls)</label>
          <input
            accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
            id="file"
            name="file"
            onChange={handleFileChange}
            required
            type="file"
          />
          <p className="field-help">
            Up to 10 MB and 500 questions. First worksheet only. The first row
            must use the required column headings.
          </p>
        </div>
      </div>
      {fileError && (
        <p className="auth-notice auth-notice-error" role="alert">
          {fileError}
        </p>
      )}
      {reading && <p className="dashboard-lede">Reading Excel worksheet…</p>}
      {questions.length > 0 && (
        <section aria-label="Question preview" className="question-preview">
          <div className="preview-heading">
            <div>
              <h2>Review before importing</h2>
              <p>
                {validCount} ready · {questions.length - validCount} need
                attention
              </p>
            </div>
            <span className="preview-count">{questions.length} rows</span>
          </div>
          {questions.map((question) => {
            const issues = validateQuestionDraft(question);

            return (
              <article className="question-edit-card" key={question.sourceRow}>
                <div className="question-edit-heading">
                  <strong>Excel row {question.sourceRow}</strong>
                  <button
                    className="remove-question"
                    onClick={() =>
                      setQuestions((current) =>
                        current.filter((item) => item.sourceRow !== question.sourceRow),
                      )
                    }
                    type="button"
                  >
                    Remove
                  </button>
                </div>
                {issues.length > 0 && (
                  <p className="row-issues">{issues.join(" ")}</p>
                )}
                <div className="field">
                  <label htmlFor={`question-${question.sourceRow}`}>Question</label>
                  <textarea
                    id={`question-${question.sourceRow}`}
                    onChange={(event) =>
                      updateQuestion(question.sourceRow, "question_text", event.target.value)
                    }
                    required
                    value={question.question_text}
                  />
                </div>
                <div className="option-grid">
                  {(["option_a", "option_b", "option_c", "option_d"] as const).map(
                    (field, index) => (
                      <div className="field" key={field}>
                        <label htmlFor={`${field}-${question.sourceRow}`}>
                          Option {String.fromCharCode(65 + index)}
                        </label>
                        <input
                          id={`${field}-${question.sourceRow}`}
                          onChange={(event) =>
                            updateQuestion(question.sourceRow, field, event.target.value)
                          }
                          required
                          value={question[field]}
                        />
                      </div>
                    ),
                  )}
                  <div className="field">
                    <label htmlFor={`answer-${question.sourceRow}`}>Correct answer</label>
                    <select
                      id={`answer-${question.sourceRow}`}
                      onChange={(event) =>
                        updateQuestion(question.sourceRow, "correct_answer", event.target.value)
                      }
                      required
                      value={question.correct_answer}
                    >
                      <option value="">Select</option>
                      {["A", "B", "C", "D"].map((answer) => (
                        <option key={answer} value={answer}>
                          {answer}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor={`justification-${question.sourceRow}`}>
                      Justification (optional)
                    </label>
                    <input
                      id={`justification-${question.sourceRow}`}
                      onChange={(event) =>
                        updateQuestion(question.sourceRow, "justification", event.target.value)
                      }
                      value={question.justification}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
      <input name="questions" type="hidden" value={JSON.stringify(questions)} />
      <div className="upload-submit-row">
        <p className="dashboard-lede">
          {validCount === 0
            ? "Choose an Excel file to preview questions."
            : `${validCount} question${validCount === 1 ? "" : "s"} will be imported.`}
        </p>
        <button
          className="button button-dark"
          disabled={reading || validCount === 0 || Boolean(fileError)}
          type="submit"
        >
          Import question bank
        </button>
      </div>
    </form>
  );
}
