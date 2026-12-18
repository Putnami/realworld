import { unprocessable, type ErrorBody } from "./errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isEmail = (value: string) => EMAIL_RE.test(value);

/** Reads `body[key]` as an object, or fails with 422. */
export function envelope(body: unknown, key: string): Record<string, unknown> {
  if (body && typeof body === "object" && key in body) {
    const inner = (body as Record<string, unknown>)[key];
    if (inner && typeof inner === "object" && !Array.isArray(inner)) return inner as Record<string, unknown>;
  }
  throw unprocessable({ [key]: ["can't be blank"] });
}

/** Collects field errors and throws once at the end. */
export class Checker {
  errors: ErrorBody = {};

  add(field: string, message: string) {
    (this.errors[field] ??= []).push(message);
  }

  /** A required, non-blank string. */
  required(field: string, value: unknown): string {
    if (typeof value !== "string" || value.trim() === "") {
      this.add(field, "can't be blank");
      return "";
    }
    return value;
  }

  /** An optional string: undefined when absent, error when null or not a string. */
  optional(field: string, value: unknown): string | undefined {
    if (value === undefined) return undefined;
    return this.required(field, value);
  }

  email(field: string, value: string) {
    if (value && !isEmail(value)) this.add(field, "is invalid");
  }

  done() {
    if (Object.keys(this.errors).length > 0) throw unprocessable(this.errors);
  }
}
