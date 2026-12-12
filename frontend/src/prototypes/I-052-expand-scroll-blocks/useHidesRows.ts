import { useEffect, useState } from 'react';

/**
 * Whether a scroll area hides rows below or above (its list longer than its room): the expander shows only then. Give
 * the returned ref to the `FadingScrollArea`'s `viewportRef`.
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
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => {
      observer.disconnect();
    };
  }, [el]);
  return [setEl, hides];
}
