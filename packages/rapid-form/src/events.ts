import type { ValidationProps } from './validation.js';

// Which events rapid-form already listens to, per element.
const eventListeners = new WeakMap<Element, Set<string>>();
const observers = new WeakMap<Element, MutationObserver>();
const registeredNames = new WeakMap<Element, Set<string>>();
const configs = new WeakMap<Element, NonNullable<ValidationProps['config']>>();
const resolverRuns = new WeakMap<Element, number>();

export function addTrackedEventListener(
  element: Element,
  event: string,
  handler: (event: Event) => void
): void {
  setOf(eventListeners, element).add(event);
  element.addEventListener(event, handler);
}

export function hasEventListener(element: Element, event: string): boolean {
  return !!eventListeners.get(element)?.has(event);
}

export function registerFieldName(form: Element, name: string): void {
  setOf(registeredNames, form).add(name);
}

export function getRegisteredNames(form: Element): Set<string> {
  return setOf(registeredNames, form);
}

function setOf(map: WeakMap<Element, Set<string>>, key: Element): Set<string> {
  let set = map.get(key);
  if (!set) {
    set = new Set();
    map.set(key, set);
  }
  return set;
}

export function setObserver(
  element: Element,
  observer: MutationObserver
): void {
  observers.set(element, observer);
}

export function disconnectObserver(element: Element | null): void {
  if (!element) return;
  observers.get(element)?.disconnect();
  observers.delete(element);
}

/**
 * The config from the latest validation() call. Listeners are attached once,
 * so they read it at event time instead of keeping the first render's config.
 */
export function setConfig(
  form: Element,
  config: ValidationProps['config']
): void {
  configs.set(form, config ?? {});
}

export function getConfig(
  form: Element
): NonNullable<ValidationProps['config']> {
  return configs.get(form) ?? {};
}

/** Start a resolver run for `form` and return its number. */
export function startResolverRun(form: Element): number {
  const run = (resolverRuns.get(form) ?? 0) + 1;
  resolverRuns.set(form, run);
  return run;
}

/** Whether `run` is still the latest resolver run for `form`. */
export function isLatestResolverRun(form: Element, run: number): boolean {
  return resolverRuns.get(form) === run;
}
