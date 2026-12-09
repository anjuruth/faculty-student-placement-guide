import { Suspense } from "react";

import { LoginForm } from "@/app/auth/login-form";

async function LoginPageContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; registered?: string }>;
}) {
  const params = await searchParams;

  return <LoginForm error={params.error} registered={params.registered === "1"} />;
}

export default function LoginPage(props: {
  searchParams: Promise<{ error?: string; registered?: string }>;
}) {
  return (
    <Suspense fallback={<main className="auth-shell" />}>
      <LoginPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
