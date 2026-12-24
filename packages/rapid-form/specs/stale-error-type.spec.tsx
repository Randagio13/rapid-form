import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { useRapidForm } from '../src/index.js';

test('a field that becomes valid again has no leftover errorType', async () => {
  function Form() {
    const { refValidation, errors } = useRapidForm();
    return (
      <form ref={(ref) => refValidation(ref)}>
        <input name="email" type="email" required data-testid="email" />
        <output data-testid="error">{JSON.stringify(errors['email'])}</output>
      </form>
    );
  }
  render(<Form />);
  await userEvent.type(screen.getByTestId('email'), 'a'); // invalid
  await userEvent.type(screen.getByTestId('email'), '@b.co'); // valid
  const error = JSON.parse(screen.getByTestId('error').textContent ?? '{}');
  expect(error).toEqual({
    name: 'email',
    value: 'a@b.co',
    isInvalid: false,
    message: ''
  });
});
