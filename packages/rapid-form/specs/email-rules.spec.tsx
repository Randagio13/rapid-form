import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { useRapidForm } from '../src/index.js';

function EmailForm({ pattern }: { pattern?: string }) {
  const { refValidation, errors } = useRapidForm();
  return (
    <form ref={(ref) => refValidation(ref)}>
      <input
        name="email"
        type="email"
        required
        pattern={pattern}
        data-testid="email"
      />
      <span data-testid="state">{String(errors['email']?.isInvalid)}</span>
    </form>
  );
}

describe('Email rules (documented on the Validation rules page)', () => {
  test('follows the HTML standard: a domain without a dot is valid', async () => {
    render(<EmailForm />);
    await userEvent.type(screen.getByTestId('email'), 'a.a@c');
    expect(screen.getByTestId('state').textContent).toBe('false');
  });

  test('respects the pattern attribute', async () => {
    render(<EmailForm pattern="[^@\s]+@[^@\s]+\.[^@\s]+" />);
    await userEvent.type(screen.getByTestId('email'), 'a.a@c');
    expect(screen.getByTestId('state').textContent).toBe('true');
    await userEvent.type(screen.getByTestId('email'), '.io');
    expect(screen.getByTestId('state').textContent).toBe('false');
  });
});
