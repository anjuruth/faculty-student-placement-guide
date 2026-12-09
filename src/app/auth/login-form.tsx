import Link from "next/link";

import { signIn } from "@/app/auth/actions";
import { getSupabaseConfig } from "@/lib/supabase/config";

const errorMessages: Record<string, string> = {
  invalid: "That email and password combination could not be verified.",
  profile: "Your account profile is incomplete. Contact your college administrator.",
  setup: "Connect a Supabase project first. See docs/SETUP.md for instructions.",
};

export function LoginForm({
  error,
  registered,
}: {
  error?: string;
  registered?: boolean;
}) {
  const configured = Boolean(getSupabaseConfig());

  return (
    <main className="auth-shell">
      <div className="auth-layout">
        <Link aria-label="CampusPrep home" className="brand auth-brand" href="/">
          <span className="brand-mark">C</span>
          <span>CampusPrep</span>
        </Link>
        <section aria-labelledby="login-title" className="auth-card">
          <h1 id="login-title">Welcome back</h1>
          <p className="auth-intro">
            Sign in to continue your placement preparation.
          </p>
          {registered && (
            <p className="auth-notice auth-notice-success" role="status">
              Your account was created. Check your email if confirmation is
              enabled, then sign in.
            </p>
          )}
          {errorMessages[error ?? ""] && (
            <p className="auth-notice auth-notice-error" role="alert">
              {errorMessages[error ?? ""]}
            </p>
          )}
          {configured ? (
            <form action={signIn} className="field-stack">
              <div className="field">
                <label htmlFor="email">College email</label>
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
                  autoComplete="current-password"
                  id="password"
                  minLength={8}
                  name="password"
                  required
                  type="password"
                />
              </div>
              <button className="button button-dark auth-submit" type="submit">
                Sign in
              </button>
            </form>
          ) : (
            <p className="setup-note">
              Supabase is not connected yet. Follow the docs/SETUP.md instructions
              to configure authentication before signing in.
            </p>
          )}
          <p className="auth-bottom">
            New student? <Link href="/signup">Create an account</Link>
          </p>
        </section>
      </div>
    </main>
  );
}
