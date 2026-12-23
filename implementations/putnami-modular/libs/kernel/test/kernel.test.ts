import { expect, it } from 'bun:test';
import { DomainError, invalid, isBlank, notFound, pageOf } from '../src';

it('builds the RealWorld error body with its status', () => {
  const error = invalid('title', "can't be blank");
  expect(error).toBeInstanceOf(DomainError);
  expect(error.status).toBe(422);
  expect(error.errors).toEqual({ title: ["can't be blank"] });
  expect(notFound('article').errors).toEqual({ article: ['not found'] });
});

it('tells blank values', () => {
  expect(isBlank('  ')).toBe(true);
  expect(isBlank(null)).toBe(true);
  expect(isBlank('a')).toBe(false);
});

it('bounds a page request', () => {
  expect(pageOf()).toEqual({ limit: 20, offset: 0 });
  expect(pageOf(5, 10)).toEqual({ limit: 5, offset: 10 });
  expect(pageOf(-1, -3)).toEqual({ limit: 20, offset: 0 });
  expect(pageOf(1000, 0)).toEqual({ limit: 100, offset: 0 });
});
