"use client";

import { useActionState, useRef } from "react";

import { useT } from "@/components/i18n/provider";
import { signIn, type SignInState } from "@/lib/auth/actions";
import type { DemoAccount } from "@/lib/auth/demo";

const initialState: SignInState = {};

export function LoginForm({
  demo,
}: {
  demo?: { password: string; accounts: DemoAccount[] } | null;
}) {
  const dict = useT();
  const t = dict.login;
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const formRef = useRef<HTMLFormElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // Demo: fill in a demo account and sign in with it.
  function signInAsDemo(email: string) {
    if (!demo || !emailRef.current || !passwordRef.current) return;
    emailRef.current.value = email;
    passwordRef.current.value = demo.password;
    formRef.current?.requestSubmit();
  }

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={formAction} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t.email}
          <input
            ref={emailRef}
            name="email"
            type="email"
            autoComplete="username"
            required
            defaultValue={state.email}
            aria-invalid={state.error ? true : undefined}
            className="field"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          {t.password}
          <input
            ref={passwordRef}
            name="password"
            type="password"
            autoComplete="current-password"
            required
            aria-invalid={state.error ? true : undefined}
            className="field"
          />
        </label>

        {state.error ? (
          <p
            role="alert"
            className="rounded-[10px] bg-danger-soft px-3.5 py-2.5 text-sm font-medium text-danger"
          >
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="btn btn-primary btn-lg mt-2 w-full"
        >
          {pending ? dict.common.processing : t.submit}
        </button>
      </form>

      {demo ? (
        <section
          aria-labelledby="demo-accounts"
          className="flex flex-col gap-3 rounded-[14px] bg-tint p-4"
        >
          <div>
            <h2 id="demo-accounts" className="text-sm font-bold">
              {t.demoTitle}
            </h2>
            <p className="mt-0.5 text-[13px] text-muted">{t.demoNote}</p>
          </div>
          <p className="text-[13px]">
            {t.demoPassword}:{" "}
            <code className="select-all rounded-[6px] bg-surface px-1.5 py-0.5 font-mono text-[13px] font-semibold">
              {demo.password}
            </code>
          </p>
          <ul className="flex flex-col gap-2">
            {demo.accounts.map((a) => (
              <li
                key={a.email}
                className="flex items-center justify-between gap-3 rounded-[10px] bg-surface px-3 py-2.5"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {dict.staff.roles[a.role]} · {a.label}
                  </span>
                  <span className="block break-all font-mono text-xs text-muted select-all">
                    {a.email}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => signInAsDemo(a.email)}
                  aria-label={`${t.demoUse}: ${dict.staff.roles[a.role]} · ${a.label}`}
                  disabled={pending}
                  className="btn btn-secondary btn-sm shrink-0"
                >
                  {t.demoUse}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
