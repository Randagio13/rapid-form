import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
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

let radios: ReturnType<typeof useRapidForm>;

function Radios(props: {
  config?: Config;
  requiredOn: number[];
  hideValid?: boolean;
}) {
  radios = useRapidForm();
  return (
    <form ref={(ref) => radios.refValidation(ref, props.config)}>
      {[0, 1, 2].map((i) => (
        <input
          key={i}
          type="radio"
          name="size"
          value={`s${i}`}
          aria-label={`s${i}`}
          required={props.requiredOn.includes(i)}
        />
      ))}
      {!props.hideValid && (
        <output data-testid="valid">{String(radios.isValid)}</output>
      )}
      <button type="submit">Send</button>
    </form>
  );
}

test('a radio group is one field: its rule runs once per read', async () => {
  let calls = 0;
  const config: Config = {
    validations: {
      size: { validation: ({ value }) => (calls++, value !== '') }
    }
  };
  render(<Radios config={config} requiredOn={[]} />);
  await userEvent.click(screen.getByLabelText('s2'));
  expect(valid()).toBe('true');
  calls = 0;
  void radios.isValid;
  expect(calls).toBe(1);
});

test('a radio group with required only on a later radio', async () => {
  // The radios before it carry no rule: they must not stand for the group.
  render(<Radios requiredOn={[2]} />);
  await waitFor(() => expect(valid()).toBe('false'));
  // Any radio answers the group, not only the one marked required.
  await userEvent.click(screen.getByLabelText('s0'));
  expect(valid()).toBe('true');
});

test('a submit checks a radio group once too', async () => {
  let calls = 0;
  const config: Config = {
    validations: {
      size: { validation: ({ value }) => (calls++, value !== '') }
    }
  };
  render(<Radios config={config} requiredOn={[]} hideValid />);
  calls = 0;
  await userEvent.click(screen.getByRole('button'));
  expect(calls).toBe(1);
  // Blocked, and the error is the group's.
  expect(radios.errors['size']?.isInvalid).toBe(true);
});

function Strict() {
  const { refValidation, isValid } = useRapidForm();
  const [strict, setStrict] = useState(false);
  return (
    <form
      ref={(ref) =>
        refValidation(
          ref,
          strict
            ? {
                validations: {
                  code: { validation: ({ value }) => value.length >= 5 }
                }
              }
            : undefined
        )
      }
    >
      <input name="code" required data-testid="code" />
      <input
        type="checkbox"
        aria-label="strict"
        checked={strict}
        onChange={(e) => setStrict(e.target.checked)}
      />
      <output data-testid="valid">{String(isValid)}</output>
    </form>
  );
}

test('follows a config change at once, without waiting for an event', async () => {
  render(<Strict />);
  await type('code', 'abc');
  expect(valid()).toBe('true');
  await userEvent.click(screen.getByLabelText('strict'));
  expect(valid()).toBe('false');
  await userEvent.click(screen.getByLabelText('strict'));
  expect(valid()).toBe('true');
});

function Switch() {
  const { refValidation, isValid } = useRapidForm();
  const [schema, setSchema] = useState(false);
  return (
    <form
      ref={(ref) =>
        refValidation(
          ref,
          schema ? { resolver: () => ({ code: 'Never valid' }) } : undefined
        )
      }
    >
      <input name="code" required data-testid="code" />
      <input
        type="checkbox"
        aria-label="schema"
        checked={schema}
        onChange={(e) => setSchema(e.target.checked)}
      />
      <output data-testid="valid">{String(isValid)}</output>
    </form>
  );
}

test('switching to a resolver settles, with no render loop', async () => {
  render(<Switch />);
  await type('code', 'abc');
  expect(valid()).toBe('true');
  await userEvent.click(screen.getByLabelText('schema'));
  // The resolver's first run decides.
  await type('code', 'd');
  await waitFor(() => expect(valid()).toBe('false'));
});
