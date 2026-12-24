import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import api from '../services/api'

const money = (value) => Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function AccountDialog({ user, onClose, onLogout }) {
  const [investments, setInvestments] = useState([])
  const [withdrawals, setWithdrawals] = useState([])
  const [availableBalance, setAvailableBalance] = useState(0)
  const [btcAddress, setBtcAddress] = useState('')
  const [amountUsd, setAmountUsd] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadAccount() {
    const [investmentResponse, withdrawalResponse] = await Promise.all([
      api.get('/investments'),
      api.get('/investments/withdrawals'),
    ])
    setInvestments(investmentResponse.data.investments)
    setAvailableBalance(Number(investmentResponse.data.availableBalanceUsd || 0))
    setWithdrawals(withdrawalResponse.data.withdrawals)
    setAmountUsd((current) => current || String(investmentResponse.data.availableBalanceUsd || ''))
  }

  useEffect(() => {
    let active = true
    const refresh = () => Promise.all([api.get('/investments'), api.get('/investments/withdrawals')])
      .then(([investmentResponse, withdrawalResponse]) => {
        if (!active) return
        setInvestments(investmentResponse.data.investments)
        setAvailableBalance(Number(investmentResponse.data.availableBalanceUsd || 0))
        setWithdrawals(withdrawalResponse.data.withdrawals)
        setAmountUsd(String(investmentResponse.data.availableBalanceUsd || ''))
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.error || 'Could not load your account.') })
    refresh()
    const refreshTimer = window.setInterval(refresh, 60_000)
    return () => { active = false; window.clearInterval(refreshTimer) }
  }, [])

  async function requestWithdrawal(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await api.post('/investments/withdrawals', { btcAddress, amountUsd: Number(amountUsd) })
      setNotice(data.message)
      setBtcAddress('')
      await loadAccount()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not submit the withdrawal request.')
    } finally {
      setBusy(false)
    }
  }

  const visibleInvestments = investments.filter((investment) =>
    !['PENDING', 'AWAITING_PAYMENT'].includes(investment.status) || investment.hasPaymentProof,
  )
  const investmentPrincipal = visibleInvestments
    .filter((investment) => investment.status !== 'CANCELLED')
    .reduce((sum, investment) => sum + Number(investment.amountUsd || 0), 0)

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog account-dialog" role="dialog" aria-modal="true" aria-labelledby="account-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <p className="section-kicker">Your account</p>
        <h2 id="account-title">Welcome, {user.fullName}</h2>
        <p className="dialog-intro">{user.email}</p>
        <article className="account-balance account-principal">
          <span>Investment principal</span>
          <strong>${money(investmentPrincipal)}</strong>
          <small>Principal appears after you submit your transfer screenshot. Profit is credited after the one-month term.</small>
        </article>
        <article className="account-balance">
          <span>Available after maturity</span>
          <strong>${money(availableBalance)}</strong>
          <small>Principal plus profit becomes withdrawable when the investment matures.</small>
        </article>
        {availableBalance > 0 && (
          <form className="withdraw-form" onSubmit={requestWithdrawal}>
            <h3>Request a withdrawal</h3>
            <p>Payout requests are processed within 24 hours.</p>
            <label>Amount (USD)
              <input type="number" min="0.01" max={availableBalance} step="0.01" value={amountUsd} onChange={(event) => setAmountUsd(event.target.value)} required />
            </label>
            <label>Bitcoin receiving address
              <input value={btcAddress} onChange={(event) => setBtcAddress(event.target.value)} placeholder="Your BTC address" required />
            </label>
            <button className="primary dialog-submit" disabled={busy}>{busy ? 'Submitting…' : 'Request withdrawal'}</button>
          </form>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
        <div className="account-investments">
          <h3>Investment history</h3>
          {!error && visibleInvestments.length === 0 && <p className="empty-account">Your investments will appear here after you submit a payment screenshot.</p>}
          {visibleInvestments.map((investment) => (
            <article className="account-investment" key={investment.id}>
              <div><strong>{investment.plan.name}</strong><span>{investment.startsAt ? `Started ${new Date(investment.startsAt).toLocaleDateString()}` : new Date(investment.createdAt).toLocaleDateString()}</span></div>
              <div><strong>Invested ${money(investment.amountUsd)}</strong><span>{investment.status.replaceAll('_', ' ')}</span>
                {investment.maturesAt && <span>{investment.status === 'MATURED' ? `Profit earned $${money(investment.profitUsd)}` : `Matures ${new Date(investment.maturesAt).toLocaleDateString()}`}</span>}
                {investment.status === 'MATURED' && <span>Total available $${money(investment.totalValueUsd)}</span>}
              </div>
            </article>
          ))}
        </div>
        {withdrawals.length > 0 && <div className="account-investments">
          <h3>Withdrawal requests</h3>
          {withdrawals.map((withdrawal) => <article className="account-investment" key={withdrawal.id}>
            <div><strong>${money(withdrawal.amountUsd)}</strong><span>{new Date(withdrawal.createdAt).toLocaleString()}</span></div>
            <div><strong>{withdrawal.status}</strong><span>{withdrawal.adminNote || (withdrawal.status === 'PENDING' ? 'Processing within 24 hours' : '')}</span></div>
          </article>)}
        </div>}
        <button className="account-logout" onClick={onLogout}>Sign out</button>
      </section>
    </div>
  )
}
