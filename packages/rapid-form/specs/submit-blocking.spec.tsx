import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { version } from 'react';
import { expect, test, vi } from 'vitest';
import { type Config, useRapidForm } from '../src/index.js';

// Without a resolver, the browser blocks a submit only for its own
// constraints. rapid-form's rules (validations, password length) block it too.

const isReact19 = Number(version.split('.')[0]) >= 19;

const config: Config = {
  validations: {
    confirm: {
      validation: ({ value, formElements }) =>
        value ===
        (formElements.namedItem('password') as HTMLInputElement).value,
      message: 'Passwords do not match'
    },
    nickname: {
      validation: ({ value }) => value.length >= 3,
      message: 'Too short'
    }
  }
};

function Form(props: {
  onSubmit?: () => void;
  action?: (fd: FormData) => void;
}) {
  const { refValidation, errors } = useRapidForm();
  return (
    <form
      action={props.action}
      onSubmit={
        props.onSubmit &&
        ((e) => {
          e.preventDefault();
          props.onSubmit?.();
        })
      }
      ref={(ref) => refValidation(ref, config)}
    >
      <input name="password" data-testid="password" />
      <input name="confirm" data-testid="confirm" />
      <input name="nickname" data-testid="nickname" />
      <span data-testid="confirm-msg">{errors['confirm']?.message ?? ''}</span>
      <span data-testid="nickname-msg">
        {errors['nickname']?.message ?? ''}
      </span>
      <button type="submit">Send</button>
    </form>
  );
}

const field = (id: string) => screen.getByTestId(id) as HTMLInputElement;
const settle = () => new Promise((r) => setTimeout(r, 20));

test('a failing rule blocks onSubmit, shows every error and focuses the first', async () => {
  const onSubmit = vi.fn();
  render(<Form onSubmit={onSubmit} />);
  await userEvent.type(field('password'), 'secret1');
  await userEvent.type(field('confirm'), 'other');
  // nickname never touched: its rule still runs on submit.
  await userEvent.click(screen.getByRole('button'));
  await settle();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.getByTestId('confirm-msg').textContent).toBe(
    'Passwords do not match'
  );
  expect(screen.getByTestId('nickname-msg').textContent).toBe('Too short');
  expect(document.activeElement).toBe(field('confirm'));
  expect(field('confirm').value).toBe('other'); // not reset
});

test('a rule that passes after another field changes does not block', async () => {
  const onSubmit = vi.fn();
  render(<Form onSubmit={onSubmit} />);
  await userEvent.type(field('password'), 'secret');
  await userEvent.type(field('confirm'), 'secret1');
  await userEvent.type(field('nickname'), 'bob');
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).not.toHaveBeenCalled();
  // Fix the password, not the confirmation.
  await userEvent.type(field('password'), '1');
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(field('confirm').value).toBe(''));
});

test.skipIf(!isReact19)('a failing rule blocks a form action', async () => {
  const action = vi.fn();
  render(<Form action={(fd) => action(fd.get('nickname'))} />);
  await userEvent.type(field('nickname'), 'x');
  await userEvent.click(screen.getByRole('button'));
  await settle();
  expect(action).not.toHaveBeenCalled();
});

test('the built-in password rule blocks too', async () => {
  const onSubmit = vi.fn();
  function Pw() {
    const { refValidation } = useRapidForm();
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        ref={(ref) => refValidation(ref)}
      >
        <input type="password" name="pw" required data-testid="pw" />
        <button type="submit">Send</button>
      </form>
    );
  }
  render(<Pw />);
  await userEvent.type(field('pw'), 'short');
  await userEvent.click(screen.getByRole('button'));
  await settle();
  expect(onSubmit).not.toHaveBeenCalled();
  await userEvent.type(field('pw'), 'er!');
  await userEvent.click(screen.getByRole('button'));
  expect(onSubmit).toHaveBeenCalledTimes(1);
});
