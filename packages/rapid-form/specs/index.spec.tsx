import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { type ElementType, Form } from './utils/FormComponent.js';

describe('Default settings', () => {
  test('Input type text by default event with no errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-text',
        type: 'text',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    let input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('type', 'text');
    await user.type(input, 'test');
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', 'test');
    const inputError = screen.getByTestId('input-text-error');
    expect(inputError.textContent).toBe('');
    const submitButton = screen.getByTestId('submit-button');
    await fireEvent.submit(submitButton);
    // The reset runs right after the submit event, not inside it.
    await waitFor(() =>
      expect(screen.getByTestId('input-text')).toHaveProperty('value', '')
    );
  });

  test('Input type text by blur event with no errors and reset', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-text',
        type: 'text',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(
      <Form
        elements={elements}
        config={{ eventType: 'blur', resetOnSubmit: false }}
      />
    );
    let input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('type', 'text');
    await user.type(input, 'test');
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', 'test');
    const inputError = screen.getByTestId('input-text-error');
    expect(inputError.textContent).toBe('');
    const submitButton = screen.getByTestId('submit-button');
    await fireEvent.submit(submitButton);
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', 'test');
  });

  test('Input type text by blur event with no errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-text',
        type: 'text',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} config={{ eventType: 'blur' }} />);
    let input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('type', 'text');
    await user.type(input, 'test');
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', 'test');
    const inputError = screen.getByTestId('input-text-error');
    expect(inputError.textContent).toBe('');
  });

  test('Input type text by blur event with errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-text',
        type: 'text',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} config={{ eventType: 'blur' }} />);
    let input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('type', 'text');
    await user.type(input, ' ');
    await user.tab();
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', ' ');
    const inputError = screen.getByTestId('input-text-error');
    expect(inputError.textContent).not.toBe('');
  });

  test('Input type email by default event', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-email',
        type: 'email',
        required: true
      }
    ];
    const user = userEvent.setup();
    const email = 'test@a.co';
    render(<Form elements={elements} />);
    let input = screen.getByTestId('input-email');
    expect(input).toHaveProperty('type', 'email');
    await user.type(input, email);
    input = screen.getByTestId('input-email');
    expect(input).toHaveProperty('value', email);
  });

  test('Input type email by blur event', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-email',
        type: 'email',
        required: true
      }
    ];
    const user = userEvent.setup();
    const email = 'test@a.co';
    render(<Form elements={elements} config={{ eventType: 'blur' }} />);
    let input = screen.getByTestId('input-email');
    expect(input).toHaveProperty('type', 'email');
    await user.type(input, email);
    await user.tab();
    input = screen.getByTestId('input-email');
    expect(input).toHaveProperty('value', email);
  });

  test('Input type text with custom validation function without errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-text',
        type: 'text',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(
      <Form
        elements={elements}
        config={{
          validations: {
            'input-text': {
              validation: ({ value }) => value.length > 3,
              message: 'The input must be more than 3 characters'
            }
          }
        }}
      />
    );
    let input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('type', 'text');
    await user.type(input, 'test');
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', 'test');
    const inputError = screen.getByTestId('input-text-error');
    expect(inputError.textContent).toBe('');
  });

  test('Input type text with custom validation function with errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-text',
        type: 'text',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(
      <Form
        elements={elements}
        config={{
          validations: {
            'input-text': {
              validation: ({ value }) => value.length > 3,
              message: 'The input must be more than 3 characters'
            }
          }
        }}
      />
    );
    let input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('type', 'text');
    await user.type(input, 'tes');
    input = screen.getByTestId('input-text');
    expect(input).toHaveProperty('value', 'tes');
    const inputError = screen.getByTestId('input-text-error');
    expect(inputError.textContent).toBe(
      'The input must be more than 3 characters'
    );
  });

  test('field named "constructor" is safely ignored — no crash, no state corruption', async () => {
    // A field whose name matches an unsafe key (__proto__, constructor, prototype)
    // must be silently skipped by deepMerge so it cannot shadow Object properties.
    const elements: ElementType[] = [
      { as: 'input', name: 'constructor', type: 'text', required: true }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    const input = screen.getByTestId('constructor');
    // Triggering input events dispatches an action with key "constructor" inside
    // values/errors — deepMerge's UNSAFE_KEYS guard (line 67 reducer.ts) must fire.
    await user.type(input, 'hello');
    await user.clear(input);
    // No exception thrown; error span stays empty because the key was filtered.
    expect(screen.getByTestId('constructor-error').textContent).toBe('');
  });

  test('Input type password by default event without errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-password',
        type: 'password',
        required: true
      }
    ];
    const user = userEvent.setup();
    const password = '1234567';
    render(<Form elements={elements} />);
    let input = screen.getByTestId('input-password');
    expect(input).toHaveProperty('type', 'password');
    await user.type(input, password);
    input = screen.getByTestId('input-password');
    expect(input).toHaveProperty('value', password);
    const inputError = screen.getByTestId('input-password-error');
    expect(inputError.textContent).toBe('');
  });

  test('Input type password by default event with errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-password',
        type: 'password',
        required: true
      }
    ];
    const user = userEvent.setup();
    const password = '123456';
    render(<Form elements={elements} />);
    let input = screen.getByTestId('input-password');
    expect(input).toHaveProperty('type', 'password');
    await user.type(input, password);
    input = screen.getByTestId('input-password');
    expect(input).toHaveProperty('value', password);
    const inputError = screen.getByTestId('input-password-error');
    expect(inputError.textContent).toBe('Invalid format or required field');
  });

  test('Input type textarea by default event with errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'textarea',
        name: 'textarea-element',
        type: 'password',
        required: true
      }
    ];
    const user = userEvent.setup();
    const text = ' ';
    render(<Form elements={elements} />);
    let input = screen.getByTestId('textarea-element');
    await user.type(input, text);
    input = screen.getByTestId('textarea-element');
    expect(input).toHaveProperty('value', text);
    const inputError = screen.getByTestId('textarea-element-error');
    expect(inputError.textContent).toBe('Invalid format or required field');
  });

  test('Input type checkbox by default event with no errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-checkbox',
        type: 'checkbox',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    let input = screen.getByTestId('input-checkbox');
    expect(input).toHaveProperty('type', 'checkbox');
    await user.click(input);
    input = screen.getByTestId('input-checkbox');
    expect(input).toHaveProperty('checked', true);
    expect(input).toHaveProperty('value', 'on');
    const inputError = screen.getByTestId('input-checkbox-error');
    expect(inputError.textContent).toBe('');
  });

  test('Input type checkbox by default event with errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-checkbox',
        type: 'checkbox',
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    let input = screen.getByTestId('input-checkbox');
    expect(input).toHaveProperty('type', 'checkbox');
    await user.click(input);
    input = screen.getByTestId('input-checkbox');
    expect(input).toHaveProperty('checked', true);
    expect(input).toHaveProperty('value', 'on');
    await user.click(input);
    expect(input).toHaveProperty('checked', false);
    const inputError = screen.getByTestId('input-checkbox-error');
    expect(inputError.textContent).not.toBe('');
  });
  test('Select element with default value', async () => {
    const elements: ElementType[] = [
      {
        as: 'select',
        type: 'select',
        name: 'select-element',
        options: [
          { label: 'Option 1', value: 'option1' },
          { label: 'Option 2', value: 'option2' },
          { label: 'Option 3', value: 'option3' }
        ],
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    const select = screen.getByTestId('select-element');
    await user.selectOptions(select, 'option1');
    expect(select).toHaveProperty('value', 'option1');
    const selectError = screen.getByTestId('select-element-error');
    expect(selectError.textContent).toBe('');
  });

  test('Select element with custom value', async () => {
    const elements: ElementType[] = [
      {
        as: 'select',
        name: 'select-element',
        options: [
          { label: 'Option 1', value: 'option1' },
          { label: 'Option 2', value: 'option2' },
          { label: 'Option 3', value: 'option3' }
        ],
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    const select = screen.getByTestId('select-element');
    await user.selectOptions(select, 'option1');
    expect(select).toHaveProperty('value', 'option1');
    await user.selectOptions(select, 'option2');
    expect(select).toHaveProperty('value', 'option2');
    const selectError = screen.getByTestId('select-element-error');
    expect(selectError.textContent).toBe('');
  });

  test('Select element with no value selected', async () => {
    const elements: ElementType[] = [
      {
        as: 'select',
        name: 'select-element',
        options: [
          { label: 'No value', value: '' },
          { label: 'Option 1', value: 'option1' },
          { label: 'Option 2', value: 'option2' },
          { label: 'Option 3', value: 'option3' }
        ],
        required: true
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);
    const select = screen.getByTestId('select-element');
    await user.selectOptions(select, '');
    expect(select).toHaveProperty('value', '');
    const selectError = screen.getByTestId('select-element-error');
    expect(selectError.textContent).not.toBe('');
  });

  test('Input type email and password by default event with no errors', async () => {
    const elements: ElementType[] = [
      {
        as: 'input',
        name: 'input-email',
        type: 'email',
        required: true
      },
      {
        as: 'input',
        name: 'input-password',
        type: 'password',
        required: true
      },
      {
        as: 'textarea',
        name: 'textarea-element',
        required: false
      }
    ];
    const user = userEvent.setup();
    render(<Form elements={elements} />);

    let input = screen.getByTestId('input-email');
    expect(input).toHaveProperty('type', 'email');
    await user.type(input, 'demo@demo.co');
    input = screen.getByTestId('input-email');
    expect(input).toHaveProperty('value', 'demo@demo.co');
    const inputError = screen.getByTestId('input-email-error');
    expect(inputError.textContent).toBe('');

    let inputPassword = screen.getByTestId('input-password');
    expect(inputPassword).toHaveProperty('type', 'password');
    await user.type(inputPassword, 'Test123');
    inputPassword = screen.getByTestId('input-password');
    expect(inputPassword).toHaveProperty('value', 'Test123');
    const inputPasswordError = screen.getByTestId('input-password-error');
    expect(inputPasswordError.textContent).toBe('');

    let textarea = screen.getByTestId('textarea-element');
    await user.type(textarea, 'Hello World');
    textarea = screen.getByTestId('textarea-element');
    expect(textarea).toHaveProperty('value', 'Hello World');
    const textareaError = screen.getByTestId('textarea-element-error');
    expect(textareaError.textContent).toBe('');
    const submitButton = screen.getByTestId('submit-button');
    await fireEvent.submit(submitButton);
    await waitFor(() =>
      expect(screen.getByTestId('input-email')).toHaveProperty('value', '')
    );
    inputPassword = screen.getByTestId('input-password');
    expect(inputPassword).toHaveProperty('value', '');
    textarea = screen.getByTestId('textarea-element');
    expect(textarea).toHaveProperty('value', '');
  });
});
