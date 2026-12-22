import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import api from '../services/api'

export default function AccountDialog({ user, onClose, onLogout }) {
  const [investments, setInvestments] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/investments')
      .then(({ data }) => { if (active) setInvestments(data.investments) })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.error || 'Could not load your investments.')
      })
    return () => { active = false }
  }, [])

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <p className="section-kicker">Your account</p>
        <h2 id="account-title">Welcome, {user.fullName}</h2>
        <p className="dialog-intro">{user.email}</p>
        <div className="account-investments">
          <h3>Investment history</h3>
          {error && <p className="form-error" role="alert">{error}</p>}
          {!error && investments.length === 0 && <p className="empty-account">Your investments will appear here when you make one.</p>}
          {investments.map((investment) => (
            <article className="account-investment" key={investment.id}>
              <div><strong>{investment.plan.name}</strong><span>{new Date(investment.createdAt).toLocaleDateString()}</span></div>
              <div><strong>${Number(investment.amountUsd).toLocaleString('en-US', { minimumFractionDigits: 2 })}</strong><span>{investment.status.replaceAll('_', ' ')}</span></div>
            </article>
          ))}
        </div>
        <button className="account-logout" onClick={onLogout}>Sign out</button>
      </section>
    </div>
  )
}
