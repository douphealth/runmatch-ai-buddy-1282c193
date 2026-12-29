import { useEffect } from 'react';
import { useNavigationType } from 'react-router-dom';

/**
 * Starts a page at the top after a tap on a link inside the app. A page that was opened directly is already on screen
 * before React attaches to it, so someone may be reading further down: leave their place alone. The same goes for a
 * reload, a link to a part of the page (#table) and the Back button.
 */
export function useTopOnArrival(page: unknown): void {
  const type = useNavigationType();
  useEffect(() => {
    if (type === 'PUSH') window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
}