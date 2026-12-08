import type { PhotoFailures } from "@/client/photoJobs";
import { words } from "@/copy/words";
import { Notice } from "@/ui";

// A photo that fails is never dropped silently: each reason gets its line.
export function PhotoFailureNotices({ failures }: { failures: PhotoFailures }) {
  const copy = words.photos;
  return (
    <>
      {failures.tooLarge > 0 && <Notice tone="caution">{copy.tooLarge(failures.tooLarge)}</Notice>}
      {failures.unreadable > 0 && <Notice tone="caution">{copy.unreadable(failures.unreadable)}</Notice>}
      {failures.tooMany > 0 && <Notice tone="caution">{copy.tooMany(failures.tooMany)}</Notice>}
      {failures.notSent > 0 && <Notice tone="caution">{copy.notSent(failures.notSent)}</Notice>}
    </>
  );
}
