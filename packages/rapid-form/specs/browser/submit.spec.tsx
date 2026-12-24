import { cleanup, render, screen } from '@testing-library/react';
import { version } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { type SchemaResolver, useRapidForm } from '../../src/index.js';

// What the user's code receives on submit, with a trusted click in a real
// browser. Default config: resetOnSubmit is on.

const syncResolver: SchemaResolver = ({ email }) => ({
  email: String(email).includes('@') ? undefined : 'Invalid email'
});
// Zod's safeParseAsync and Yup answer in a promise; a plain function does not.
const asyncResolver: SchemaResolver = async (values) => syncResolver(values);
type Mode = 'per-field' | 'async resolver' | 'sync resolver';
const isReact19 = Number(version.split('.')[0]) >= 19;

afterEach(cleanup);

function Form(props: {
  mode: Mode;
  action?: (fd: FormData) => void;
  onSubmit?: (email: string) => void;
  native?: boolean;
}) {
  const { refValidation, errors } = useRapidForm();
  return (
    <>
      <form
        action={props.native ? '/echo' : props.action}
        target={props.native ? 'sink' : undefined}
        onSubmit={
          props.onSubmit &&
          ((e) => {
            e.preventDefault();
            props.onSubmit?.(
              String(new FormData(e.currentTarget).get('email'))
            );
          })
        }
        ref={(ref) =>
          refValidation(
            ref,
            props.mode === 'per-field'
              ? undefined
              : {
                  resolver:
                    props.mode === 'sync resolver'
                      ? syncResolver
                      : asyncResolver
                }
          )
        }
      >
        <input name="email" required data-testid="email" />
        <span data-testid="msg">{errors['email']?.message ?? ''}</span>
        <button type="submit">Send</button>
      </form>
      {props.native && <iframe name="sink" title="sink" />}
    </>
  );
}

async function submit(email: string) {
  await userEvent.fill(screen.getByTestId('email'), email);
  await userEvent.click(screen.getByRole('button'));
}
const field = () => screen.getByTestId('email') as HTMLInputElement;
const sinkQuery = () =>
  (document.querySelector('iframe') as HTMLIFrameElement).contentWindow
    ?.location.search;
const settle = () => new Promise((r) => setTimeout(r, 300));

for (const mode of ['per-field', 'async resolver', 'sync resolver'] as const) {
  test(`${mode}: onSubmit gets the data once, then the field resets`, async () => {
    const onSubmit = vi.fn();
    render(<Form mode={mode} onSubmit={onSubmit} />);
    await submit('a@b.co');
    await expect.poll(() => onSubmit.mock.calls).toEqual([['a@b.co']]);
    await expect.poll(() => field().value).toBe('');
    await settle();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  test.skipIf(!isReact19)(
    `${mode}: a form action gets the data once`,
    async () => {
      const action = vi.fn();
      render(<Form mode={mode} action={(fd) => action(fd.get('email'))} />);
      await submit('a@b.co');
      await expect.poll(() => action.mock.calls).toEqual([['a@b.co']]);
      await settle();
      expect(action).toHaveBeenCalledTimes(1);
    }
  );

  test(`${mode}: a native submit sends the data`, async () => {
    render(<Form mode={mode} native />);
    await submit('a@b.co');
    await expect.poll(sinkQuery).toBe('?email=a%40b.co');
  });
}

test('resolver: nothing is submitted while the schema fails', async () => {
  const mode = 'async resolver';
  const onSubmit = vi.fn();
  const action = vi.fn();
  render(<Form mode={mode} onSubmit={onSubmit} />);
  await submit('bad');
  await expect
    .poll(() => screen.getByTestId('msg').textContent)
    .toBe('Invalid email');
  // The click moved focus to the button (or nowhere, in WebKit): back to the field.
  await expect.poll(() => document.activeElement).toBe(field());
  cleanup();
  if (isReact19) {
    render(<Form mode={mode} action={(fd) => action(fd.get('email'))} />);
    await submit('bad');
    await expect
      .poll(() => screen.getByTestId('msg').textContent)
      .toBe('Invalid email');
    cleanup();
  }
  render(<Form mode={mode} native />);
  await submit('bad');
  await expect
    .poll(() => screen.getByTestId('msg').textContent)
    .toBe('Invalid email');
  await settle();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(action).not.toHaveBeenCalled();
  expect(sinkQuery()).not.toContain('email');
});

test('per-field: a failing custom rule blocks the submit and takes focus', async () => {
  const onSubmit = vi.fn();
  function RuleForm() {
    const { refValidation } = useRapidForm();
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        ref={(ref) =>
          refValidation(ref, {
            validations: { code: { validation: ({ value }) => value === 'ok' } }
          })
        }
      >
        <input name="code" data-testid="email" />
        <button type="submit">Send</button>
      </form>
    );
  }
  render(<RuleForm />);
  await submit('nope');
  await expect.poll(() => document.activeElement).toBe(field());
  await settle();
  expect(onSubmit).not.toHaveBeenCalled();
  await submit('ok');
  await expect.poll(() => onSubmit.mock.calls.length).toBe(1);
});
