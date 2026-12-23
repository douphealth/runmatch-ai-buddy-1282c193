/**
 * Exit-intent email capture for the landing page. Its own chunk (React.lazy in
 * QuizHero): it renders nothing until it opens, so the modal and the email
 * code do not have to load before the hero can be used.
 */
import ExitIntent from '@/components/conversion/ExitIntent';
import EmailGate from '@/components/EmailGate';

const LandingExitIntent = () => (
  <ExitIntent>
    {({ open, close }) => (
      <EmailGate
        open={open}
        onClose={close}
        onUnlock={close}
        source="exit_popup"
        title="Before you go: the free running-shoe guide"
        subtitle="A short guide by email on choosing, fitting and rotating running shoes. Take the quiz (10 questions · about a minute) any time for a personalised report. No spam, unsubscribe in 1 click."
        ctaLabel="Send Me The Free Guide"
        benefits={[
          'Emails on shoe choice, fit and rotation',
          'How to tell when a pair is worn out',
          'A reminder to take the quiz for your personalised PDF report',
        ]}
      />
    )}
  </ExitIntent>
);

export default LandingExitIntent;
