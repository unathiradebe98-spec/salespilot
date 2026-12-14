import Link from "next/link";
import { BrandMark } from "@/src/features/salespilot-2/components/BrandMark";
import "./landing-page.css";

export const metadata = {
  title: "Narwhal | A simpler way to manage sales",
  description:
    "Keep customer enquiries, quotes, follow-ups and sales organised in one clear business workspace.",
};

const features = [
  {
    number: "01",
    title: "Keep every enquiry in one place",
    description:
      "Save customer details, what they need, quantities and important dates. No more searching through scattered notes.",
  },
  {
    number: "02",
    title: "Know who to contact next",
    description:
      "See which customers need attention and when to follow up, so good opportunities do not get forgotten.",
  },
  {
    number: "03",
    title: "Prepare and track quotes",
    description:
      "Keep products, quotations and customer conversations connected from the first enquiry to the sale.",
  },
  {
    number: "04",
    title: "See how your sales are going",
    description:
      "Use a clear dashboard to understand new enquiries, follow-ups, quotes and sales activity.",
  },
];

const steps = [
  {
    number: "1",
    title: "Add a customer",
    description: "Enter a customer's details and what they are looking for.",
  },
  {
    number: "2",
    title: "Plan the next step",
    description: "See what needs a quote, a call or a follow-up.",
  },
  {
    number: "3",
    title: "Move the sale forward",
    description: "Keep track of the conversation and see your progress.",
  },
];

export default function HomePage() {
  return (
    <main className="narwhal-home">
      <header className="nh-nav">
        <div className="nh-nav-inner">
          <Link href="/" className="nh-logo" aria-label="Narwhal home">
            <BrandMark variant="full" width={176} className="nh-logo-image" />
          </Link>
          <nav className="nh-nav-links" aria-label="Main navigation">
            <a href="#features">What you get</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          <div className="nh-nav-actions">
            <Link href="/login" className="nh-signin">Sign in</Link>
            <Link href="/login?mode=signup" className="nh-nav-cta">Get started</Link>
          </div>
        </div>
      </header>

      <section className="nh-hero">
        <div className="nh-hero-glow nh-glow-one" />
        <div className="nh-hero-glow nh-glow-two" />
        <div className="nh-hero-inner">
          <div className="nh-hero-copy">
            <div className="nh-eyebrow"><span /> A clearer way to run your sales</div>
            <h1>Keep every customer and every sale <em>moving.</em></h1>
            <p className="nh-hero-description">
              Narwhal brings your customer enquiries, quotes and follow-ups together
              in one simple workspace. Know what is happening and what to do next.
            </p>
            <div className="nh-hero-actions">
              <Link href="/login?mode=signup" className="nh-button nh-button-primary">
                Get started <span aria-hidden="true">→</span>
              </Link>
              <a href="#how-it-works" className="nh-button nh-button-quiet">
                See how it works
              </a>
            </div>
            <div className="nh-hero-note">
              <span className="nh-check">✓</span>
              Simple to use. Built for the work you do every day.
            </div>
          </div>

          <div className="nh-preview-wrap" aria-label="Example of the Narwhal workspace">
            <div className="nh-preview-orbit" />
            <div className="nh-preview-card">
              <div className="nh-preview-top">
                <div className="nh-preview-brand">
                  <BrandMark size={27} />
                  <strong>Narwhal</strong>
                </div>
                <span className="nh-preview-tag">EXAMPLE WORKSPACE</span>
              </div>
              <div className="nh-preview-heading">
                <div>
                  <span className="nh-preview-overline">YOUR BUSINESS AT A GLANCE</span>
                  <h2>Your sales workspace</h2>
                  <p>Everything important, together.</p>
                </div>
                <span className="nh-preview-avatar">You</span>
              </div>
              <div className="nh-preview-metrics">
                <div className="nh-metric">
                  <span>Customer enquiries</span>
                  <strong>Leads</strong>
                  <small>Keep track of opportunities</small>
                </div>
                <div className="nh-metric">
                  <span>Next actions</span>
                  <strong>Follow-ups</strong>
                  <small>Know who to contact</small>
                </div>
                <div className="nh-metric">
                  <span>Sales paperwork</span>
                  <strong>Quotes</strong>
                  <small>Keep every quote organised</small>
                </div>
              </div>
              <div className="nh-preview-list">
                <div className="nh-preview-list-head">
                  <strong>What needs attention</strong>
                  <span>Example</span>
                </div>
                <div className="nh-preview-row">
                  <span className="nh-row-icon nh-icon-blue">↗</span>
                  <span className="nh-row-copy"><strong>New customer enquiry</strong><small>Add details and products needed</small></span>
                  <span className="nh-row-status">NEW</span>
                </div>
                <div className="nh-preview-row">
                  <span className="nh-row-icon nh-icon-purple">▤</span>
                  <span className="nh-row-copy"><strong>Quote to prepare</strong><small>Put together the customer's quote</small></span>
                  <span className="nh-row-status nh-status-purple">QUOTE</span>
                </div>
                <div className="nh-preview-row">
                  <span className="nh-row-icon nh-icon-green">✓</span>
                  <span className="nh-row-copy"><strong>Customer follow-up</strong><small>Continue the conversation</small></span>
                  <span className="nh-row-status nh-status-green">NEXT</span>
                </div>
              </div>
            </div>
            <div className="nh-float-note"><span>✓</span> Your next step, made clear</div>
          </div>
        </div>
        <div className="nh-hero-bottom"><span>ONE PLACE</span><i /> CUSTOMERS <i /> FOLLOW-UPS <i /> QUOTES <i /> SALES
        </div>
      </section>

      <section className="nh-section nh-features" id="features">
        <div className="nh-section-inner">
          <div className="nh-section-heading">
            <span className="nh-section-kicker">LESS ADMIN. MORE CLARITY.</span>
            <h2>Everything you need to stay on top of a sale.</h2>
            <p>Spend less time trying to remember what happened. Keep the important details where you can find them.</p>
          </div>
          <div className="nh-feature-grid">
            {features.map((feature) => (
              <article className="nh-feature-card" key={feature.number}>
                <span className="nh-feature-number">{feature.number}</span>
                <h3>{feature.title}</h3>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="nh-how" id="how-it-works">
        <div className="nh-section-inner nh-how-inner">
          <div className="nh-how-intro">
            <span className="nh-section-kicker">GET GOING IN THREE STEPS</span>
            <h2>Simple from the very first day.</h2>
            <p>You do not need to be technical. Add your customers and let Narwhal help you keep the work organised.</p>
            <Link href="/login?mode=signup" className="nh-text-link">Start your workspace <span aria-hidden="true">→</span></Link>
          </div>
          <div className="nh-steps">
            {steps.map((step) => (
              <article className="nh-step" key={step.number}>
                <span className="nh-step-number">{step.number}</span>
                <div><h3>{step.title}</h3><p>{step.description}</p></div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="nh-bottom-cta">
        <div className="nh-bottom-cta-inner">
          <div>
            <span className="nh-section-kicker">READY WHEN YOU ARE</span>
            <h2>Bring your sales work into one place.</h2>
            <p>Create your account and set up your business workspace.</p>
          </div>
          <Link href="/login?mode=signup" className="nh-button nh-button-primary">
            Get started <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>

      <footer className="nh-footer">
        <Link href="/" aria-label="Narwhal home"><BrandMark variant="full" width={140} className="nh-logo-image" /></Link>
        <span>Automate. Organise. Grow.</span>
        <span>© {new Date().getFullYear()} Narwhal</span>
      </footer>
    </main>
  );
}
