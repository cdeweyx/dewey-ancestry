// Only fixed messages reach the page. Native parse errors can include file contents.
export class InputError extends Error {}
export function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new InputError(reason)
}
