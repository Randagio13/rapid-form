import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { type Config, useRapidForm } from '../../src/index.js';

// Radio groups with real clicks: one field spread across several elements.

afterEach(cleanup);

function Sizes(props: {
  config?: Config;
  requiredOn: number[];
  onSubmit?: () => void;
}) {
  const { refValidation, errors, isValid } = useRapidForm();
  return (
    <form
      ref={(ref) => refValidation(ref, props.config)}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit?.();
      }}
    >
      {['s', 'm', 'l'].map((size, i) => (
        <label key={size}>
          <input
            type="radio"
            name="size"
            value={size}
            required={props.requiredOn.includes(i)}
          />
          {size}
        </label>
      ))}
      <output data-testid="valid">{String(isValid)}</output>
      <output data-testid="error">{String(errors['size']?.isInvalid)}</output>
      <button type="submit">Send</button>
    </form>
  );
}

const text = (id: string) => screen.getByTestId(id).textContent;

test('required on the last radio: picking the first one updates the group', async () => {
  render(<Sizes requiredOn={[2]} />);
  await expect.poll(() => text('valid')).toBe('false');
  await userEvent.click(screen.getByLabelText('s'));
  await expect.poll(() => text('valid')).toBe('true');
  expect(text('error')).toBe('false');
});

test('a failing rule on the group blocks the submit and takes focus', async () => {
  const onSubmit = vi.fn();
  const validation = vi.fn(
    ({ value }: { value: string | string[] }) => value !== ''
  );
  const config: Config = { validations: { size: { validation } } };
  render(<Sizes config={config} requiredOn={[]} onSubmit={onSubmit} />);
  await expect.poll(() => text('valid')).toBe('false');
  await userEvent.click(screen.getByRole('button'));
  await expect.poll(() => text('error')).toBe('true');
  expect(onSubmit).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(screen.getByLabelText('s'));
  await userEvent.click(screen.getByLabelText('m'));
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).toHaveBeenCalledOnce();
});
