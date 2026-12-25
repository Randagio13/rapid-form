// The library's own source (tsconfig alias), so the demo always runs main.
import { useRapidForm } from '@rapid-form';
import { useRef, useState } from 'react';
import './LiveDemo.css';

type EventType = 'input' | 'blur';

const FIELDS = [
  {
    name: 'name',
    label: 'Name',
    type: 'text',
    autoComplete: 'name',
    placeholder: 'Ada Lovelace',
    message: 'Tell us your name.'
  },
  {
    name: 'email',
    label: 'Email',
    type: 'email',
    autoComplete: 'email',
    placeholder: 'you@example.com',
    message: 'Enter an email address like you@example.com.'
  },
  {
    name: 'password',
    label: 'Password',
    type: 'password',
    autoComplete: 'new-password',
    placeholder: 'More than 6 characters',
    message: 'Use more than 6 characters.'
  }
] as const;

// The example from the Validation rules page: keep the browser's email check
// and also require a dot in the domain, so `a.a@c` fails.
const CUSTOM_EMAIL_RULE = {
  validation: ({
    formElements
  }: {
    formElements: HTMLFormControlsCollection;
  }) => {
    const input = formElements.namedItem('email') as HTMLInputElement;
    return input.validity.valid && /@[^@.\s]+(\.[^@.\s]+)+$/.test(input.value);
  },
  message: 'Use an address with a full domain, like you@example.com.'
};

function DemoForm({
  eventType,
  customEmail
}: {
  eventType: EventType;
  customEmail: boolean;
}) {
  const { refValidation, values, errors, isValid } = useRapidForm();
  const renders = useRef(0);
  renders.current += 1;
  // The mount is two renders: the first, then one with the form in place.
  const rerenders = Math.max(0, renders.current - 2);
  const [sent, setSent] = useState(false);

  return (
    <>
      <div className="rf-demo__renders">
        <span>Re-renders</span>
        <strong key={rerenders} className="rf-demo__count">
          {rerenders}
        </strong>
      </div>
      <p className="rf-demo__hint">
        {eventType === 'input'
          ? 'Errors update as you type. One re-render per keystroke.'
          : 'Type freely: no re-renders until you leave a field.'}
      </p>
      <div className="rf-demo__body">
        <form
          className="rf-demo__form"
          ref={(ref) =>
            refValidation(ref, {
              eventType,
              ...(customEmail && { validations: { email: CUSTOM_EMAIL_RULE } })
            })
          }
          onSubmit={(e) => {
            // rapid-form resets the form on submit; stop the page navigation.
            e.preventDefault();
            setSent(true);
          }}
          // Only when needed: an extra state update would inflate the counter.
          onInput={sent ? () => setSent(false) : undefined}
          noValidate
        >
          {FIELDS.map((f) => {
            const invalid = errors[f.name]?.isInvalid === true;
            return (
              <div className="rf-demo__field" key={f.name}>
                <label htmlFor={`rf-demo-${f.name}`}>{f.label}</label>
                <input
                  id={`rf-demo-${f.name}`}
                  name={f.name}
                  type={f.type}
                  autoComplete={f.autoComplete}
                  placeholder={f.placeholder}
                  required
                  aria-invalid={invalid}
                  aria-describedby={
                    invalid ? `rf-demo-${f.name}-error` : undefined
                  }
                />
                {invalid && (
                  <p className="rf-demo__error" id={`rf-demo-${f.name}-error`}>
                    {/* With the custom rule on, show the message set in its config. */}
                    {customEmail && f.name === 'email'
                      ? errors.email?.message
                      : f.message}
                  </p>
                )}
              </div>
            );
          })}
          <button type="submit" disabled={!isValid}>
            Create account
          </button>
          <p className="rf-demo__status" aria-live="polite">
            {sent ? 'Sent. rapid-form validated it and reset the form.' : ''}
          </p>
        </form>

        <section
          className="rf-demo__state"
          aria-label="What useRapidForm returns"
        >
          <table>
            <caption>
              <code>values</code>, <code>errors</code> and <code>isValid</code>,
              live
            </caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">Value</th>
                <th scope="col">Valid</th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map((f) => {
                const raw = values[f.name]?.value;
                const value = typeof raw === 'string' ? raw : '';
                const shown =
                  f.type === 'password' ? '•'.repeat(value.length) : value;
                const state = errors[f.name]?.isInvalid;
                return (
                  <tr key={f.name}>
                    <th scope="row">
                      <code>{f.name}</code>
                    </th>
                    <td className="rf-demo__value">
                      {shown === '' ? (
                        <span className="rf-demo__empty">—</span>
                      ) : (
                        shown
                      )}
                    </td>
                    <td
                      className={
                        state === undefined
                          ? 'rf-demo__empty'
                          : state
                            ? 'rf-demo__bad'
                            : 'rf-demo__good'
                      }
                    >
                      {state === undefined ? 'not yet' : state ? 'no' : 'yes'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">
                  <code>isValid</code>
                </th>
                {/* Every field's rule, untouched ones too: what a submit checks. */}
                <td
                  colSpan={2}
                  className={isValid ? 'rf-demo__good' : 'rf-demo__bad'}
                >
                  <code>{String(isValid)}</code>
                </td>
              </tr>
            </tfoot>
          </table>
        </section>
      </div>
    </>
  );
}

export default function LiveDemo() {
  const [eventType, setEventType] = useState<EventType>('input');
  const [customEmail, setCustomEmail] = useState(false);
  return (
    <div className="rf-demo not-content">
      <fieldset className="rf-demo__mode">
        <legend>Validate on</legend>
        {(['input', 'blur'] as const).map((t) => (
          <label key={t}>
            <input
              type="radio"
              name="rf-demo-event"
              value={t}
              checked={eventType === t}
              onChange={() => setEventType(t)}
            />
            <code>{t}</code>
          </label>
        ))}
      </fieldset>
      <label className="rf-demo__rule">
        <input
          type="checkbox"
          checked={customEmail}
          onChange={(e) => setCustomEmail(e.target.checked)}
        />
        <span>
          Custom email rule: the domain needs a dot.{' '}
          <span className="rf-demo__rule-note">
            By default the browser accepts <code>a.a@c</code>; this adds a{' '}
            <a href="/rapid-form/reference/validation-rules/#changing-a-rule">
              <code>validations</code> entry
            </a>
            .
          </span>
        </span>
      </label>
      {/* A new eventType needs fresh listeners; the email rule does not:
          rapid-form reads the latest config on every event. */}
      <DemoForm
        key={eventType}
        eventType={eventType}
        customEmail={customEmail}
      />
    </div>
  );
}
