import { describe, expect, it } from "vitest";
import { ApiError, errorMessages } from "@/lib/errors";
import {
  checkEmail,
  checkPassword,
  intParam,
  nullableString,
  requiredString,
  tagList,
  wrapper,
  type Errors,
} from "@/lib/validation";

describe("validation", () => {
  it("rejects blank required strings", () => {
    const errors: Errors = {};
    requiredString({ username: "  " }, "username", errors);
    requiredString({}, "email", errors);
    expect(errors).toEqual({ username: ["can't be blank"], email: ["can't be blank"] });
  });

  it("validates email format and password length", () => {
    const errors: Errors = {};
    checkEmail("user@", errors);
    checkPassword("short7c", errors);
    expect(errorMessages(errors)).toEqual(["email is invalid", "password is too short (minimum is 8 characters)"]);
    const ok: Errors = {};
    checkEmail("user@example.com", ok);
    checkPassword("bonjour1", ok);
    expect(ok).toEqual({});
  });

  it("normalizes empty bio and image to null", () => {
    const errors: Errors = {};
    expect(nullableString({ bio: "" }, "bio", errors)).toBeNull();
    expect(nullableString({ bio: null }, "bio", errors)).toBeNull();
    expect(nullableString({ bio: "hi" }, "bio", errors)).toBe("hi");
    expect(errors).toEqual({});
  });

  it("cleans tag lists and rejects non-lists", () => {
    const errors: Errors = {};
    expect(tagList([" a ", "b", "a", ""], errors)).toEqual(["a", "b"]);
    tagList(null, errors);
    expect(errors.tagList).toHaveLength(1);
  });

  it("requires the request wrapper object", () => {
    expect(wrapper({ user: { a: 1 } }, "user")).toEqual({ a: 1 });
    expect(() => wrapper({}, "user")).toThrow(ApiError);
  });

  it("parses pagination parameters", () => {
    expect(intParam(null, 20, 1, 100)).toBe(20);
    expect(intParam("500", 20, 1, 100)).toBe(100);
    expect(() => intParam("-1", 0, 0, 10)).toThrow(ApiError);
  });
});
