import { useEffect, useState } from 'react';

/**
 * Whether a scroll area hides rows (its list longer than its room): the grab bar under it shows only then, or once it
 * has moved (I-052). Give the returned ref to the `FadingScrollArea`'s `viewportRef`.
 */
export function useHidesRows(): [(el: HTMLDivElement | null) => void, boolean] {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [hides, setHides] = useState(false);
  useEffect(() => {
    if (!el) return;
    const measure = () => {
      setHides(el.scrollHeight - el.clientHeight > 1);
    };
    measure();
    // The list grows or its room shrinks: measured again
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      observer.disconnect();
    };
  }, [el]);
  return [setEl, hides];
}
