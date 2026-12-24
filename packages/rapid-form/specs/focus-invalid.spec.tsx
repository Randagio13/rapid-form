import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { type SchemaResolver, useRapidForm } from '../src/index.js';

// With a resolver, a failed submit moves focus to the first invalid field,
// in the form's order, as the browser does for its own constraints.

function Form({ resolver }: { resolver: SchemaResolver }) {
  const { refValidation } = useRapidForm();
  return (
    <form ref={(ref) => refValidation(ref, { resolver })}>
      <input name="name" data-testid="name" />
      <input name="email" data-testid="email" />
      <input name="city" data-testid="city" />
      <button type="submit">Send</button>
    </form>
  );
}

test('focuses the first invalid field in form order, not error order', async () => {
  // city listed first in the errors, but email comes first in the form.
  render(
    <Form resolver={async () => ({ city: 'Required', email: 'Invalid' })} />
  );
  await userEvent.click(screen.getByRole('button'));
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByTestId('email'))
  );
});

test('form-level errors block the submit but move no focus', async () => {
  const onSubmit = vi.fn();
  render(
    <div onSubmit={onSubmit}>
      <Form resolver={() => ({ '': 'Passwords do not match' })} />
    </div>
  );
  const button = screen.getByRole('button');
  await userEvent.click(button);
  await new Promise((r) => setTimeout(r, 20));
  expect(document.activeElement).toBe(button);
  expect(onSubmit).not.toHaveBeenCalled();
});

test('a valid submit leaves focus alone', async () => {
  render(<Form resolver={() => ({})} />);
  const button = screen.getByRole('button');
  await userEvent.click(button);
  await new Promise((r) => setTimeout(r, 20));
  expect(document.activeElement).toBe(button);
});

test('typing a wrong value does not steal focus', async () => {
  render(
    <Form resolver={({ name }) => ({ email: name ? 'Invalid' : undefined })} />
  );
  await userEvent.type(screen.getByTestId('name'), 'a');
  await new Promise((r) => setTimeout(r, 20));
  expect(document.activeElement).toBe(screen.getByTestId('name'));
});
