import type { Dispatch } from 'react';
import {
  addTrackedEventListener,
  disconnectObserver,
  getConfig,
  getRegisteredNames,
  hasEventListener,
  isLatestResolverRun,
  registerFieldName,
  setConfig,
  setObserver,
  startResolverRun
} from './events.js';
import type { Action, State } from './reducer.js';

type EventType = 'change' | 'blur' | 'input';

/**
 * Validation function — return true if the value is valid.
 */
type ValidationFunction = (props: {
  value: string | string[];
  formElements: HTMLFormControlsCollection;
}) => boolean;

type ValidationConfig = Record<
  string,
  {
    /** Replaces the built-in rules for this field. */
    validation: ValidationFunction;
    /** Overrides the top-level `eventType` for this field only. */
    eventType?: EventType;
    /** The error message when `validation` returns false. */
    message?: string;
  }
>;

/**
 * Schema resolver function.
 * Receives all current form values and returns a map of field names to error
 * messages. Return undefined (or omit the key) for fields that are valid.
 * Both sync and async resolvers are supported.
 */
export type SchemaResolver = (
  values: Record<string, string | string[]>
) =>
  | Record<string, string | undefined>
  | Promise<Record<string, string | undefined>>;

export interface ValidationProps {
  /**
   * Reference to form element
   */
  ref: HTMLFormElement;
  /**
   * Dispatch action to reducer
   */
  dispatch: Dispatch<Action>;
  /**
   * Configure event type for validation (change, blur, input)
   * @default { eventType: 'input', resetOnSubmit: true }
   */
  config?:
    | {
        /**
         * The DOM event that validates a field. Per field, `validations`
         * can override it.
         * @default 'input'
         */
        eventType?: EventType;
        // Documented on Config in index.ts, which retypes it by field name.
        validations?: ValidationConfig;
        /**
         * Clear the fields, `values` and `errors` after a submit that passes
         * validation. A blocked submit never resets.
         * @default true
         */
        resetOnSubmit?: boolean;
        /**
         * Schema resolver for library-agnostic schema validation (Zod, Yup…).
         * When provided it replaces per-field `validations`.
         */
        resolver?: SchemaResolver;
        /**
         * Track named fields that are neither `required` nor listed in
         * `validations`. They get listeners (so `values[name]` stays populated
         * and unmount cleanup applies) but no validation constraint.
         * Resolver mode already tracks every named field, so this is a no-op
         * there.
         * @default false
         */
        trackUnvalidatedFields?: boolean;
      }
    | undefined;
}

function inputValidation(element: HTMLInputElement): boolean {
  // The browser's own constraints first, for every field: type (email, url,
  // number…), pattern, minlength/maxlength, min/max, step.
  if (element.validity?.valid === false) return false;
  switch (element.type) {
    case 'password':
      // Always a string: only groups, select multiple and files give lists.
      return fieldValue(element).length > 6;
    default:
      // Correct for both forms: a non-empty string, or a non-empty list.
      return fieldValue(element).length > 0;
  }
}

/**
 * The state value for a field. A checkbox reports its checked state, not its
 * `value` attribute (`'on'` either way); checkboxes sharing a name report the
 * list of checked values, as FormData sends them. A radio group reports the
 * selected value, or `''`.
 */
function fieldValue(element: HTMLInputElement): string | string[] {
  if (element.type === 'checkbox') {
    const boxes = group(element);
    return boxes.length > 1
      ? boxes.filter((b) => b.checked).map((b) => b.value.trim())
      : String(element.checked);
  }
  if (element.type === 'radio') {
    return (
      group(element)
        .find((r) => r.checked)
        ?.value.trim() ?? ''
    );
  }
  if (element instanceof HTMLSelectElement) {
    return element.multiple
      ? Array.from(element.selectedOptions, (o) => o.value.trim())
      : element.value.trim();
  }
  if (element.type === 'file' && element.multiple) {
    return Array.from(element.files ?? [], (f) => f.name);
  }
  return element.value.trim();
}

/**
 * The elements of the radio group or checkbox group `element` belongs to:
 * one field spread across elements of one type and one name. The browser's
 * own lookup by name, not a walk of the form; it matches ids too, hence the
 * filter. Not a selector built from the name, which comes from user markup.
 */
function group(element: HTMLInputElement): HTMLInputElement[] {
  const items = element.form && controls(element.form).namedItem(element.name);
  return (
    (items instanceof RadioNodeList
      ? Array.from(items)
      : [element]) as HTMLInputElement[]
  ).filter((el) => el.type === element.type && el.name === element.name);
}

/**
 * Decide whether a field's current value is valid.
 *
 * `isValidated` is false for fields tracked only via
 * `config.trackUnvalidatedFields` — they exist in state so consumers can read
 * `values[name]`, but carry no constraint of their own.
 */
/**
 * Whether a field passes rapid-form's per-field rules right now: its custom
 * `validations` entry if it has one, otherwise the built-in rules. Fields that
 * are neither required nor in `validations` always pass.
 */
function fieldIsValid(
  target: HTMLInputElement,
  form: HTMLFormElement
): boolean {
  const rule = own(getConfig(form).validations, target.name);
  if (rule) {
    return rule.validation({
      value: fieldValue(target),
      formElements: controls(form)
    });
  }
  // A group is judged as a whole, whichever element is asked. The browser
  // marks each required box left unchecked, and every radio of a required
  // group with none picked.
  if (isGrouped(target)) {
    return group(target).every((el) => el.validity.valid);
  }
  return !target.hasAttribute('required') || inputValidation(target);
}

/**
 * The tracked fields a submit checks, in the form's order. A radio or
 * checkbox group is one field, judged as a whole: its first element stands
 * for it (checking the others would repeat it, each walking the group).
 */
function fieldsToCheck(form: HTMLFormElement): HTMLInputElement[] {
  const names = getRegisteredNames(form);
  const done = new Set<string>();
  return (Array.from(controls(form)) as HTMLInputElement[]).filter((el) => {
    if (!names.has(el.name) || done.has(el.name)) return false;
    if (isGrouped(el)) done.add(el.name);
    return true;
  });
}

/** Radios and checkboxes: elements that share their name form one field. */
const isGrouped = (el: HTMLInputElement): boolean =>
  el.type === 'radio' || el.type === 'checkbox';

/**
 * `form.elements`, even with a field named "elements": a field's name
 * becomes a property of its form, over the form's own (`form.reset` too).
 */
function controls(form: HTMLFormElement): HTMLFormControlsCollection {
  return Object.getOwnPropertyDescriptor(
    HTMLFormElement.prototype,
    'elements'
  )?.get?.call(form);
}

// The last isValid each form showed, in per-field mode.
const shownValid = new WeakMap<HTMLFormElement, boolean>();

/**
 * Whether a submit would pass now. Per-field mode checks every tracked field
 * in the DOM; resolver mode trusts its last run, which covers every field.
 */
export function isFormValid(
  form: HTMLFormElement | null,
  errors: State['errors']
): boolean {
  if (!form) return false;
  if (getConfig(form).resolver) {
    // Nothing to compare when a config changes: the errors already follow.
    shownValid.delete(form);
    const entries = Object.values(errors);
    return entries.length > 0 && entries.every((e) => !e.isInvalid);
  }
  const valid = fieldsToCheck(form).every((el) => fieldIsValid(el, form));
  shownValid.set(form, valid);
  return valid;
}

const UNSAFE_FIELD_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * `map[key]`, but only an own property: a field named `toString` must not
 * read Object.prototype.toString as its error or rule.
 */
function own<T>(
  map: Record<string, T> | undefined,
  key: string
): T | undefined {
  // Not hasOwnProperty.call: Biome's autofix turns it into Object.hasOwn
  // (ES2022), past our ES2020 target. CI checks dist for features like it.
  return map && Object.getOwnPropertyDescriptor(map, key)?.value;
}

/** A field's entry in `errors`: valid without a message, invalid with one. */
function errorEntry(
  name: string,
  value: string | string[],
  message?: string
): State['errors'][string] {
  return message == null
    ? { name, value, isInvalid: false, message: '' }
    : { name, value, isInvalid: true, errorType: 'invalidFormat', message };
}

/** Collect all named field values from a form's element collection. */
function collectFormValues(
  elements: HTMLFormControlsCollection
): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const el of Array.from(elements)) {
    const name = el.getAttribute('name');
    // One value per name: a group's value covers all its elements.
    if (!name || UNSAFE_FIELD_NAMES.has(name) || own(values, name) != null) {
      continue;
    }
    values[name] = fieldValue(el as HTMLInputElement);
  }
  return values;
}

/**
 * Run the resolver, dispatch errors for every field, and return whether all
 * fields passed validation. A run overtaken by a newer one dispatches nothing
 * and returns false.
 */
async function dispatchResolverResults(
  form: HTMLFormElement,
  resolver: SchemaResolver,
  dispatch: Dispatch<Action>,
  numberOfRequiredFields: number
): Promise<Record<string, string | undefined> | undefined> {
  const run = startResolverRun(form);
  const formValues = collectFormValues(controls(form));
  const resolverErrors = await Promise.resolve(resolver(formValues));
  // A newer run started while this one was pending (e.g. a slow async check
  // for an older value): its result wins, this one is stale.
  if (!isLatestResolverRun(form, run)) return;
  const newErrors: State['errors'] = {};
  const newValues: State['values'] = {};
  for (const [name, value] of Object.entries(formValues)) {
    newValues[name] = { name, value };
    newErrors[name] = errorEntry(name, value, own(resolverErrors, name));
  }
  // Errors not tied to a named field (e.g. Zod form-level issues under '').
  for (const [name, msg] of Object.entries(resolverErrors)) {
    if (msg == null || own(newErrors, name) || UNSAFE_FIELD_NAMES.has(name)) {
      continue;
    }
    newErrors[name] = errorEntry(name, '', msg);
  }
  dispatch({
    type: 'replaceErrors',
    values: newValues,
    errors: newErrors,
    numberOfRequiredFields
  });
  return resolverErrors;
}

function resetForm(
  ref: HTMLFormElement,
  elements: HTMLFormControlsCollection,
  dispatch: Dispatch<Action>,
  numberOfRequiredFields: number
): void {
  // Wait until the submit event is over: React (onSubmit, form actions) and
  // the browser (a native post) read the form's data after rapid-form's
  // listener, and with a real click even a resolved promise runs before them.
  setTimeout(() => {
    HTMLFormElement.prototype.reset.call(ref);
    const resetValues: State['values'] = {};
    for (const element of Array.from(elements)) {
      const name = element.getAttribute('name');
      if (name == null || own(resetValues, name)) continue;
      // A list-valued field resets to an empty list, not an empty string, so the
      // type of values[name] stays stable across a reset.
      const empty = Array.isArray(fieldValue(element as HTMLInputElement))
        ? []
        : '';
      resetValues[name] = { value: empty, name };
    }
    dispatch({
      type: 'reset',
      values: resetValues,
      errors: {},
      numberOfRequiredFields
    });
  });
}

// Forms being re-submitted by rapid-form after their schema passed.
const passedSchema = new WeakSet<HTMLFormElement>();

export function validation({ ref, dispatch, config }: ValidationProps): void {
  const elements = controls(ref);
  const eventType = config?.eventType ?? 'input';
  const trackUnvalidatedFields = config?.trackUnvalidatedFields ?? false;
  // Listeners are attached once and read this at event time, so a config
  // built from props or state (a validation, a translated message, a
  // resolver) is always the current one.
  setConfig(ref, config);

  // Counts distinct names, not elements: a radio group marks `required` on
  // every member but is one field. Unnamed elements are skipped — they are
  // never tracked or validated, so counting them yields a denominator no
  // consumer can satisfy.
  const requiredNames = (): Set<string | null> =>
    new Set(
      Array.from(elements)
        .filter((e) => e.hasAttribute('required'))
        .map((e) => e.getAttribute('name'))
        .filter(Boolean)
    );
  const countRequired = (): number => requiredNames().size;

  // Drop fields that were registered but are no longer in the DOM.
  const pruneRemoved = (): void => {
    const present = new Set(
      Array.from(elements, (el) => el.getAttribute('name')).filter(Boolean)
    );
    for (const name of getRegisteredNames(ref)) {
      if (present.has(name)) continue;
      dispatch({
        type: 'removeField',
        name,
        numberOfRequiredFields: countRequired()
      });
      getRegisteredNames(ref).delete(name);
    }
  };
  // Runs on every re-render (React calls the ref callback each render), so it
  // reliably catches fields removed by React state changes.
  pruneRemoved();

  const firstAttach = !hasEventListener(ref, 'submit');
  if (firstAttach) {
    addTrackedEventListener(ref, 'submit', (e) => {
      const { resolver, resetOnSubmit = true } = getConfig(ref);
      const numberOfRequiredFields = countRequired();
      const submitter = (e as SubmitEvent).submitter;
      if (resolver && passedSchema.has(ref)) {
        // Our own re-submit: React (onSubmit, form actions) and the browser
        // take it from here. A form with no action of its own still does not
        // reload the page.
        if (
          !ref.hasAttribute('action') &&
          !submitter?.hasAttribute('formaction')
        ) {
          e.preventDefault();
        }
        if (resetOnSubmit) {
          resetForm(ref, elements, dispatch, numberOfRequiredFields);
        }
      } else if (resolver) {
        // Hold the submit, hidden from onSubmit and form actions, until the
        // schema answers; submit again only if it passes.
        e.preventDefault();
        e.stopPropagation();
        void dispatchResolverResults(
          ref,
          resolver,
          dispatch,
          numberOfRequiredFields
        )
          .then((errors) => {
            if (!errors) return;
            if (Object.values(errors).some((v) => v != null)) {
              // As the browser does for its own constraints: take the user to
              // the first field to fix, in the form's order.
              fieldsToCheck(ref)
                .find((el) => own(errors, el.name) != null)
                ?.focus();
              return;
            }
            // After the event: a sync schema answers while the first submit
            // is still being dispatched, and the browser ignores a
            // requestSubmit() from inside it.
            setTimeout(() => {
              passedSchema.add(ref);
              try {
                const button = submitter as HTMLButtonElement | null;
                if (button?.form === ref) ref.requestSubmit(button);
                else ref.requestSubmit();
              } finally {
                passedSchema.delete(ref);
              }
            });
          })
          .catch(console.error);
      } else {
        // The browser blocks a submit only for its own constraints: check our
        // rules (validations, password length…) on every tracked field too.
        const [invalid] = fieldsToCheck(ref).filter((el) => !validateField(el));
        if (invalid) {
          e.preventDefault();
          e.stopPropagation();
          invalid.focus();
        } else if (resetOnSubmit) {
          resetForm(ref, elements, dispatch, numberOfRequiredFields);
        }
      }
    });
  }

  const onFieldEvent = (e: Event): void => {
    const { resolver } = getConfig(ref);
    if (resolver) {
      // Resolver mode: run the full resolver over every field.
      void dispatchResolverResults(
        ref,
        resolver,
        dispatch,
        countRequired()
      ).catch(console.error);
      return;
    }
    validateField(e.target as HTMLInputElement);
  };

  // Validates one field and puts the result in state; per-field mode only.
  const validateField = (target: HTMLInputElement): boolean => {
    const name = target.name;
    const rule = own(getConfig(ref).validations, name);
    const val = fieldValue(target);
    const isValid = fieldIsValid(target, ref);
    dispatch({
      // The reducer merges an error like a value: errors[name] says which.
      type: 'setValue',
      values: { [name]: { name, value: val } },
      errors: {
        [name]: errorEntry(
          name,
          val,
          isValid
            ? undefined
            : (rule?.message ?? 'Invalid format or required field')
        )
      },
      numberOfRequiredFields: countRequired()
    });
    return isValid;
  };

  // Field event listeners. Idempotent (guarded by hasEventListener), so it can
  // run both on every validation() call and from the MutationObserver when
  // fields mount after the initial render. Returns how many fields got wired.
  // Resolver mode wires every named field; per-field mode wires required and
  // custom-validated fields, plus every named field with trackUnvalidatedFields.
  const attachFieldListeners = (): number => {
    let wired = 0;
    const required = requiredNames();
    for (const element of Array.from(elements)) {
      const name = element.getAttribute('name');
      if (!name) continue;
      const rule = own(config?.validations, name);
      const wanted =
        config?.resolver != null ||
        trackUnvalidatedFields ||
        element.hasAttribute('required') ||
        // Any element of a required group changes the group's value.
        (isGrouped(element as HTMLInputElement) && required.has(name)) ||
        rule != null;
      if (!wanted) continue;
      const elementEventType = rule?.eventType ?? eventType;
      if (hasEventListener(element, elementEventType)) continue;
      registerFieldName(ref, name);
      wired++;
      addTrackedEventListener(element, elementEventType, onFieldEvent);
    }
    return wired;
  };
  attachFieldListeners();

  // One more render when isValid would read differently: on the first attach
  // (the form is in place now), and when a new config changes the answer
  // isValid gave while rendering with the previous one.
  const shown = shownValid.get(ref);
  if (firstAttach || (shown != null && shown !== isFormValid(ref, {}))) {
    dispatch({
      type: 'setValue',
      values: {},
      errors: {},
      numberOfRequiredFields: countRequired()
    });
  }

  // MutationObserver — safety net for DOM changes that happen without the form
  // component re-rendering: fields removed outside React (vanilla JS DOM
  // manipulation) AND fields mounted by descendant-only renders (e.g. a child
  // component that returns null until an async fetch settles). React-driven
  // changes that re-render the form are already handled synchronously above,
  // since React re-invokes the ref callback on each render.
  // Disconnect any previous observer before creating a new one so observers
  // don't accumulate across re-renders.
  disconnectObserver(ref);
  const observer = new MutationObserver(() => {
    // Wire any fields that mounted since the last validation() run.
    const wired = attachFieldListeners();
    pruneRemoved();
    if (wired > 0) {
      // Fields appeared without a form re-render: sync numberOfRequiredFields
      // so consumers relying on it see the late-mounted fields.
      dispatch({
        type: 'setValue',
        values: {},
        errors: {},
        numberOfRequiredFields: countRequired()
      });
    }
  });
  observer.observe(ref, { childList: true, subtree: true });
  setObserver(ref, observer);
}
