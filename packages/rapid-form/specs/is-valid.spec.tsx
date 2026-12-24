import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import {
  type Config,
  type SchemaResolver,
  useRapidForm
} from '../src/index.js';

// isValid answers "would a submit pass now?", from the first render on.

function Form(props: { config?: Config; prefill?: boolean }) {
  const { refValidation, isValid, numberOfRequiredFields } = useRapidForm();
  return (
    <form ref={(ref) => refValidation(ref, props.config)}>
      <input
        name="password"
        required
        data-testid="password"
        defaultValue={props.prefill ? 'secret' : undefined}
      />
      <input
        name="confirm"
        data-testid="confirm"
        defaultValue={props.prefill ? 'secret' : undefined}
      />
      <output data-testid="valid">{String(isValid)}</output>
      <output data-testid="required">{numberOfRequiredFields}</output>
      <button type="submit">Send</button>
    </form>
  );
}

const confirmRule: Config = {
  validations: {
    confirm: {
      validation: ({ value, formElements }) =>
        value === (formElements.namedItem('password') as HTMLInputElement).value
    }
  }
};
const valid = () => screen.getByTestId('valid').textContent;
const type = (id: string, text: string) =>
  userEvent.type(screen.getByTestId(id), text);

test('false for an empty required field, true once every rule passes', async () => {
  render(<Form config={confirmRule} />);
  expect(valid()).toBe('false');
  await type('password', 'secret');
  // confirm is untouched, and its rule fails: still not valid.
  expect(valid()).toBe('false');
  await type('confirm', 'secret');
  expect(valid()).toBe('true');
  // A rule that reads another field follows it.
  await type('password', '1');
  expect(valid()).toBe('false');
});

test('right after mount, for a prefilled form', async () => {
  render(<Form config={confirmRule} prefill />);
  await waitFor(() => expect(valid()).toBe('true'));
  expect(screen.getByTestId('required').textContent).toBe('1');
});

test('false again after a valid submit empties the form', async () => {
  render(<Form config={confirmRule} />);
  await type('password', 'secret');
  await type('confirm', 'secret');
  expect(valid()).toBe('true');
  await userEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(valid()).toBe('false'));
});

test('resolver mode: follows the last run', async () => {
  const resolver: SchemaResolver = async ({ password }) => ({
    password: String(password).length >= 3 ? undefined : 'Too short'
  });
  render(<Form config={{ resolver }} />);
  expect(valid()).toBe('false');
  await type('password', 'ab');
  await waitFor(() => expect(valid()).toBe('false'));
  await type('password', 'c');
  await waitFor(() => expect(valid()).toBe('true'));
});
