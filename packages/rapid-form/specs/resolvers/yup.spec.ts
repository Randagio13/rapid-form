import { describe, expect, test } from 'vitest';
import * as yup from 'yup';
import { yupResolver } from '../../src/resolvers/yup.js';

type YupError = {
  name: 'ValidationError';
  inner: YupError[];
  path?: string;
  message: string;
};

function makeYupError(fields: Record<string, string>): YupError {
  const inner = Object.entries(fields).map(([path, message]) => ({
    name: 'ValidationError' as const,
    inner: [],
    path,
    message
  }));
  return { name: 'ValidationError', inner, message: 'Validation failed' };
}

const mockYupSchema = {
  validate: async (data: unknown, _opts?: { abortEarly?: boolean }) => {
    const v = data as Record<string, string>;
    const errors: Record<string, string> = {};
    if (!v.email?.includes('@')) errors.email = 'Invalid email';
    if ((v.name ?? '').length < 3) errors.name = 'Min 3 chars';
    if (Object.keys(errors).length > 0) throw makeYupError(errors);
    return v;
  }
};

describe('yupResolver', () => {
  test('returns {} when all fields pass', async () => {
    const result = await yupResolver(mockYupSchema)({
      email: 'a@b.com',
      name: 'Alice'
    });
    expect(result).toEqual({});
  });

  test('maps inner errors to field errors', async () => {
    const result = await yupResolver(mockYupSchema)({
      email: 'bad',
      name: 'ab'
    });
    expect(result).toEqual({ email: 'Invalid email', name: 'Min 3 chars' });
  });

  test('handles single ValidationError with no inner array', async () => {
    const schema = {
      validate: async () => {
        throw {
          name: 'ValidationError',
          inner: [],
          path: 'email',
          message: 'Required'
        };
      }
    };
    const result = await yupResolver(schema)({});
    expect(result).toEqual({ email: 'Required' });
  });

  test('rethrows non-ValidationError exceptions', async () => {
    const schema = {
      validate: async () => {
        throw new Error('Unexpected');
      }
    };
    await expect(yupResolver(schema)({})).rejects.toThrow('Unexpected');
  });

  test('works with a real Yup schema', async () => {
    const schema = yup.object({
      email: yup.string().email('Invalid email').required(),
      name: yup.string().min(3, 'Min 3 chars').required()
    });
    expect(await yupResolver(schema)({ email: 'bad', name: 'ab' })).toEqual({
      email: 'Invalid email',
      name: 'Min 3 chars'
    });
    expect(
      await yupResolver(schema)({ email: 'a@b.com', name: 'Alice' })
    ).toEqual({});
  });

  test('maps a real Yup form-level test to the "" key', async () => {
    const schema = yup
      .object({ pw: yup.string(), confirm: yup.string() })
      .test('match', 'Passwords differ', (v) => v.pw === v.confirm);
    expect(await yupResolver(schema)({ pw: 'a', confirm: 'b' })).toEqual({
      '': 'Passwords differ'
    });
    expect(await yupResolver(schema)({ pw: 'a', confirm: 'a' })).toEqual({});
  });

  test('keeps inner issues without a path under the "" key', async () => {
    const schema = {
      validate: async () => {
        throw {
          name: 'ValidationError',
          inner: [
            {
              name: 'ValidationError',
              inner: [],
              path: undefined,
              message: 'No path'
            },
            {
              name: 'ValidationError',
              inner: [],
              path: 'email',
              message: 'With path'
            }
          ],
          message: 'fail'
        };
      }
    };
    const result = await yupResolver(schema)({});
    expect(result).toEqual({ '': 'No path', email: 'With path' });
  });
});
