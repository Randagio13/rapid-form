import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { type Config, useRapidForm } from '../src/index.js';

// Names that exist on every object (Object.prototype) must not be read as a
// resolver error or a validation rule.

function Form({ config }: { config: Config }) {
  const { refValidation, errors } = useRapidForm();
  return (
    <form ref={(ref) => refValidation(ref, config)}>
      <input name="toString" data-testid="field" />
      <input name="other" data-testid="other" />
      <output data-testid="error">
        {JSON.stringify(
          Object.hasOwn(errors, 'toString') ? errors['toString'] : null
        )}
      </output>
    </form>
  );
}

test('resolver mode: a field named toString is valid when the schema says so', async () => {
  render(<Form config={{ resolver: () => ({}) }} />);
  await userEvent.type(screen.getByTestId('field'), 'x');
  await waitFor(() =>
    expect(JSON.parse(screen.getByTestId('error').textContent ?? '')).toEqual({
      name: 'toString',
      value: 'x',
      isInvalid: false,
      message: ''
    })
  );
});

test('per-field mode: toString is not mistaken for a validation rule', async () => {
  render(
    <Form config={{ validations: { other: { validation: () => true } } }} />
  );
  await userEvent.type(screen.getByTestId('field'), 'x');
  await userEvent.clear(screen.getByTestId('field'));
  // Not required and no rule of its own: not tracked at all.
  expect(screen.getByTestId('error').textContent).toBe('null');
});
