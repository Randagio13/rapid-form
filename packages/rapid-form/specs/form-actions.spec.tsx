import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, version } from 'react';
import { afterEach, expect, test } from 'vitest';
import { useRapidForm } from '../src/index.js';

// The form is reset on submit, but only after React (form actions) and the
// browser (a native post) have read its data.

test.skipIf(Number(version.split('.')[0]) < 19)(
  'a React 19 form action receives the submitted values',
  async () => {
    function Form() {
      const { refValidation } = useRapidForm();
      const [received, setReceived] = useState('');
      return (
        <form
          action={(fd: FormData) => setReceived(String(fd.get('email')))}
          ref={(ref) => refValidation(ref)}
        >
          <input name="email" type="email" required data-testid="email" />
          <button type="submit">Send</button>
          <output data-testid="received">{received}</output>
        </form>
      );
    }
    render(<Form />);
    await userEvent.type(screen.getByTestId('email'), 'a@b.co');
    await userEvent.click(screen.getByRole('button'));
    await waitFor(() =>
      expect(screen.getByTestId('received').textContent).toBe('a@b.co')
    );
    // ...and the form is still reset afterwards.
    await waitFor(() =>
      expect((screen.getByTestId('email') as HTMLInputElement).value).toBe('')
    );
  }
);

let captured: string | null = null;
const capture = (e: Event) => {
  captured = String(new FormData(e.target as HTMLFormElement).get('email'));
};
afterEach(() => document.removeEventListener('submit', capture));

test('a submit listener further up (like a native post) still sees the data', async () => {
  document.addEventListener('submit', capture);
  function Form() {
    const { refValidation } = useRapidForm();
    return (
      <form
        ref={(ref) => refValidation(ref)}
        onSubmit={(e) => e.preventDefault()}
      >
        <input name="email" type="email" required data-testid="email" />
        <button type="submit">Send</button>
      </form>
    );
  }
  render(<Form />);
  await userEvent.type(screen.getByTestId('email'), 'a@b.co');
  await userEvent.click(screen.getByRole('button'));
  expect(captured).toBe('a@b.co');
});
