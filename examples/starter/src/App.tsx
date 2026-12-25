import { useRapidForm } from 'rapid-form';
import { useState } from 'react';

// Plain inputs: the rules come from HTML attributes (required, type="email")
// and from `validations` for what HTML can't say.
type Field = 'name' | 'email' | 'password' | 'confirm' | 'terms';

export function App() {
  const { refValidation, errors, values, isValid } = useRapidForm<Field>();
  const [sent, setSent] = useState<string | null>(null);

  // The error message, tied to its input for screen readers.
  const show = (field: Field) =>
    errors[field]?.isInvalid && (
      <span className="error" id={`${field}-error`}>
        {errors[field]?.message}
      </span>
    );
  const a11y = (field: Field) => ({
    'aria-invalid': errors[field]?.isInvalid,
    'aria-describedby': errors[field]?.isInvalid ? `${field}-error` : undefined
  });

  return (
    <main>
      <h1>Sign up</h1>
      <form
        ref={(ref) =>
          refValidation(ref, {
            validations: {
              confirm: {
                // A rule can read any field of the form.
                validation: ({ value, formElements }) =>
                  value ===
                  (formElements.namedItem('password') as HTMLInputElement)
                    .value,
                message: 'Passwords do not match'
              }
            }
          })
        }
        onSubmit={(e) => {
          // Runs only when every rule passes; rapid-form then resets the form.
          e.preventDefault();
          setSent(String(new FormData(e.currentTarget).get('email')));
        }}
        noValidate
      >
        <label>
          Name
          <input name="name" required autoComplete="name" {...a11y('name')} />
          {show('name')}
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            {...a11y('email')}
          />
          {show('email')}
        </label>
        <label>
          Password <small>(more than 6 characters)</small>
          <input
            name="password"
            type="password"
            required
            autoComplete="new-password"
            {...a11y('password')}
          />
          {show('password')}
        </label>
        <label>
          Confirm password
          <input
            name="confirm"
            type="password"
            required
            autoComplete="new-password"
            {...a11y('confirm')}
          />
          {show('confirm')}
        </label>
        <label className="check">
          <input name="terms" type="checkbox" required {...a11y('terms')} />I
          accept the terms
        </label>
        {show('terms')}
        <button type="submit" disabled={!isValid}>
          Create account
        </button>
        <p aria-live="polite">{sent && `Welcome, ${sent}!`}</p>
      </form>

      <h2>What the hook returns</h2>
      <pre>
        {JSON.stringify(
          // Passwords stay off the screen, even in a demo.
          {
            isValid,
            values: { ...values, password: undefined, confirm: undefined }
          },
          null,
          2
        )}
      </pre>
    </main>
  );
}
