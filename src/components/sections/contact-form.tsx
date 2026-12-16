// src/components/sections/contact-form.tsx
"use client";

import {
  useState,
  type ChangeEvent,
  type FocusEvent,
  type FormEvent,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";

type Labels = {
  name: string;
  phone: string;
  email: string;
  company: string;
  comment: string;
  submit: string;
  success: string;
  error: string;
  errorName: string;
  errorPhone: string;
  errorEmail: string;
  errorComment: string;
};

// Latin + Cyrillic + Kazakh-specific letters (Әә Ғғ Ққ Ңң Өө Ұұ Үү Һһ Іі)
const NAME_REGEX = /^[A-Za-zА-Яа-яЁёӘәҒғҚқҢңӨөҰұҮүҺһІі\s'-]+$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMMENT_MAX_LENGTH = 320;

const PHONE_PREFIX = "+7 ";
const PHONE_PLACEHOLDER = "+7 (7__) ___-__-__";
const EMAIL_PLACEHOLDER = "name@company.kz";

/* ------------------------------------------------------------------ */
/* Phone mask helpers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Pulls the 10 national digits out of whatever the user typed, pasted
 * or the browser autofilled: "+7 (777) 349-09-67", "87773490967",
 * "+77773490967", "777 349 0967" → "7773490967".
 */
function getNationalDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "");

  if (raw.trimStart().startsWith("+7")) {
    digits = digits.slice(1); // drop the country-code "7"
  } else if (digits.length === 11 && /^[78]/.test(digits)) {
    digits = digits.slice(1); // pasted "8 777 ..." / "7 777 ..." without "+"
  } else if (digits.startsWith("8")) {
    digits = digits.slice(1); // habit of typing "8" first
  }

  return digits.slice(0, 10);
}

/**
 * "7773490967" → "+7 (777) 349-09-67".
 * Separators are added only once the next digit exists, so Backspace
 * never gets "stuck" on a ") " or "-".
 */
function formatPhone(digits: string): string {
  if (!digits) return "";
  let out = `+7 (${digits.slice(0, 3)}`;
  if (digits.length > 3) out += `) ${digits.slice(3, 6)}`;
  if (digits.length > 6) out += `-${digits.slice(6, 8)}`;
  if (digits.length > 8) out += `-${digits.slice(8, 10)}`;
  return out;
}

function isValidKzPhone(value: string): boolean {
  const digits = getNationalDigits(value);
  return digits.length === 10 && digits.startsWith("7");
}

/** Value sent to the API: "+77773490967" */
function toE164(value: string): string {
  return `+7${getNationalDigits(value)}`;
}

/* ------------------------------------------------------------------ */
/* UI pieces                                                           */
/* ------------------------------------------------------------------ */

type FormState = {
  name: string;
  phone: string;
  email: string;
  company: string;
  comment: string;
};

type FieldErrors = Partial<Record<keyof FormState, string>>;

const EMPTY_FORM: FormState = {
  name: "",
  phone: "",
  email: "",
  company: "",
  comment: "",
};

const inputClass = (invalid: boolean, extra = "") =>
    [
      "w-full rounded-xl border bg-transparent px-5 py-4 font-body text-brand-black",
      "placeholder:text-brand-black/30 focus:border-brand-green focus:outline-none",
      invalid ? "border-red-600" : "border-brand-black/15",
      extra,
    ].join(" ");

function Field({
                 id,
                 label,
                 required,
                 error,
                 children,
                 aside,
               }: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
      <div>
        <label
            htmlFor={id}
            className="mb-1.5 block font-body text-sm text-brand-black/70"
        >
          {label}
          {required && <span className="text-red-600"> *</span>}
        </label>
        {children}
        {(error || aside) && (
            <div className="mt-1 flex items-start justify-between gap-4">
              {error ? (
                  <p
                      id={`${id}-error`}
                      role="alert"
                      className="font-body text-sm text-red-600"
                  >
                    {error}
                  </p>
              ) : (
                  <span />
              )}
              {aside}
            </div>
        )}
      </div>
  );
}

/* ------------------------------------------------------------------ */
/* Form                                                                */
/* ------------------------------------------------------------------ */

export function ContactForm({ labels }: { labels: Labels }) {
  const [status, setStatus] = useState<
      "idle" | "submitting" | "success" | "error"
  >("idle");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const setField = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    // Clear that field's error as soon as they start fixing it
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateField = (
      field: keyof FormState,
      value: string,
  ): string | undefined => {
    switch (field) {
      case "name": {
        const v = value.trim();
        return v && NAME_REGEX.test(v) ? undefined : labels.errorName;
      }
      case "phone":
        return isValidKzPhone(value) ? undefined : labels.errorPhone;
      case "email":
        return EMAIL_REGEX.test(value.trim()) ? undefined : labels.errorEmail;
      case "comment":
        return value.length > COMMENT_MAX_LENGTH
            ? labels.errorComment
            : undefined;
      default:
        return undefined;
    }
  };

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {};
    (Object.keys(form) as (keyof FormState)[]).forEach((field) => {
      const err = validateField(field, form[field]);
      if (err) errors[field] = err;
    });
    return errors;
  };

  /* ---------- handlers ---------- */

  const handleChange =
      (field: keyof FormState) =>
          (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
              setField(field, e.target.value);

  const handlePhoneChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const raw = input.value;
    const caret = input.selectionStart ?? raw.length;

    const digits = getNationalDigits(raw);
    const next = digits
        ? formatPhone(digits)
        : raw.startsWith("+7") && raw.length >= PHONE_PREFIX.length
            ? PHONE_PREFIX // keep "+7 " while they're still in the field
            : "";

    setField("phone", next);

    // If they edited in the middle, put the caret back after the same digit
    // (otherwise React's re-render throws it to the end).
    if (caret < raw.length) {
      const digitsBeforeCaret = raw.slice(0, caret).replace(/\D/g, "").length;
      requestAnimationFrame(() => {
        let pos = 0;
        let seen = 0;
        while (pos < next.length && seen < digitsBeforeCaret) {
          if (/\d/.test(next[pos])) seen++;
          pos++;
        }
        pos = Math.max(pos, Math.min(4, next.length)); // never inside "+7 ("
        input.setSelectionRange(pos, pos);
      });
    }
  };

  const handlePhoneFocus = () => {
    if (!form.phone) setField("phone", PHONE_PREFIX);
  };

  const handleBlur =
      (field: keyof FormState) =>
          (e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            let value = e.target.value;

            if (field === "phone" && value.trim() === PHONE_PREFIX.trim()) {
              setField("phone", "");
              return;
            }
            if (field === "email" || field === "name" || field === "company") {
              const trimmed = value.trim();
              if (trimmed !== value) {
                value = trimmed;
                setField(field, trimmed);
              }
            }

            // Validate on blur only if they actually typed something —
            // don't shout at people who are just tabbing through.
            if (!value) return;
            const err = validateField(field, value);
            if (err) setFieldErrors((prev) => ({ ...prev, [field]: err }));
          };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      // Move focus to the first broken field
      const first = (Object.keys(EMPTY_FORM) as (keyof FormState)[]).find(
          (f) => errors[f],
      );
      if (first) document.getElementById(`contact-${first}`)?.focus();
      return;
    }

    setStatus("submitting");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: toE164(form.phone), // "+77773490967"
          email: form.email.trim().toLowerCase(),
          company: form.company.trim(),
          comment: form.comment.trim(),
        }),
      });

      if (!res.ok) throw new Error("Request failed");

      setStatus("success");
      setForm(EMPTY_FORM);
      setFieldErrors({});
    } catch {
      setStatus("error");
    }
  };

  /* ---------- render ---------- */

  if (status === "success") {
    return (
        <div className="rounded-2xl border border-brand-green/20 bg-brand-green/5 p-8 text-center">
          <p className="font-body text-brand-green">{labels.success}</p>
        </div>
    );
  }

  const a11y = (field: keyof FormState) => ({
    id: `contact-${field}`,
    name: field,
    "aria-invalid": Boolean(fieldErrors[field]) || undefined,
    "aria-describedby": fieldErrors[field]
        ? `contact-${field}-error`
        : undefined,
  });

  return (
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
              id="contact-name"
              label={labels.name}
              required
              error={fieldErrors.name}
          >
            <input
                {...a11y("name")}
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={handleChange("name")}
                onBlur={handleBlur("name")}
                className={inputClass(Boolean(fieldErrors.name))}
            />
          </Field>

          <Field
              id="contact-phone"
              label={labels.phone}
              required
              error={fieldErrors.phone}
          >
            <input
                {...a11y("phone")}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.phone}
                onFocus={handlePhoneFocus}
                onChange={handlePhoneChange}
                onBlur={handleBlur("phone")}
                placeholder={PHONE_PLACEHOLDER}
                maxLength={18} // "+7 (777) 349-09-67"
                className={inputClass(
                    Boolean(fieldErrors.phone),
                    "tabular-nums tracking-wide",
                )}
            />
          </Field>
        </div>

        <Field
            id="contact-email"
            label={labels.email}
            required
            error={fieldErrors.email}
        >
          <input
              {...a11y("email")}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              value={form.email}
              onChange={handleChange("email")}
              onBlur={handleBlur("email")}
              placeholder={EMAIL_PLACEHOLDER}
              className={inputClass(Boolean(fieldErrors.email))}
          />
        </Field>

        <Field id="contact-company" label={labels.company}>
          <input
              {...a11y("company")}
              type="text"
              autoComplete="organization"
              value={form.company}
              onChange={handleChange("company")}
              onBlur={handleBlur("company")}
              className={inputClass(false)}
          />
        </Field>

        <Field
            id="contact-comment"
            label={labels.comment}
            error={fieldErrors.comment}
            aside={
              <span
                  className={`shrink-0 font-body text-xs ${
                      form.comment.length >= COMMENT_MAX_LENGTH
                          ? "text-red-600"
                          : "text-brand-black/40"
                  }`}
              >
            {form.comment.length}/{COMMENT_MAX_LENGTH}
          </span>
            }
        >
        <textarea
            {...a11y("comment")}
            value={form.comment}
            onChange={handleChange("comment")}
            rows={5}
            maxLength={COMMENT_MAX_LENGTH}
            className={inputClass(Boolean(fieldErrors.comment), "resize-none")}
        />
        </Field>

        <Button
            type="submit"
            size="lg"
            disabled={status === "submitting"}
            className="w-full bg-brand-green text-brand-milk hover:bg-brand-green/90 disabled:opacity-60"
        >
          {status === "submitting" ? "…" : labels.submit}
        </Button>
        {status === "error" && (
            <p role="alert" className="font-body text-sm text-red-600">
              {labels.error}
            </p>
        )}
      </form>
  );
}