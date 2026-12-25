import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { type Config, useRapidForm } from '../src/index.js';

// Checkboxes sharing a name are one field, like a radio group: its value is
// the list of checked values, as FormData sends it.

let api: ReturnType<typeof useRapidForm>;

function Toppings(props: { config?: Config; onSubmit?: () => void }) {
  api = useRapidForm();
  return (
    <form
      ref={(ref) => api.refValidation(ref, props.config)}
      onSubmit={(e) => {
        e.preventDefault();
        props.onSubmit?.();
      }}
    >
      {['ham', 'egg', 'olive'].map((t) => (
        <label key={t}>
          <input type="checkbox" name="toppings" value={t} />
          {t}
        </label>
      ))}
      <button type="submit">Send</button>
    </form>
  );
}

const click = (label: string) => userEvent.click(screen.getByLabelText(label));

test('values hold the checked values of the group', async () => {
  render(
    <Toppings config={{ trackUnvalidatedFields: true, resetOnSubmit: false }} />
  );
  await click('ham');
  await click('egg');
  await click('ham');
  expect(api.values['toppings']?.value).toEqual(['egg']);
});

test('a resolver receives the list', async () => {
  const seen: unknown[] = [];
  render(
    <Toppings
      config={{
        resetOnSubmit: false,
        resolver: (values) => {
          seen.push(values['toppings']);
          return {};
        }
      }}
    />
  );
  await click('egg');
  await waitFor(() => expect(seen.at(-1)).toEqual(['egg']));
});

test('an "at least one" rule runs on the group, once', async () => {
  let submitted = 0;
  const got: unknown[] = [];
  render(
    <Toppings
      config={{
        resetOnSubmit: false,
        validations: {
          toppings: {
            validation: ({ value }) => (got.push(value), value.length > 0),
            message: 'Pick one'
          }
        }
      }}
      onSubmit={() => submitted++}
    />
  );
  await click('ham');
  await click('egg');
  await click('ham');
  expect(api.errors['toppings']?.isInvalid).toBe(false);
  expect(api.isValid).toBe(true);
  got.length = 0;
  void api.isValid;
  expect(got).toEqual([['egg']]);
  await userEvent.click(screen.getByRole('button'));
  expect(submitted).toBe(1);
  await click('egg');
  expect(api.errors['toppings']?.message).toBe('Pick one');
  await userEvent.click(screen.getByRole('button'));
  expect(submitted).toBe(1);
});

test('reset empties the group to a list', async () => {
  render(<Toppings config={{ trackUnvalidatedFields: true }} />);
  await click('olive');
  await userEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(api.values['toppings']?.value).toEqual([]));
});

function Consents() {
  api = useRapidForm();
  return (
    <form ref={(ref) => api.refValidation(ref, { resetOnSubmit: false })}>
      <label>
        <input type="checkbox" name="consent" value="terms" required />
        terms
      </label>
      <label>
        <input type="checkbox" name="consent" value="news" />
        news
      </label>
    </form>
  );
}

test('required on some boxes: every box updates the group, judged as a whole', async () => {
  render(<Consents />);
  await click('news');
  // news has no rule of its own, but terms is still unchecked.
  expect(api.values['consent']?.value).toEqual(['news']);
  expect(api.errors['consent']?.isInvalid).toBe(true);
  expect(api.isValid).toBe(false);
  await click('terms');
  expect(api.errors['consent']?.isInvalid).toBe(false);
  expect(api.isValid).toBe(true);
  await click('news');
  expect(api.values['consent']?.value).toEqual(['terms']);
  expect(api.errors['consent']?.isInvalid).toBe(false);
});
