import { useEffect, useState, type ReactNode } from 'react';

/**
 * Renders its children only in the browser, after the first render. The build
 * pre-renders some pages with React, and the browser then takes over that HTML
 * (hydration); anything that only makes sense in a browser (toasts, pop-ups,
 * code that reads localStorage on first render) goes in here so the server
 * HTML and the browser's first render stay identical.
 */
const ClientOnly = ({ children }: { children: ReactNode }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <>{children}</> : null;
};

export default ClientOnly;
