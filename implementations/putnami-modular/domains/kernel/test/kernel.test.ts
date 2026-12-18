import { expect, it } from 'bun:test';
import { DomainError, pageRequest } from '../src';

it('builds the RealWorld messages', () => {
  expect(DomainError.blank('title').detail).toBe("can't be blank");
  expect(DomainError.taken('email').kind).toBe('conflict');
  expect(DomainError.notFound('article').message).toBe('article not found');
});

it('normalizes paging input', () => {
  expect(pageRequest()).toEqual({ limit: 20, offset: 0 });
  expect(pageRequest('5', '10')).toEqual({ limit: 5, offset: 10 });
  expect(pageRequest(-1, 'x', 10)).toEqual({ limit: 10, offset: 0 });
});
