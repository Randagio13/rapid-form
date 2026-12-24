import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { version } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { type SchemaResolver, useRapidForm } from '../src/index.js';

// With a resolver, rapid-form holds the submit until the schema answers, then
// submits again when it passes: actions and onSubmit run once, valid only.

const resolver: SchemaResolver = async ({ email }) => ({
  email: String(email).includes('@') ? undefined : 'Invalid email'
});
const isReact19 = Number(version.split('.')[0]) >= 19;

function Form(props: {
  action?: (fd: FormData) => void;
  onSubmit?: (email: string) => void;
}) {
  const { refValidation, errors } = useRapidForm();
  return (
    <form
      action={props.action}
      onSubmit={
        props.onSubmit &&
        ((e) => {
          e.preventDefault();
          props.onSubmit?.(String(new FormData(e.currentTarget).get('email')));
        })
      }
      ref={(ref) => refValidation(ref, { resolver })}
    >
      <input name="email" data-testid="email" />
      <span data-testid="msg">{errors['email']?.message ?? ''}</span>
      <button type="submit">Send</button>
    </form>
  );
}

async function submit(email: string) {
  await userEvent.type(screen.getByTestId('email'), email);
  await userEvent.click(screen.getByRole('button'));
}

test.skipIf(!isReact19)(
  'a form action runs once, with the data, when the schema passes',
  async () => {
    const action = vi.fn();
    render(<Form action={(fd) => action(fd.get('email'))} />);
    await submit('a@b.co');
    await waitFor(() => expect(action).toHaveBeenCalledWith('a@b.co'));
    await new Promise((r) => setTimeout(r, 20));
    expect(action).toHaveBeenCalledTimes(1);
  }
);

test.skipIf(!isReact19)(
  'a form action does not run when the schema fails',
  async () => {
    const action = vi.fn();
    render(<Form action={(fd) => action(fd.get('email'))} />);
    await submit('bad');
    await waitFor(() =>
      expect(screen.getByTestId('msg').textContent).toBe('Invalid email')
    );
    expect(action).not.toHaveBeenCalled();
  }
);

test('onSubmit runs once, with the data, when the schema passes', async () => {
  const onSubmit = vi.fn();
  render(<Form onSubmit={onSubmit} />);
  await submit('a@b.co');
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith('a@b.co'));
  await new Promise((r) => setTimeout(r, 20));
  expect(onSubmit).toHaveBeenCalledTimes(1);
});

test('onSubmit does not run when the schema fails', async () => {
  const onSubmit = vi.fn();
  render(<Form onSubmit={onSubmit} />);
  await submit('bad');
  await waitFor(() =>
    expect(screen.getByTestId('msg').textContent).toBe('Invalid email')
  );
  expect(onSubmit).not.toHaveBeenCalled();
});

const seen: boolean[] = [];
const watch = (e: Event) => seen.push(e.defaultPrevented);
afterEach(() => {
  document.removeEventListener('submit', watch);
  seen.length = 0;
});

test('a form with no action is never submitted by the browser (no page reload)', async () => {
  document.addEventListener('submit', watch);
  render(<Form />);
  await submit('a@b.co');
  await waitFor(() => expect(seen.length).toBeGreaterThan(0));
  expect(seen.every(Boolean)).toBe(true);
});
