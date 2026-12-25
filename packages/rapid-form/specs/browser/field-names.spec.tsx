import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { useRapidForm } from '../../src/index.js';

// A field's name becomes a property of its form, over the form's own:
// `form.reset` is the field named "reset". rapid-form must not care.

afterEach(cleanup);

function Named(props: { name: string; onSubmit: () => void }) {
  const { refValidation, values, errors } = useRapidForm();
  return (
    <form
      ref={(ref) => refValidation(ref)}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit();
      }}
    >
      <input name={props.name} required aria-label="field" />
      <output data-testid="value">
        {JSON.stringify(values[props.name]?.value)}
      </output>
      <output data-testid="error">
        {String(errors[props.name]?.isInvalid)}
      </output>
      <button type="submit">Send</button>
    </form>
  );
}

for (const name of ['reset', 'elements']) {
  test(`a field named "${name}" is validated, submitted and reset`, async () => {
    const onSubmit = vi.fn();
    const crashes: string[] = [];
    const onError = (e: ErrorEvent) => crashes.push(e.message);
    window.addEventListener('error', onError);
    try {
      render(<Named name={name} onSubmit={onSubmit} />);
      const text = (id: string) => screen.getByTestId(id).textContent;
      const field = screen.getByLabelText('field') as HTMLInputElement;
      await userEvent.type(field, 'abc');
      await expect.poll(() => text('value')).toBe('"abc"');
      expect(text('error')).toBe('false');
      await userEvent.click(screen.getByRole('button'));
      expect(onSubmit).toHaveBeenCalledOnce();
      // resetOnSubmit, after the submit event
      await expect.poll(() => field.value).toBe('');
      await expect.poll(() => text('value')).toBe('""');
      expect(crashes).toEqual([]);
    } finally {
      window.removeEventListener('error', onError);
    }
  });
}
