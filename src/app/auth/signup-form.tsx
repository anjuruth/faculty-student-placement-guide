import Link from "next/link";

import { signUpStudent } from "@/app/auth/actions";

type Choice = { id: string; label: string };

export function SignupForm({
  departments,
  semesters,
  error,
}: {
  departments: Choice[];
  semesters: Choice[];
  error?: string;
}) {
  return (
    <main className="auth-shell">
      <div className="auth-layout">
        <Link aria-label="CampusPrep home" className="brand auth-brand" href="/">
          <span className="brand-mark">C</span>
          <span>CampusPrep</span>
        </Link>
        <section aria-labelledby="signup-title" className="auth-card">
          <h1 id="signup-title">Create your student account</h1>
          <p className="auth-intro">
            Set up your academic profile to see assessments for your group.
          </p>
          {error === "invalid" && (
            <p className="auth-notice auth-notice-error" role="alert">
              Check your details. Use a valid email and a password with at least
              8 characters.
            </p>
          )}
          {error === "registration" && (
            <p className="auth-notice auth-notice-error" role="alert">
              We could not create that account. The email may already be
              registered, or one of the selected academic details is invalid.
            </p>
          )}
          {error === "setup" && (
            <p className="auth-notice auth-notice-error" role="alert">
              Connect Supabase first. See the setup steps in the README.
            </p>
          )}
          {departments.length > 0 && semesters.length > 0 ? (
            <form action={signUpStudent} className="field-stack">
              <div className="field">
                <label htmlFor="full_name">Full name</label>
                <input
                  autoComplete="name"
                  id="full_name"
                  maxLength={100}
                  name="full_name"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="email">Email address</label>
                <input
                  autoComplete="email"
                  id="email"
                  name="email"
                  placeholder="you@college.edu"
                  required
                  type="email"
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  autoComplete="new-password"
                  id="password"
                  minLength={8}
                  name="password"
                  required
                  type="password"
                />
              </div>
              <div className="field">
                <label htmlFor="admission_year">Admission year / batch</label>
                <input
                  id="admission_year"
                  max={new Date().getFullYear()}
                  min={2000}
                  name="admission_year"
                  placeholder="2024"
                  required
                  type="number"
                />
              </div>
              <div className="field">
                <label htmlFor="department_id">Department</label>
                <select defaultValue="" id="department_id" name="department_id" required>
                  <option disabled value="">
                    Select your department
                  </option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="academic_year">Current academic year</label>
                <select defaultValue="" id="academic_year" name="academic_year" required>
                  <option disabled value="">
                    Select your year
                  </option>
                  {[1, 2, 3, 4].map((year) => (
                    <option key={year} value={year}>
                      Year {year}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="semester_id">Current semester</label>
                <select defaultValue="" id="semester_id" name="semester_id" required>
                  <option disabled value="">
                    Select your semester
                  </option>
                  {semesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.label}
                    </option>
                  ))}
                </select>
              </div>
              <button className="button button-dark auth-submit" type="submit">
                Create student account
              </button>
            </form>
          ) : (
            <p className="setup-note">
              Academic options are not available yet. Apply the Supabase database
              migration, then reload this page.
            </p>
          )}
          <p className="auth-bottom">
            Already registered? <Link href="/login">Sign in</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
