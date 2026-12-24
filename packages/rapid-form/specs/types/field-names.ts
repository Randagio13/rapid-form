// Checked by `tsc -p specs/types` (pnpm test:types), never run.
// Each @ts-expect-error must hit an error, or tsc fails.
import { type Config, type FieldError, useRapidForm } from '../../src/index.js';

type Assert<T extends true> = T;
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

const config: Config<'email'> = {
  // @ts-expect-error a validation for a field the form does not have
  validations: { emial: { validation: () => true } }
};

// Named fields: only those keys, read with a dot, possibly absent.
export function useTyped(): void {
  const typed = useRapidForm<'email' | 'password'>();
  type _errors = Assert<
    Equal<typeof typed.errors.email, FieldError | undefined>
  >;
  typed.values.password?.value;
  type _valid = Assert<Equal<typeof typed.isValid, boolean>>;
  // @ts-expect-error a field the form does not have
  typed.errors.emial;
  typed.refValidation(null, {
    validations: { email: { validation: ({ value }) => value.length > 0 } }
  });
  typed.refValidation(null, {
    // @ts-expect-error same check on an inline config
    validations: { emial: { validation: () => true } }
  });
}

// No names: any key, as before.
export function useLoose(): Record<string, FieldError> {
  const loose = useRapidForm();
  loose.errors['anything']?.message;
  loose.refValidation(null, config);
  loose.refValidation(null, undefined);
  loose.refValidation(null, {
    validations: { anything: { validation: () => true } }
  });
  return loose.errors;
}
