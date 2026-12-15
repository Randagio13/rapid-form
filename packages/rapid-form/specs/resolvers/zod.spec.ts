import { describe, expect, test } from 'vitest';
import { z } from 'zod';
import { zodResolver } from '../../src/resolvers/zod.js';

const mockZodSchema = {
  safeParseAsync: async (data: unknown) => {
    const v = data as Record<string, string>;
    const errors: { path: string[]; message: string }[] = [];
    if (!v.email?.includes('@'))
      errors.push({ path: ['email'], message: 'Invalid email' });
    if ((v.name ?? '').length < 3)
      errors.push({ path: ['name'], message: 'Min 3 chars' });
    return errors.length > 0
      ? { success: false as const, error: { issues: errors } }
      : { success: true as const };
  }
};

describe('zodResolver', () => {
  test('returns {} when all fields pass', async () => {
    const result = await zodResolver(mockZodSchema)({
      email: 'a@b.com',
      name: 'Alice'
    });
    expect(result).toEqual({});
  });

  test('maps issues to field errors', async () => {
    const result = await zodResolver(mockZodSchema)({
      email: 'bad',
      name: 'ab'
    });
    expect(result).toEqual({ email: 'Invalid email', name: 'Min 3 chars' });
  });

  test('keeps form-level issues (empty path) under the "" key', async () => {
    const schema = {
      safeParseAsync: async () => ({
        success: false as const,
        error: {
          issues: [
            { path: [] as string[], message: 'Root error' },
            { path: ['email'], message: 'Field error' }
          ]
        }
      })
    };
    const result = await zodResolver(schema)({ email: 'bad' });
    expect(result).toEqual({ '': 'Root error', email: 'Field error' });
  });

  test('works with a real Zod schema, including form-level refine', async () => {
    const schema = z
      .object({
        email: z.email('Invalid email'),
        pw: z.string(),
        confirm: z.string()
      })
      .refine((d) => d.pw === d.confirm, 'Passwords differ');
    expect(
      await zodResolver(schema)({ email: 'bad', pw: 'a', confirm: 'a' })
    ).toEqual({
      email: 'Invalid email'
    });
    expect(
      await zodResolver(schema)({ email: 'a@b.com', pw: 'a', confirm: 'b' })
    ).toEqual({
      '': 'Passwords differ'
    });
    expect(
      await zodResolver(schema)({ email: 'a@b.com', pw: 'a', confirm: 'a' })
    ).toEqual({});
  });
});
