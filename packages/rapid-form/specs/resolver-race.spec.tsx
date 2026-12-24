import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { type SchemaResolver, useRapidForm } from '../src/index.js';

test('an older, slower resolver result does not overwrite a newer one', async () => {
  // The first call answers last: a slow request for the shorter value.
  const pending: Array<() => void> = [];
  const resolver: SchemaResolver = ({ user }) =>
    new Promise((done) => {
      pending.push(() =>
        done({ user: String(user).length < 2 ? 'too short' : undefined })
      );
    });

  function Form() {
    const { refValidation, errors } = useRapidForm();
    return (
      <form ref={(ref) => refValidation(ref, { resolver })}>
        <input name="user" data-testid="user" />
        <span data-testid="msg">{errors['user']?.message ?? ''}</span>
      </form>
    );
  }
  render(<Form />);
  await userEvent.type(screen.getByTestId('user'), 'ab'); // two runs: "a", "ab"
  expect(pending).toHaveLength(2);
  pending[1](); // "ab" answers first: valid
  await waitFor(() => expect(screen.getByTestId('msg').textContent).toBe(''));
  pending[0](); // "a" answers late: must be ignored
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.getByTestId('msg').textContent).toBe('');
});
