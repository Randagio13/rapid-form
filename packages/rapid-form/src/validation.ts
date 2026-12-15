import type { Dispatch } from 'react';
import {
  addTrackedEventListener,
  disconnectObserver,
  getRegisteredNames,
  hasEventListener,
  registerFieldName,
  setObserver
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
    validation: ValidationFunction;
    eventType?: EventType;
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
  dispatch?: Dispatch<Action>;
  /**
   * Configure event type for validation (change, blur, input)
   * @default { eventType: 'input', resetOnSubmit: true }
   */
  config?:
    | {
        eventType?: EventType;
        validations?: ValidationConfig;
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

interface InputValidationProps {
  type: HTMLInputElement['type'];
  value: string | string[];
  element: HTMLInputElement;
}

function inputValidation({
  type,
  value,
  element
}: InputValidationProps): boolean {
  switch (type) {
    case 'email':
      // Use native browser validation — no custom regex, no ReDoS risk.
      return element.validity.valid;
    case 'password':
      return typeof value === 'string' && value.length > 6;
    case 'checkbox':
      return element.checked;
    default:
      // Correct for both forms: a non-empty string, or a non-empty list.
      return value.length > 0;
  }
}

/**
 * The state value for a field. Checkboxes report their checked state rather
 * than their `value` attribute, which is `'on'` whether checked or not.
 */
function fieldValue(element: HTMLInputElement): string | string[] {
  if (element.type === 'checkbox') return String(element.checked);
  if (element.type === 'radio') return radioGroupValue(element);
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
 * Whether a field holds a list rather than a single value. Used to pick the
 * right empty value when resetting.
 */
function isMultiValueField(element: HTMLInputElement): boolean {
  if (element instanceof HTMLSelectElement) return element.multiple;
  return element.type === 'file' && element.multiple;
}

/**
 * The selected value of the radio group `element` belongs to, or `''` when
 * nothing is selected.
 *
 * A radio group is one logical field spread across several elements, so the
 * value can't be read off the visited element — every member shares the same
 * `name` but only the checked one is meaningful. The group is walked via
 * `element.form` rather than a `name`-derived selector, since names come from
 * user markup.
 */
function radioGroupValue(element: HTMLInputElement): string {
  const group = element.form?.elements;
  if (group == null) return element.checked ? element.value.trim() : '';
  for (const el of Array.from(group)) {
    const radio = el as HTMLInputElement;
    if (
      radio.type === 'radio' &&
      radio.name === element.name &&
      radio.checked
    ) {
      return radio.value.trim();
    }
  }
  return '';
}

/**
 * Decide whether a field's current value is valid.
 *
 * `isValidated` is false for fields tracked only via
 * `config.trackUnvalidatedFields` — they exist in state so consumers can read
 * `values[name]`, but carry no constraint of their own.
 */
function resolveValidity({
  target,
  elements,
  isValidated,
  customValidation
}: {
  target: HTMLInputElement;
  elements: HTMLFormControlsCollection;
  isValidated: boolean;
  customValidation: ValidationFunction | undefined;
}): boolean {
  if (!isValidated) return true;
  if (customValidation != null) {
    return customValidation({
      value: fieldValue(target),
      formElements: elements
    });
  }
  return inputValidation({
    type: target.type,
    value: fieldValue(target),
    element: target
  });
}

const UNSAFE_FIELD_NAMES = new Set(['__proto__', 'constructor', 'prototype']);

/** Collect all named field values from a form's element collection. */
function collectFormValues(
  elements: HTMLFormControlsCollection
): Record<string, string | string[]> {
  const values: Record<string, string | string[]> = {};
  for (const el of Array.from(elements)) {
    const name = el.getAttribute('name');
    if (!name || UNSAFE_FIELD_NAMES.has(name)) continue;
    values[name] = fieldValue(el as HTMLInputElement);
  }
  return values;
}

/**
 * Run the resolver, dispatch errors for every field, and return whether all
 * fields passed validation.
 */
async function dispatchResolverResults(
  resolver: SchemaResolver,
  elements: HTMLFormControlsCollection,
  dispatch: Dispatch<Action> | undefined,
  numberOfRequiredFields: number
): Promise<boolean> {
  const formValues = collectFormValues(elements);
  const resolverErrors = await Promise.resolve(resolver(formValues));
  const newErrors: State['errors'] = {};
  const newValues: State['values'] = {};
  for (const [name, value] of Object.entries(formValues)) {
    newValues[name] = { name, value };
    const msg = resolverErrors[name];
    newErrors[name] = {
      name,
      value,
      isInvalid: msg != null,
      ...(msg != null
        ? { errorType: 'invalidFormat' as const, message: msg }
        : { message: '' })
    };
  }
  // Errors not tied to a named field (e.g. Zod form-level issues under '').
  for (const [name, msg] of Object.entries(resolverErrors)) {
    if (msg == null || name in newErrors || UNSAFE_FIELD_NAMES.has(name)) {
      continue;
    }
    newErrors[name] = {
      name,
      value: '',
      isInvalid: true,
      errorType: 'invalidFormat',
      message: msg
    };
  }
  dispatch?.({
    type: 'replaceErrors',
    values: newValues,
    errors: newErrors,
    numberOfRequiredFields
  });
  return Object.values(resolverErrors).every((v) => v == null);
}

function resetForm(
  ref: HTMLFormElement,
  elements: HTMLFormControlsCollection,
  dispatch: Dispatch<Action> | undefined,
  numberOfRequiredFields: number
): void {
  ref.reset();
  const resetValues: State['values'] = {};
  for (const element of Array.from(elements)) {
    const name = element.getAttribute('name');
    if (name == null) continue;
    // A list-valued field resets to an empty list, not an empty string, so the
    // type of values[name] stays stable across a reset.
    const empty = isMultiValueField(element as HTMLInputElement) ? [] : '';
    resetValues[name] = { value: empty, name };
  }
  dispatch?.({
    type: 'reset',
    values: resetValues,
    errors: {},
    numberOfRequiredFields
  });
}

export function validation({ ref, dispatch, config }: ValidationProps): void {
  const elements = ref.elements;
  const eventType = config?.eventType ?? 'input';
  const resetOnSubmit = config?.resetOnSubmit ?? true;
  const resolver = config?.resolver;
  const trackUnvalidatedFields = config?.trackUnvalidatedFields ?? false;

  // Counts distinct names, not elements: a radio group marks `required` on
  // every member but is one field. Unnamed elements are skipped — they are
  // never tracked or validated, so counting them yields a denominator no
  // consumer can satisfy.
  const countRequired = (): number =>
    new Set(
      Array.from(elements)
        .filter((e) => e?.hasAttribute('required'))
        .map((e) => e.getAttribute('name'))
        .filter((name) => name != null && name !== '')
    ).size;

  // Sync cleanup: dispatch removeField for names that were registered but are no longer in the DOM.
  // This runs on every re-render (React calls the ref callback each render), so it reliably
  // catches fields removed by React state changes.
  const currentNames = new Set<string>();
  for (const el of Array.from(elements)) {
    const n = el.getAttribute('name');
    if (n) currentNames.add(n);
  }
  for (const name of getRegisteredNames(ref)) {
    if (!currentNames.has(name)) {
      dispatch?.({
        type: 'removeField',
        name,
        numberOfRequiredFields: countRequired()
      });
      getRegisteredNames(ref).delete(name);
    }
  }

  // Submit listener
  const needsSubmitListener = resolver != null || resetOnSubmit;
  if (needsSubmitListener && !hasEventListener(ref, 'submit')) {
    addTrackedEventListener(ref, 'submit', (e) => {
      const numberOfRequiredFields = countRequired();
      if (resolver) {
        e.preventDefault();
        void dispatchResolverResults(
          resolver,
          elements,
          dispatch,
          numberOfRequiredFields
        )
          .then((isValid) => {
            if (isValid && resetOnSubmit) {
              resetForm(ref, elements, dispatch, numberOfRequiredFields);
            }
          })
          .catch(console.error);
      } else {
        resetForm(ref, elements, dispatch, numberOfRequiredFields);
      }
    });
  }

  // Field event listeners. Idempotent (guarded by hasEventListener), so it can
  // run both on every validation() call and from the MutationObserver when
  // fields mount after the initial render. Returns how many fields got wired.
  const attachFieldListeners = (): number => {
    let wired = 0;
    for (const element of Array.from(elements)) {
      const name = element.getAttribute('name');
      if (!name) continue;

      if (resolver) {
        // Resolver mode: attach to every named field; run the full resolver.
        const elementEventType =
          config?.validations?.[name]?.eventType ?? eventType;
        if (hasEventListener(element, elementEventType)) continue;
        registerFieldName(ref, name);
        wired++;
        addTrackedEventListener(element, elementEventType, () => {
          void dispatchResolverResults(
            resolver,
            elements,
            dispatch,
            countRequired()
          ).catch(console.error);
        });
      } else {
        // Per-field mode: attach to required / custom-validated fields, plus
        // every named field when trackUnvalidatedFields is on.
        const isRequired = element.hasAttribute('required');
        const hasCustomValidation = config?.validations?.[name] != null;
        const isValidated = isRequired || hasCustomValidation;
        if (!isValidated && !trackUnvalidatedFields) continue;
        const elementEventType =
          config?.validations?.[name]?.eventType ?? eventType;
        if (hasEventListener(element, elementEventType)) continue;
        registerFieldName(ref, name);
        wired++;
        addTrackedEventListener(element, elementEventType, (e) => {
          const target = e.target as HTMLInputElement;
          const val = fieldValue(target);
          const numberOfRequiredFields = countRequired();
          const isValid = resolveValidity({
            target,
            elements,
            isValidated,
            customValidation: config?.validations?.[target.name]?.validation
          });
          if (isValid === false) {
            dispatch?.({
              type: 'setError',
              values: { [target.name]: { name: target.name, value: val } },
              errors: {
                [target.name]: {
                  name: target.name,
                  value: val,
                  isInvalid: true,
                  errorType: 'invalidFormat',
                  message:
                    config?.validations?.[target.name]?.message ??
                    'Invalid format or required field'
                }
              },
              numberOfRequiredFields
            });
          } else {
            dispatch?.({
              type: 'setValue',
              values: { [target.name]: { name: target.name, value: val } },
              errors: {
                [target.name]: {
                  name: target.name,
                  value: val,
                  isInvalid: false,
                  message: ''
                }
              },
              numberOfRequiredFields
            });
          }
        });
      }
    }
    return wired;
  };
  attachFieldListeners();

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
    const names = new Set<string>();
    for (const el of Array.from(elements)) {
      const n = el.getAttribute('name');
      if (n) names.add(n);
    }
    for (const name of getRegisteredNames(ref)) {
      if (!names.has(name)) {
        dispatch?.({
          type: 'removeField',
          name,
          numberOfRequiredFields: countRequired()
        });
        getRegisteredNames(ref).delete(name);
      }
    }
    if (wired > 0) {
      // Fields appeared without a form re-render: sync numberOfRequiredFields
      // so consumers relying on it see the late-mounted fields.
      dispatch?.({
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
