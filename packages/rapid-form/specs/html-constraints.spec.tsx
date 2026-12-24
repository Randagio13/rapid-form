import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InputHTMLAttributes } from 'react';
import { describe, expect, test } from 'vitest';
import { useRapidForm } from '../src/index.js';

function OneField(props: InputHTMLAttributes<HTMLInputElement>) {
  const { refValidation, errors } = useRapidForm();
  return (
    <form ref={(ref) => refValidation(ref)}>
      <input name="f" required data-testid="f" {...props} />
      <span data-testid="state">{String(errors['f']?.isInvalid)}</span>
    </form>
  );
}

async function typeAndRead(text: string): Promise<string | null> {
  await userEvent.type(screen.getByTestId('f'), text);
  return screen.getByTestId('state').textContent;
}

describe('HTML constraints apply to every field, not only email', () => {
  test('pattern on a text field', async () => {
    render(<OneField type="text" pattern="[A-Z]{3}" />);
    expect(await typeAndRead('ab1')).toBe('true');
  });

  test('pattern on a text field: a match passes', async () => {
    render(<OneField type="text" pattern="[A-Z]{3}" />);
    expect(await typeAndRead('ABC')).toBe('false');
  });

  test('type="url"', async () => {
    render(<OneField type="url" />);
    expect(await typeAndRead('abc')).toBe('true');
  });

  test('min and max on a number field', async () => {
    render(<OneField type="number" min={1} max={10} />);
    expect(await typeAndRead('42')).toBe('true');
  });

  test('pattern on a password still needs more than 6 characters', async () => {
    render(<OneField type="password" pattern="[a-z]+" />);
    expect(await typeAndRead('abc')).toBe('true'); // too short, matches pattern
  });

  test('fields without constraints behave as before: spaces only is empty', async () => {
    render(<OneField type="text" />);
    expect(await typeAndRead('   ')).toBe('true');
  });
});
