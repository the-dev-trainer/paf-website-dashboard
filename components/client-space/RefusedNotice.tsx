import { use } from "react";

/** Small notice for `?refus=1`, set when a signed-in account has no access to the area. */
export function RefusedNoticeInner({
  searchParams,
  message,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  message: string;
}) {
  const params = use(searchParams);
  if (!params.refus) return null;
  return <p className="mb-6 rounded-lg bg-in-warn-soft px-3 py-2.5 text-[0.8rem] leading-snug text-in-warn">{message}</p>;
}
