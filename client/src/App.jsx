import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Check,
  Globe2,
  Landmark,
  Leaf,
  Menu,
  Sprout,
  X,
} from 'lucide-react'
import api from './services/api'
import AccountDialog from './components/AccountDialog'
import AdminDialog from './components/AdminDialog'
import AuthDialog from './components/AuthDialog'
import InvestmentDialog from './components/InvestmentDialog'
import LegalDialog from './components/LegalDialog'
import SupportChat from './components/SupportChat'

const sectors = [
  {
    name: 'Livestock Farming',
    description: 'Modern cattle operations built around animal welfare and sustainable output.',
    image: 'https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Poultry Farming',
    description: 'Efficient, traceable poultry projects for reliable food production.',
    image: 'https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Crop Farming',
    description: 'Data-led crop production across high-potential agricultural regions.',
    image: 'https://images.unsplash.com/photo-1500651230702-0e2d8a49d4ad?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Fish Farming',
    description: 'Responsible aquaculture projects with controlled and measured growth.',
    image: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Greenhouse Farming',
    description: 'Climate-smart cultivation designed for consistent year-round yields.',
    image: 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=900&q=85',
  },
  {
    name: 'Plantation Farming',
    description: 'Long-term plantations focused on quality, resilience and stewardship.',
    image: 'https://images.unsplash.com/photo-1464226184884-fa280b87c399?auto=format&fit=crop&w=900&q=85',
  },
]

const faqs = [
  ['How does AgroNuvia work?', 'AgroNuvia connects investors with carefully structured agricultural projects. Each opportunity sets out its project terms, duration and disclosed assumptions before you invest.'],
  ['How are investment returns calculated?', 'Projected ranges are based on configurable assumptions maintained by the platform. Returns are not guaranteed and may vary by project performance.'],
  ['Can I make an investment with Bitcoin?', 'Yes. Once you select a plan and enter an amount, the platform shows the required BTC amount and a current, verified company payment address.'],
  ['When is an investment activated?', 'An investment is activated only after incoming Bitcoin payment verification is confirmed by the integrated blockchain monitoring service or payment provider.'],
]

function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState(0)
  const [user, setUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [authOpen, setAuthOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [adminOpen, setAdminOpen] = useState(false)
  const [legalDocument, setLegalDocument] = useState('')
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [plans, setPlans] = useState([])
  const [stats, setStats] = useState(null)
  const [projects, setProjects] = useState([])
  const [platformError, setPlatformError] = useState('')
  const [newsletterMessage, setNewsletterMessage] = useState('')
  const [newsletterError, setNewsletterError] = useState('')

  useEffect(() => {
    const token = window.localStorage.getItem('agronuvia-token')
    if (token) {
      api.get('/auth/me')
        .then(({ data }) => setUser(data.user))
        .catch(() => {
          window.localStorage.removeItem('agronuvia-token')
        })
    }

    Promise.all([api.get('/plans'), api.get('/stats'), api.get('/projects')])
      .then(([plansResponse, statsResponse, projectsResponse]) => {
        setPlans(plansResponse.data.plans)
        setStats(statsResponse.data.stats)
        setProjects(projectsResponse.data.projects)
      })
      .catch((requestError) => {
        setPlatformError(requestError.response?.data?.error || 'Platform data could not be loaded. Please refresh to try again.')
      })
  }, [])

  const scrollTo = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
    setMenuOpen(false)
  }

  function beginInvestment(plan) {
    setSelectedPlan(plan)
    if (!user) {
      setAuthMode('register')
      setAuthOpen(true)
      return
    }
  }

  function finishAuthentication(authenticatedUser) {
    setUser(authenticatedUser)
    setAuthOpen(false)
  }

  function signOut() {
    window.localStorage.removeItem('agronuvia-token')
    setUser(null)
    setAccountOpen(false)
  }

  async function subscribe(event) {
    event.preventDefault()
    const form = event.currentTarget
    setNewsletterMessage('')
    setNewsletterError('')
    const email = new FormData(form).get('email')
    try {
      const { data } = await api.post('/newsletter', { email })
      setNewsletterMessage(data.message)
      form.reset()
    } catch (requestError) {
      setNewsletterError(requestError.response?.data?.error || 'Could not subscribe. Please try again.')
    }
  }

  return (
    <div className="site">
      <header className="header">
        <button className="brand" onClick={() => scrollTo('home')} aria-label="Go to home">
          <span className="brand-mark"><Leaf size={21} strokeWidth={2.4} /></span>
          <span>AgroNuvia</span>
        </button>

        <nav className={menuOpen ? 'nav nav-open' : 'nav'} aria-label="Primary navigation">
          <button onClick={() => scrollTo('home')}>Home</button>
          <button onClick={() => scrollTo('about')}>About</button>
          <button onClick={() => scrollTo('plans')}>Investment Plans</button>
          <button onClick={() => scrollTo('projects')}>Projects</button>
          <button onClick={() => scrollTo('how')}>How It Works</button>
          <button onClick={() => scrollTo('faq')}>FAQ</button>
          <button onClick={() => scrollTo('contact')}>Contact</button>
          <div className="mobile-nav-actions">
            {user ? (
              <>
                <button onClick={() => { setAccountOpen(true); setMenuOpen(false) }}>My account</button>
                {user.role === 'ADMIN' && <button onClick={() => { setAdminOpen(true); setMenuOpen(false) }}>Admin dashboard</button>}
              </>
            ) : (
              <>
                <button onClick={() => { setAuthMode('login'); setAuthOpen(true); setMenuOpen(false) }}>Login</button>
                <button onClick={() => { setAuthMode('register'); setAuthOpen(true); setMenuOpen(false) }}>Register</button>
              </>
            )}
          </div>
        </nav>

        <div className="nav-actions">
          {user?.role === 'ADMIN' ? (
            <button className="register" onClick={() => setAdminOpen(true)}>Admin dashboard</button>
          ) : user ? (
            <button className="register" onClick={() => setAccountOpen(true)}>My account</button>
          ) : (
            <>
              <button className="login" onClick={() => { setAuthMode('login'); setAuthOpen(true) }}>Login</button>
              <button className="register" onClick={() => { setAuthMode('register'); setAuthOpen(true) }}>Register</button>
            </>
          )}
        </div>
        <button className="menu-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <p className="eyebrow"><span /> Agriculture, thoughtfully invested</p>
            <h1>
              Grow Wealth, Grow the Future with <span className="outline">AgroNuvia</span> Investments
            </h1>
            <p className="hero-description">
              We connect investors with sustainable agricultural opportunities across global farming sectors,
              supporting innovation and food production.
            </p>
            <div className="hero-buttons">
              <button className="primary" onClick={() => scrollTo('plans')}>Start Investing <ArrowRight size={17} /></button>
              <button className="secondary" onClick={() => scrollTo('how')}>Learn How It Works</button>
            </div>
          </div>

          <div className="collage-wrap">
            <div className="collage">
              <div className="arch">
                <div className="arch-line arch-line-one" />
                <div className="arch-line arch-line-two" />
              </div>
              <img className="photo photo-cattle" src="https://images.unsplash.com/photo-1500595046743-cd271d694d30?auto=format&fit=crop&w=700&q=90" alt="Cattle grazing on a farm" />
              <img className="photo photo-crop" src="https://images.unsplash.com/photo-1500651230702-0e2d8a49d4ad?auto=format&fit=crop&w=700&q=90" alt="Large crop field" />
              <img className="photo photo-tractor" src="https://images.pexels.com/photos/2933243/pexels-photo-2933243.jpeg?auto=compress&cs=tinysrgb&w=900" alt="A real tractor working in a crop field" />
              <img className="photo photo-greenhouse" src="https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=700&q=90" alt="Modern greenhouse" />
              <img className="photo photo-poultry" src="https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&w=700&q=90" alt="Poultry farm" />
              <img className="photo photo-fish" src="https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=700&q=90" alt="Aquaculture" />
              <div className="collage-badge">
                <Sprout size={24} />
                <div><strong>Built to</strong><span>grow responsibly</span></div>
              </div>
            </div>
          </div>
        </section>

        <section className="stats" aria-label="Platform statistics">
          {[
            [stats ? String(stats.projects) : '—', 'Global Projects'],
            [stats ? String(stats.activeInvestors) : '—', 'Active Investors'],
            [stats ? `$${Number(stats.totalInvestedUsd).toLocaleString('en-US')}` : '—', 'Total Investments'],
            [stats ? String(stats.countries) : '—', 'Countries'],
          ].map(([value, label]) => (
            <div className="stat" key={label}>
              <strong>{value}</strong>
              <span>{label}</span>
              <small>{stats ? 'Live database data' : 'Loading platform data'}</small>
            </div>
          ))}
        </section>
        {platformError && <p className="platform-error" role="alert">{platformError}</p>}

        <section className="section sectors" id="about">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Explore opportunities</p>
              <h2>Invest across diverse agricultural sectors</h2>
            </div>
            <p>Discover projects selected around sustainability, operational discipline and long-term agricultural value.</p>
          </div>
          <div className="sector-grid">
            {sectors.map((sector) => (
              <article className="sector-card" key={sector.name}>
                <img src={sector.image} alt="" />
                <div className="sector-card-copy">
                  <h3>{sector.name}</h3>
                  <p>{sector.description}</p>
                  <button onClick={() => scrollTo('projects')}>Explore <ArrowRight size={15} /></button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section plans" id="plans">
          <div className="section-heading centered">
            <p className="section-kicker">Investment plans</p>
            <h2>Choose a plan that fits your ambitions</h2>
          </div>
          <div className="plan-grid">
            {plans.map((plan, index) => (
              <article className={index === 1 ? 'plan-card featured-plan' : 'plan-card'} key={plan.name}>
                {index === 1 && <span className="popular">Popular</span>}
                <div className="plan-icon">{index === 0 ? <Sprout /> : index === 3 ? <Landmark /> : <Leaf />}</div>
                <h3>{plan.name} Plan</h3>
                <p className="plan-range"><strong>${Number(plan.minimumAmountUsd).toLocaleString('en-US')}</strong>{plan.maximumAmountUsd ? ` – $${Number(plan.maximumAmountUsd).toLocaleString('en-US')}` : ' and above'}</p>
                <div className="plan-details">
                  <div><span>Investment duration</span><strong>{plan.durationMonths} months</strong></div>
                  <div><span>Return assumptions</span><strong>{plan.projectedReturnInfo?.description || 'Project-specific'}</strong></div>
                </div>
                <button className={index === 1 ? 'plan-button filled' : 'plan-button'} onClick={() => beginInvestment(plan)}>Invest Now <ArrowRight size={16} /></button>
              </article>
            ))}
            {plans.length === 0 && <p className="no-plans">{platformError || 'Investment plans are being prepared. Please check back soon.'}</p>}
          </div>
        </section>

        <section className="section how" id="how">
          <div className="how-copy">
            <p className="section-kicker">Simple by design</p>
            <h2>From account to your first agricultural investment</h2>
            <p>One clear process, from registration to verified payment and portfolio monitoring.</p>
          </div>
          <div className="steps">
            {[
              ['01', 'Create an account', 'Register securely and complete your profile.'],
              ['02', 'Select an investment plan', 'Choose a range and suitable agricultural project.'],
              ['03', 'Make payment with Bitcoin', 'Send the exact BTC amount to the verified address.'],
              ['04', 'Monitor your investment', 'Track status, payments and investment performance.'],
            ].map(([number, title, text]) => (
              <article className="step" key={number}>
                <span>{number}</span>
                <div><h3>{title}</h3><p>{text}</p></div>
                <Check size={18} />
              </article>
            ))}
          </div>
        </section>

        <section className="section projects" id="projects">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Featured projects</p>
              <h2>Real agriculture. Measured impact.</h2>
            </div>
            <button className="text-button" onClick={() => {
              if (!user) {
                setAuthMode('login')
                setAuthOpen(true)
              } else {
                setAccountOpen(true)
              }
            }}>Ask about projects <ArrowRight size={16} /></button>
          </div>
          <div className="project-grid">
              {projects.length > 0 ? projects.slice(0, 3).map((project, index) => (
                <article className={index === 0 ? 'project-card project-main' : 'project-card'} key={project.id}>
                  {project.imageUrl && <img src={project.imageUrl} alt={project.name} />}
                  <div className={index === 0 ? 'project-overlay' : 'project-overlay compact'}>
                    <span>{project.sector}</span>
                    <h3>{project.name}</h3>
                    {index === 0 && <p>{project.description}</p>}
                  </div>
                </article>
              )) : <p className="no-projects">Featured agricultural projects will appear here once they are published.</p>}
          </div>
        </section>

        <section className="section why">
          <div className="why-image">
            <img src="https://images.unsplash.com/photo-1529313780224-1a12b68bed16?auto=format&fit=crop&w=1000&q=85" alt="Farmer in a field" />
          </div>
          <div className="why-copy">
            <p className="section-kicker">Why AgroNuvia</p>
            <h2>Built around confidence, clarity and responsibility</h2>
            {[
              ['Transparent opportunities', 'Clear project terms and disclosed assumptions.'],
              ['Sustainable project focus', 'Agricultural opportunities designed for long-term value.'],
              ['Portfolio visibility', 'One place to monitor payments and investments.'],
            ].map(([title, text]) => (
              <div className="why-item" key={title}>
                <span><Check size={16} /></span>
                <div><h3>{title}</h3><p>{text}</p></div>
              </div>
            ))}
          </div>
        </section>

        <section className="section faq" id="faq">
          <div className="faq-heading">
            <p className="section-kicker">Questions</p>
            <h2>Frequently asked questions</h2>
          </div>
          <div className="faq-list">
            {faqs.map(([question, answer], index) => (
              <article className={openFaq === index ? 'faq-item open' : 'faq-item'} key={question}>
                <button onClick={() => setOpenFaq(openFaq === index ? -1 : index)}>
                  <span>{question}</span>
                  <ChevronDown size={20} />
                </button>
                {openFaq === index && <p>{answer}</p>}
              </article>
            ))}
          </div>
        </section>

        <section className="newsletter" id="contact">
          <div>
            <p className="section-kicker">Stay informed</p>
            <h2>Ideas for a more sustainable future</h2>
          </div>
          <form onSubmit={subscribe}>
            <input name="email" type="email" placeholder="Enter your email address" aria-label="Email address" required />
            <button type="submit">Subscribe <ArrowRight size={16} /></button>
          </form>
          {newsletterMessage && <p className="newsletter-message" role="status">{newsletterMessage}</p>}
          {newsletterError && <p className="newsletter-message error" role="alert">{newsletterError}</p>}
        </section>
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <button className="brand" onClick={() => scrollTo('home')}>
            <span className="brand-mark"><Leaf size={21} /></span>
            <span>AgroNuvia</span>
          </button>
          <p>Connecting investors with sustainable agricultural opportunities around the world.</p>
        </div>
        <div className="footer-links">
          <div><strong>Platform</strong><button onClick={() => scrollTo('about')}>About</button><button onClick={() => scrollTo('projects')}>Projects</button><button onClick={() => scrollTo('plans')}>Investment Plans</button></div>
          <div><strong>Company</strong><button onClick={() => scrollTo('how')}>How It Works</button><button onClick={() => scrollTo('faq')}>FAQ</button><button onClick={() => scrollTo('contact')}>Contact</button></div>
          <div><strong>Legal</strong><button onClick={() => setLegalDocument('Privacy Policy')}>Privacy Policy</button><button onClick={() => setLegalDocument('Terms of Use')}>Terms of Use</button><button onClick={() => setLegalDocument('Risk Disclosure')}>Risk Disclosure</button></div>
        </div>
        <div className="footer-bottom">
          <span>© 2018 AgroNuvia. All rights reserved.</span>
          <span><Globe2 size={15} /> English</span>
        </div>
      </footer>
      {authOpen && (
        <AuthDialog
          mode={authMode}
          onModeChange={setAuthMode}
          onAuthenticated={finishAuthentication}
          onClose={() => setAuthOpen(false)}
        />
      )}
      {accountOpen && user && <AccountDialog user={user} onClose={() => setAccountOpen(false)} onLogout={signOut} />}
      {adminOpen && user?.role === 'ADMIN' && <AdminDialog onClose={() => setAdminOpen(false)} onLogout={signOut} />}
      {selectedPlan && user && <InvestmentDialog plan={selectedPlan} onClose={() => setSelectedPlan(null)} />}
      {legalDocument && <LegalDialog title={legalDocument} onClose={() => setLegalDocument('')} />}
      <SupportChat
        user={user}
        onSignIn={() => { setAuthMode('login'); setAuthOpen(true) }}
        onRegister={() => { setAuthMode('register'); setAuthOpen(true) }}
      />
    </div>
  )
}

export default App
