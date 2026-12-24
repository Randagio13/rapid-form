import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { useRapidForm } from '../src/index.js';

// A config built from props/state on every render, as real apps do.
function Form({ min, message }: { min: number; message: string }) {
  const { refValidation, errors } = useRapidForm();
  return (
    <form
      ref={(ref) =>
        refValidation(ref, {
          validations: {
            code: { validation: ({ value }) => value.length >= min, message }
          }
        })
      }
    >
      <input name="code" data-testid="code" />
      <span data-testid="msg">{errors['code']?.message}</span>
      <span data-testid="state">{String(errors['code']?.isInvalid)}</span>
    </form>
  );
}

describe('listeners use the latest config', () => {
  test('a validation that depends on props', async () => {
    const { rerender } = render(<Form min={2} message="too short" />);
    rerender(<Form min={5} message="too short" />);
    await userEvent.type(screen.getByTestId('code'), 'abc');
    expect(screen.getByTestId('state').textContent).toBe('true');
  });

  test('a message that changes (e.g. language)', async () => {
    const { rerender } = render(<Form min={5} message="too short" />);
    rerender(<Form min={5} message="troppo corto" />);
    await userEvent.type(screen.getByTestId('code'), 'a');
    expect(screen.getByTestId('msg').textContent).toBe('troppo corto');
  });
});
