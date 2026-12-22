import { useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import api from '../services/api'

function amount(value) {
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export default function InvestmentDialog({ plan, onClose }) {
  const [investmentAmount, setInvestmentAmount] = useState(Number(plan.minimumAmountUsd))
  const [investment, setInvestment] = useState(null)
  const [transactionHash, setTransactionHash] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  async function createInvestment(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post('/investments', {
        planId: plan.id,
        amountUsd: Number(investmentAmount),
      })
      setInvestment(data.investment)
      setNotice('')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not create the investment. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  async function verifyPayment(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { data } = await api.post(`/investments/${investment.id}/verify-payment`, { transactionHash })
      setNotice(data.message || `Payment ${data.status.toLowerCase()}.`)
      if (data.status === 'CONFIRMED') {
        setInvestment((current) => ({ ...current, status: 'ACTIVE' }))
      }
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not verify this transaction.')
    } finally {
      setBusy(false)
    }
  }

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(investment.payments[0].receivingAddress)
      setNotice('Bitcoin address copied.')
    } catch {
      setError('Could not copy the address. Please select and copy it manually.')
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog investment-dialog" role="dialog" aria-modal="true" aria-labelledby="invest-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {!investment ? (
          <>
            <p className="section-kicker">Investment application</p>
            <h2 id="invest-title">{plan.name} Plan</h2>
            <p className="dialog-intro">Investment range: ${amount(plan.minimumAmountUsd)}{plan.maximumAmountUsd ? ` – $${amount(plan.maximumAmountUsd)}` : '+'}. Project returns are not guaranteed.</p>
            <form onSubmit={createInvestment} className="dialog-form">
              <label>Investment amount (USD)
                <input type="number" min={plan.minimumAmountUsd} max={plan.maximumAmountUsd || undefined} step="0.01" value={investmentAmount} onChange={(event) => setInvestmentAmount(event.target.value)} required />
              </label>
              <button className="primary dialog-submit" disabled={busy}>{busy ? 'Getting live Bitcoin quote…' : 'Continue to payment'}</button>
            </form>
          </>
        ) : (
          <>
            <p className="section-kicker">Payment instructions</p>
            <h2 id="invest-title">{investment.status === 'ACTIVE' ? 'Payment confirmed' : 'Send Bitcoin to continue'}</h2>
            <div className="invoice-summary">
              <span>Investment amount</span><strong>${amount(investment.amountUsd)}</strong>
              <span>Bitcoin required</span><strong>{investment.btcAmount} BTC</strong>
            </div>
            {investment.status !== 'ACTIVE' && (
              <>
                <label className="address-label">Company receiving address</label>
                <div className="address-copy">
                  <code>{investment.payments[0].receivingAddress}</code>
                  <button onClick={copyAddress} aria-label="Copy Bitcoin address"><Copy size={17} /></button>
                </div>
                <p className="payment-warning">Only send Bitcoin to this address. Your investment activates after the blockchain confirms your payment. Do not rely on screenshots.</p>
                <form onSubmit={verifyPayment} className="dialog-form">
                  <label>Bitcoin transaction ID
                    <input value={transactionHash} onChange={(event) => setTransactionHash(event.target.value.trim())} minLength="64" maxLength="64" pattern="[a-fA-F0-9]{64}" placeholder="64-character transaction ID" required />
                  </label>
                  <button className="primary dialog-submit" disabled={busy}>{busy ? 'Verifying on-chain…' : 'Verify payment'}</button>
                </form>
              </>
            )}
            {investment.status === 'ACTIVE' && <p className="confirmed-note"><Check size={18} /> Your payment has been confirmed on-chain.</p>}
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </section>
    </div>
  )
}
