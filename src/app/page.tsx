import Link from "next/link";

const features = [
  {
    number: "01",
    title: "Build focused question banks",
    description:
      "Bring your MCQs in from Excel, review every row, and organize questions into reusable banks.",
  },
  {
    number: "02",
    title: "Practice on a clear schedule",
    description:
      "Find assessments by department, academic year, and semester, then take them in a timed exam room.",
  },
  {
    number: "03",
    title: "Learn from every result",
    description:
      "Follow scores and progress over time, with answer explanations available after evaluation.",
  },
];

export default function Home() {
  return (
    <main className="portal-shell">
      <header className="topbar">
        <Link aria-label="CampusPrep home" className="brand" href="/">
          <span className="brand-mark">C</span>
          <span>CampusPrep</span>
        </Link>
        <nav aria-label="Main navigation" className="topbar-actions">
          <Link className="text-link" href="/login">
            Sign in
          </Link>
          <Link className="button button-dark button-small" href="/signup">
            Create student account
          </Link>
        </nav>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            A better way to prepare for placements
          </p>
          <h1>
            Practice with purpose.
            <br />
            <span>Get placement-ready.</span>
          </h1>
          <p className="hero-description">
            One trusted space for faculty to create focused MCQ assessments and
            for students to build confidence, one attempt at a time.
          </p>
          <div className="hero-actions">
            <Link className="button button-dark" href="/signup">
              Get started <span aria-hidden="true">→</span>
            </Link>
            <Link className="button button-light" href="/login">
              Sign in to your account
            </Link>
          </div>
          <p className="hero-note">
            For students and faculty · Secure college access
          </p>
        </div>

        <div aria-label="Assessment overview preview" className="preview-card">
          <div className="preview-top">
            <div>
              <p className="preview-label">YOUR PREPARATION</p>
              <h2>Small steps add up.</h2>
            </div>
            <div aria-hidden="true" className="preview-icon">
              ↗
            </div>
          </div>
          <div className="progress-row">
            <div className="progress-ring">
              <span>72%</span>
            </div>
            <div>
              <p className="progress-title">Weekly progress</p>
              <p className="progress-subtitle">You’re building a strong habit</p>
            </div>
          </div>
          <div className="preview-divider" />
          <div className="preview-list">
            <div className="preview-item">
              <span className="subject-icon subject-violet">Q</span>
              <span className="subject-name">Quantitative aptitude</span>
              <span className="subject-count">12 sets</span>
            </div>
            <div className="preview-item">
              <span className="subject-icon subject-mint">L</span>
              <span className="subject-name">Logical reasoning</span>
              <span className="subject-count">8 sets</span>
            </div>
            <div className="preview-item">
              <span className="subject-icon subject-amber">T</span>
              <span className="subject-name">Technical practice</span>
              <span className="subject-count">6 sets</span>
            </div>
          </div>
          <p className="preview-footnote">
            Your dashboard updates as you complete real assessments.
          </p>
        </div>
        <div aria-hidden="true" className="hero-orb hero-orb-one" />
        <div aria-hidden="true" className="hero-orb hero-orb-two" />
      </section>

      <section aria-labelledby="features-title" className="feature-section">
        <div className="section-heading">
          <p className="eyebrow">Everything in one place</p>
          <h2 id="features-title">Preparation that works for everyone.</h2>
        </div>
        <div className="feature-grid">
          {features.map((feature) => (
            <article className="feature-card" key={feature.number}>
              <span className="feature-number">{feature.number}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <Link aria-label="CampusPrep home" className="brand footer-brand" href="/">
          <span className="brand-mark">C</span>
          <span>CampusPrep</span>
        </Link>
        <p>Made for better preparation, together.</p>
      </footer>
    </main>
  );
}
