import { useState } from 'react'
import { Check, Copy, LoaderCircle, X } from 'lucide-react'
import api from '../services/api'
import { SIMPLE_MONTHLY_RETURN_PERCENT } from '../config'

function amount(value) {
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function returnAmounts(principal, percent) {
  const investment = Number(principal) || 0
  const profit = investment * Number(percent || 0) / 100
  return { profit, total: investment + profit }
}

export default function InvestmentDialog({ plan, onClose }) {
  const [investmentAmount, setInvestmentAmount] = useState(Number(plan.minimumAmountUsd))
  const [investment, setInvestment] = useState(null)
  const [paymentScreenshot, setPaymentScreenshot] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const returnPercent = SIMPLE_MONTHLY_RETURN_PERCENT
  const currentReturn = returnAmounts(investment?.amountUsd ?? investmentAmount, returnPercent)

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

  async function submitPaymentProof(event) {
    event.preventDefault()
    if (!paymentScreenshot) {
      setError('Choose a screenshot of your completed Bitcoin payment first.')
      return
    }

    setBusy(true)
    setError('')
    setNotice('')
    try {
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result)
        reader.onerror = () => reject(new Error('Could not read the selected image.'))
        reader.readAsDataURL(paymentScreenshot)
      })
      const { data } = await api.post(`/investments/${investment.id}/payment-proof`, { imageData })
      setInvestment((current) => ({ ...current, payments: current.payments.map((payment, index) => index === 0 ? { ...payment, status: data.status } : payment) }))
      setNotice(data.message)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not submit this screenshot for review.')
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

  function selectPaymentScreenshot(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPaymentScreenshot(null)
      setError('Choose a PNG, JPEG, or WebP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setPaymentScreenshot(null)
      setError('The screenshot must be 5 MB or smaller.')
      return
    }
    setError('')
    setPaymentScreenshot(file)
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog investment-dialog" role="dialog" aria-modal="true" aria-labelledby="invest-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        {!investment ? (
          <>
            <p className="section-kicker">Investment application</p>
            <h2 id="invest-title">{plan.name} Plan</h2>
            <p className="dialog-intro">Investment amount: ${amount(plan.minimumAmountUsd)}{plan.maximumAmountUsd ? ` – $${amount(plan.maximumAmountUsd)}` : '+'}. This is the amount you invest; return details are listed separately.</p>
            <form onSubmit={createInvestment} className="dialog-form">
              <label>Investment amount (USD)
                <input type="number" min={plan.minimumAmountUsd} max={plan.maximumAmountUsd || undefined} step="0.01" value={investmentAmount} onChange={(event) => setInvestmentAmount(event.target.value)} required />
              </label>
              <div className="return-preview">
                <span>Profit after one month</span><strong>${amount(returnAmounts(investmentAmount, returnPercent).profit)}</strong>
                <span>Total after one month</span><strong>${amount(returnAmounts(investmentAmount, returnPercent).total)}</strong>
              </div>
              <button className="primary dialog-submit" disabled={busy} aria-busy={busy}>
                {busy ? <><LoaderCircle className="button-spinner" size={18} aria-hidden="true" />Preparing payment...</> : 'Continue to payment'}
              </button>
            </form>
          </>
        ) : (
          <>
            <p className="section-kicker">Payment instructions</p>
            <h2 id="invest-title">{investment.status === 'ACTIVE' ? 'Payment confirmed' : 'Send Bitcoin to continue'}</h2>
            <div className="invoice-summary">
              <span>Investment amount</span><strong>${amount(investment.amountUsd)}</strong>
              <span>Profit after one month</span><strong>${amount(currentReturn.profit)}</strong>
              <span>Total after one month</span><strong>${amount(currentReturn.total)}</strong>
            </div>
            {investment.status !== 'ACTIVE' && (
              <>
                <label className="address-label">Company receiving address</label>
                <div className="address-copy">
                  <code>{investment.payments[0].receivingAddress}</code>
                  <button onClick={copyAddress} aria-label="Copy Bitcoin address"><Copy size={17} /></button>
                </div>
                <p className="payment-warning">Transfer the displayed amount to this address, then upload one screenshot of the completed transfer. We will verify your transfer and approve your investment.</p>
                {investment.payments[0].status === 'DETECTED' ? (
                  <p className="form-notice" role="status">Your payment screenshot is with the admin team for review.</p>
                ) : <form onSubmit={submitPaymentProof} className="dialog-form">
                  <label>Payment screenshot
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={selectPaymentScreenshot} required />
                  </label>
                  <button className="primary dialog-submit" disabled={busy} aria-busy={busy}>
                    {busy ? <><LoaderCircle className="button-spinner" size={18} aria-hidden="true" />Submitting screenshot...</> : 'Submit payment screenshot'}
                  </button>
                </form>}
              </>
            )}
            {investment.status === 'ACTIVE' && <p className="confirmed-note"><Check size={18} /> Your payment has been approved.</p>}
          </>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        {notice && <p className="form-notice" role="status">{notice}</p>}
      </section>
    </div>
  )
}
