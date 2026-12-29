import type { ReactNode } from 'react';
import { useHref, useLocation } from 'react-router-dom';

/**
 * A link to a part of the same page. A bare href="#table" does not work here: the site serves the app with
 * <base href="/shoe-finder/">, so the browser would leave the page for the start page. The address is therefore
 * written out in full, and it also works before any JavaScript has loaded.
 */
const JumpLink = ({ to, className, children }: { to: string; className?: string; children: ReactNode }) => {
  const { search } = useLocation();
  return <a href={useHref({ search, hash: `#${to}` })} className={className}>{children}</a>;
};

export default JumpLink;