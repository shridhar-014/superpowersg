"use client";

import { startTransition, useActionState, useEffect, useRef, useTransition, type FormEvent, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type ActionState = { ok?: boolean; message?: string; errors?: Record<string, string> } | null;

/**
 * Runs a Server Action from onSubmit instead of <form action>, so a failed
 * validation keeps everything the user typed (React resets action-forms).
 * `prepare` can transform the FormData first (e.g. resize images).
 */
export function useActionForm(
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>,
  prepare?: (fd: FormData) => Promise<void> | void,
) {
  const [state, dispatch, actionPending] = useActionState(action, null);
  const [preparing, startPreparing] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const fd = new FormData(e.currentTarget, submitter);
    startPreparing(async () => {
      if (prepare) await prepare(fd);
      startTransition(() => dispatch(fd));
    });
  };
  return { state, pending: actionPending || preparing, onSubmit };
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <svg className={`animate-spin ${className}`} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** Submit button that shows a spinner and disables itself while its form is submitting. */
export function SubmitButton({
  children,
  className = "btn btn-primary",
  pendingText,
  name,
  value,
  confirm,
  disabled,
  pending: pendingProp,
}: {
  children: ReactNode;
  className?: string;
  pendingText?: string;
  name?: string;
  value?: string;
  confirm?: string;
  disabled?: boolean;
  /** Pass when the form uses useActionForm (useFormStatus only tracks action-forms). */
  pending?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <button
      type="submit"
      className={className}
      disabled={pending || disabled}
      aria-busy={pending}
      name={name}
      value={value}
      onClick={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending && <Spinner />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state?.message) ref.current?.focus();
  }, [state]);
  if (!state?.message) return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role={state.ok ? "status" : "alert"}
      className={`rounded-xl px-4 py-3 text-sm font-medium outline-none ${
        state.ok ? "bg-ok-soft text-ok" : "bg-ember-soft text-ember-deep"
      }`}
    >
      {state.message}
    </div>
  );
}

export function FieldError({ state, name }: { state: ActionState; name: string }) {
  const msg = state?.errors?.[name];
  if (!msg) return null;
  return (
    <span id={`${name}-error`} className="text-xs font-medium text-ember-deep">
      {msg}
    </span>
  );
}

type FieldProps = {
  label: string;
  name: string;
  state: ActionState;
  hint?: string;
  className?: string;
  children?: ReactNode;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "name">;

/** Labelled text input wired to action-state errors. Pass children to render a custom control. */
export function Field({ label, name, state, hint, className = "", children, ...input }: FieldProps) {
  const invalid = Boolean(state?.errors?.[name]);
  return (
    <label className={`label ${className}`}>
      <span>
        {label}
        {input.required && <span className="text-ember"> *</span>}
      </span>
      {children ?? (
        <input
          name={name}
          className="input"
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? `${name}-error` : undefined}
          {...input}
        />
      )}
      {hint && <span className="hint">{hint}</span>}
      <FieldError state={state} name={name} />
    </label>
  );
}
