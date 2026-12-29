import { Link } from 'react-router-dom';
import AffiliateDisclosure from '@/components/results/AffiliateDisclosure';
import MedicalDisclaimer from '@/components/results/MedicalDisclaimer';
import { EDITORIAL } from '@/lib/editorial';

const link = 'inline-flex min-h-11 items-center underline underline-offset-4 hover:text-primary';

/** Small print at the end of the shoe, comparison, brand and category pages, as on the result page. */
const PageFooter = () => (
  <footer className="container mx-auto max-w-2xl space-y-3 px-4 pb-16 text-center">
    <AffiliateDisclosure variant="footer" />
    <MedicalDisclaimer variant="compact" />
    <p className="flex flex-wrap justify-center gap-x-5 text-xs text-muted-foreground">
      <a href={EDITORIAL.links.affiliateDisclosure} className={link}>Affiliate disclosure</a>
      <Link to="/methodology/" className={link}>How we score shoes</Link>
    </p>
  </footer>
);

export default PageFooter;