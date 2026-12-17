import { describe, expect, it } from 'bun:test';
import { DomainError, invalid, notFound, pageParam } from '../src';

describe('DomainError', () => {
  it('carries the RealWorld error body and its status', () => {
    const error = invalid({ email: ["can't be blank"] });
    expect(error).toBeInstanceOf(DomainError);
    expect(error.statusCode).toBe(422);
    expect(error.errors).toEqual({ email: ["can't be blank"] });
    expect(error.messages()).toEqual(["email can't be blank"]);
    expect(notFound('article').errors).toEqual({ article: ['not found'] });
  });
});

describe('pageParam', () => {
  it('keeps a valid integer and falls back otherwise', () => {
    expect(pageParam('5', 20)).toBe(5);
    expect(pageParam(undefined, 20)).toBe(20);
    expect(pageParam('-1', 20)).toBe(20);
    expect(pageParam('abc', 0)).toBe(0);
    expect(pageParam('1000', 20)).toBe(100);
  });
});
