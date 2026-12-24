import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import api from '../services/api'

const sections = ['Overview', 'Payment reviews', 'Withdrawals', 'Bitcoin settings', 'Users', 'Projects', 'Support chat']

export default function AdminDialog({ onClose, onLogout }) {
  const [section, setSection] = useState('Overview')
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [projects, setProjects] = useState([])
  const [tickets, setTickets] = useState([])
  const [paymentReviews, setPaymentReviews] = useState([])
  const [withdrawals, setWithdrawals] = useState([])
  const [activeTicketId, setActiveTicketId] = useState('')
  const [reply, setReply] = useState('')
  const [bitcoinAddress, setBitcoinAddress] = useState('')
  const [projectForm, setProjectForm] = useState({ name: '', sector: '', description: '', location: '', imageUrl: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dashboardLoading, setDashboardLoading] = useState(true)

  async function loadDashboard() {
    setError('')
    setDashboardLoading(true)
    try {
      const [overviewResponse, usersResponse, projectsResponse, addressResponse, supportResponse, reviewsResponse, withdrawalsResponse] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users'),
        api.get('/admin/projects'),
        api.get('/payment-settings'),
        api.get('/admin/support'),
        api.get('/admin/payment-reviews'),
        api.get('/admin/withdrawals'),
      ])
      setOverview(overviewResponse.data.overview)
      setUsers(usersResponse.data.users)
      setProjects(projectsResponse.data.projects)
      setBitcoinAddress(addressResponse.data.bitcoinAddress || '')
      setTickets(supportResponse.data.tickets)
      setPaymentReviews(reviewsResponse.data.payments)
      setWithdrawals(withdrawalsResponse.data.withdrawals)
      setActiveTicketId((current) => current || supportResponse.data.tickets[0]?.id || '')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Admin dashboard data could not be loaded.')
    } finally {
      setDashboardLoading(false)
    }
  }

  useEffect(() => { loadDashboard() }, [])

  async function saveBitcoinAddress(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await api.put('/admin/bitcoin-address', { bitcoinAddress })
      setMessage('Bitcoin receiving address saved.')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not save the Bitcoin address.')
    } finally {
      setBusy(false)
    }
  }

  async function createProject(event) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setError('')
    const data = { ...projectForm }
    if (!data.imageUrl) delete data.imageUrl
    try {
      await api.post('/admin/projects', data)
      setProjectForm({ name: '', sector: '', description: '', location: '', imageUrl: '' })
      setMessage('Project published.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not publish the project.')
    } finally {
      setBusy(false)
    }
  }

  async function sendSupportReply(event) {
    event.preventDefault()
    if (!activeTicketId || !reply.trim()) return
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await api.post(`/admin/support/${activeTicketId}/messages`, { message: reply.trim() })
      setReply('')
      setMessage('Reply sent.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not send the support reply.')
    } finally {
      setBusy(false)
    }
  }

  async function approvePayment(paymentId) {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await api.post(`/admin/payment-reviews/${paymentId}/approve`)
      setPaymentReviews((current) => current.filter((payment) => payment.id !== paymentId))
      setMessage('Payment approved and investment activated.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not approve this payment.')
    } finally {
      setBusy(false)
    }
  }

  async function updateWithdrawal(withdrawalId, action) {
    setBusy(true)
    setMessage('')
    setError('')
    try {
      await api.post(`/admin/withdrawals/${withdrawalId}/${action}`)
      setMessage(action === 'paid' ? 'Withdrawal marked as paid.' : 'Withdrawal request rejected.')
      await loadDashboard()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update this withdrawal request.')
    } finally {
      setBusy(false)
    }
  }

  const activeTicket = tickets.find((ticket) => ticket.id === activeTicketId)

  return (
    <div className="dialog-backdrop admin-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog admin-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <div className="admin-heading">
          <div><p className="section-kicker">AgroNuvia management</p><h2 id="admin-title">Admin dashboard</h2></div>
          <button className="account-logout" onClick={onLogout}>Sign out</button>
        </div>
        <nav className="admin-tabs" aria-label="Admin sections">
          {sections.map((item) => <button className={section === item ? 'active' : ''} key={item} onClick={() => { setSection(item); setError(''); setMessage(''); if (item === 'Overview' || item === 'Bitcoin settings') loadDashboard() }}>{item}</button>)}
        </nav>
        {error && <p className="form-error admin-feedback" role="alert">{error}</p>}
        {message && <p className="form-notice admin-feedback" role="status">{message}</p>}

        {section === 'Overview' && (
          <>
            <div className="admin-overview-actions">
              <button onClick={loadDashboard} disabled={dashboardLoading}>{dashboardLoading ? 'Loading dashboard…' : 'Refresh dashboard'}</button>
            </div>
            {overview ? <div className="admin-metrics">
              {[
                ['Registered users', overview.users],
                ['Active investments', overview.activeInvestments],
                ['Awaiting payment', overview.pendingInvestments],
                ['Published projects', overview.projects],
                ['Invested volume', `$${Number(overview.investedUsd).toLocaleString('en-US')}`],
              ].map(([label, value]) => <article key={label}><span>{label}</span><strong>{value ?? 0}</strong></article>)}
            </div> : <p className="admin-overview-empty">{dashboardLoading ? 'Loading your database records…' : 'Dashboard data is unavailable. Select Refresh dashboard to try again.'}</p>}
          </>
        )}

        {section === 'Bitcoin settings' && (
          <form className="admin-form" onSubmit={saveBitcoinAddress}>
            <p>Set the company’s public Bitcoin receiving address. Private wallet keys must never be entered here.</p>
            <label>Bitcoin mainnet address
              <input value={bitcoinAddress} onChange={(event) => setBitcoinAddress(event.target.value)} placeholder="bc1..." required />
            </label>
            <button className="primary dialog-submit" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
          </form>
        )}

        {section === 'Payment reviews' && (
          <div className="payment-reviews">
            {paymentReviews.map((payment) => (
              <article className="payment-review" key={payment.id}>
                <div className="payment-review-details">
                  <strong>{payment.investment.user.fullName}</strong>
                  <span>{payment.investment.user.email}</span>
                  <span>{payment.investment.plan.name} · ${Number(payment.investment.amountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}</span>
                  <code>{payment.receivingAddress}</code>
                  <small>Submitted {new Date(payment.proofSubmittedAt).toLocaleString()}</small>
                </div>
                <img src={payment.proofImageData} alt="Bitcoin payment screenshot submitted by investor" />
                <button className="primary dialog-submit" disabled={busy} onClick={() => approvePayment(payment.id)}>{busy ? 'Saving…' : 'Approve and verify payment'}</button>
              </article>
            ))}
            {paymentReviews.length === 0 && <p>No payment screenshots are waiting for review.</p>}
          </div>
        )}

        {section === 'Withdrawals' && (
          <div className="admin-table admin-withdrawals">
            {withdrawals.map((withdrawal) => (
              <article key={withdrawal.id}>
                <div>
                  <strong>{withdrawal.user.fullName} · ${Number(withdrawal.amountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong>
                  <span>{withdrawal.user.email}</span>
                  <code>{withdrawal.btcAddress}</code>
                  <span>Requested {new Date(withdrawal.createdAt).toLocaleString()}</span>
                </div>
                <div className="withdrawal-actions">
                  <button className="primary" disabled={busy} onClick={() => updateWithdrawal(withdrawal.id, 'paid')}>Mark paid</button>
                  {withdrawal.status === 'PENDING' && <button disabled={busy} onClick={() => updateWithdrawal(withdrawal.id, 'reject')}>Reject</button>}
                </div>
              </article>
            ))}
            {withdrawals.length === 0 && <p>No withdrawal requests are waiting.</p>}
          </div>
        )}

        {section === 'Users' && (
          <div className="admin-table">
            {users.map((account) => (
              <article key={account.id}>
                <div>
                  <strong>{account.fullName}</strong>
                  <span>{account.email}</span>
                  {(account.countryCode || account.phoneNumber) && <span>{[account.countryCode, account.phoneNumber].filter(Boolean).join(' · ')}</span>}
                </div>
                <span className="account-status">{account.role} · {account.status}</span>
              </article>
            ))}
            {users.length === 0 && <p>No registered users yet.</p>}
          </div>
        )}

        {section === 'Projects' && (
          <div className="admin-projects">
            <form className="admin-form" onSubmit={createProject}>
              <h3>Publish an agricultural project</h3>
              {[
                ['name', 'Project name'],
                ['sector', 'Sector'],
                ['location', 'Location'],
                ['imageUrl', 'Image URL (optional)'],
              ].map(([field, label]) => <label key={field}>{label}<input required={field !== 'imageUrl'} type={field === 'imageUrl' ? 'url' : 'text'} value={projectForm[field]} onChange={(event) => setProjectForm({ ...projectForm, [field]: event.target.value })} /></label>)}
              <label>Description<textarea required minLength="10" maxLength="2000" rows="3" value={projectForm.description} onChange={(event) => setProjectForm({ ...projectForm, description: event.target.value })} /></label>
              <button className="primary dialog-submit" disabled={busy}>{busy ? 'Publishing…' : 'Publish project'}</button>
            </form>
            <h3>Published projects ({projects.length})</h3>
            {projects.map((project) => <article className="admin-project-row" key={project.id}><strong>{project.name}</strong><span>{project.sector} · {project.location}</span></article>)}
          </div>
        )}

        {section === 'Support chat' && (
          <div className="admin-support">
            <aside className="admin-support-inbox">
              <button className="admin-refresh" onClick={loadDashboard}>Refresh inbox</button>
              {tickets.map((ticket) => (
                <button className={ticket.id === activeTicketId ? 'selected' : ''} key={ticket.id} onClick={() => setActiveTicketId(ticket.id)}>
                  <strong>{ticket.user.fullName}</strong>
                  <span>{ticket.messages.at(-1)?.body || ticket.message}</span>
                  <small>{new Date(ticket.updatedAt).toLocaleString()}</small>
                </button>
              ))}
              {tickets.length === 0 && <p>No open support conversations.</p>}
            </aside>
            <section className="admin-support-thread">
              {activeTicket ? (
                <>
                  <h3>{activeTicket.user.fullName}<small>{activeTicket.user.email}</small></h3>
                  <div className="admin-thread-messages">
                    {activeTicket.messages.map((item) => (
                      <article className={item.senderRole === 'ADMIN' ? 'admin-reply' : ''} key={item.id}>
                        <strong>{item.senderRole === 'ADMIN' ? 'AgroNuvia support' : activeTicket.user.fullName}</strong>
                        <p>{item.body}</p>
                        <time>{new Date(item.createdAt).toLocaleString()}</time>
                      </article>
                    ))}
                  </div>
                  <form className="admin-reply-form" onSubmit={sendSupportReply}>
                    <textarea value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a reply..." rows="2" maxLength="2000" required />
                    <button className="primary" disabled={busy || !reply.trim()}>{busy ? 'Sending…' : 'Send reply'}</button>
                  </form>
                </>
              ) : <p>Select a conversation to reply.</p>}
            </section>
          </div>
        )}
      </section>
    </div>
  )
}
