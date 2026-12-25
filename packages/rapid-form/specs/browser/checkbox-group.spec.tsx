import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { type Config, useRapidForm } from '../../src/index.js';

// A checkbox group with real clicks: one field, its value the checked list.

afterEach(cleanup);

function Toppings(props: {
  config: Config;
  onSubmit: (sent: string[]) => void;
}) {
  const { refValidation, values, isValid } = useRapidForm();
  return (
    <form
      ref={(ref) => refValidation(ref, props.config)}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit(
          new FormData(e.currentTarget).getAll('toppings') as string[]
        );
      }}
    >
      {['ham', 'egg', 'olive'].map((t) => (
        <label key={t}>
          <input type="checkbox" name="toppings" value={t} />
          {t}
        </label>
      ))}
      <output data-testid="value">
        {JSON.stringify(values['toppings']?.value)}
      </output>
      <output data-testid="valid">{String(isValid)}</output>
      <button type="submit">Send</button>
    </form>
  );
}

test('an "at least one" rule passes with one box, and the form sends the list', async () => {
  const onSubmit = vi.fn();
  const config: Config = {
    resetOnSubmit: false,
    validations: {
      toppings: {
        validation: ({ value }) => value.length > 0,
        message: 'Pick one'
      }
    }
  };
  render(<Toppings config={config} onSubmit={onSubmit} />);
  const text = (id: string) => screen.getByTestId(id).textContent;
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.click(screen.getByLabelText('ham'));
  await userEvent.click(screen.getByLabelText('olive'));
  await expect.poll(() => text('value')).toBe('["ham","olive"]');
  expect(text('valid')).toBe('true');
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).toHaveBeenCalledWith(['ham', 'olive']);
});
