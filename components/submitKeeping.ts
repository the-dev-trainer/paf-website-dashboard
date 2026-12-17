import { startTransition } from "react";

/**
 * `onSubmit` for a form with a server action. React empties a form once its
 * action has run, errors included: sending the data this way keeps what was typed.
 */
export const submitKeeping = (action: (fd: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  startTransition(() => action(fd));
};
