import { useEffect, useRef, useState } from 'react'
import { MessageCircle, Send, X } from 'lucide-react'
import api from '../services/api'

export default function SupportChat({ user, onSignIn, onRegister }) {
  const [open, setOpen] = useState(false)
  const [ticket, setTicket] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const endRef = useRef(null)

  useEffect(() => {
    if (!open || !user || user.role === 'ADMIN') return undefined

    let active = true
    const refresh = async () => {
      try {
        const { data } = await api.get('/support/messages')
        if (active) {
          setTicket(data.ticket)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError.response?.data?.error || 'Support chat could not be loaded.')
      }
    }

    refresh()
    const intervalId = window.setInterval(refresh, 8000)
    return () => {
      active = false
      window.clearInterval(intervalId)
    }
  }, [open, user])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [ticket?.messages?.length, open])

  async function sendMessage(event) {
    event.preventDefault()
    const text = message.trim()
    if (!text) return

    setSending(true)
    setError('')
    try {
      const { data } = await api.post('/support/messages', { message: text })
      setTicket(data.ticket)
      setMessage('')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Message could not be sent. Please try again.')
    } finally {
      setSending(false)
    }
  }

  if (user?.role === 'ADMIN') return null

  return (
    <aside className="support-widget">
      {open && (
        <section className="support-panel" aria-label="AgroNuvia support chat">
          <header className="support-header">
            <div><strong>AgroNuvia support</strong><span>Messages are saved to your account</span></div>
            <button onClick={() => setOpen(false)} aria-label="Close support chat"><X size={18} /></button>
          </header>
          {!user ? (
            <div className="support-guest">
              <MessageCircle size={30} />
              <strong>How can we help?</strong>
              <p>Sign in or create an account to start a private support conversation.</p>
              <button onClick={onSignIn}>Sign in</button>
              <button className="support-register" onClick={onRegister}>Create account</button>
            </div>
          ) : (
            <>
              <div className="support-messages" aria-live="polite">
                {!ticket?.messages?.length && <p className="support-welcome">Hello {user.fullName.split(' ')[0]}, send us a message and our team will reply here.</p>}
                {ticket?.messages?.map((item) => (
                  <article className={`support-message ${item.senderRole === 'USER' ? 'own' : ''}`} key={item.id}>
                    <span>{item.senderRole === 'USER' ? 'You' : 'AgroNuvia support'}</span>
                    <p>{item.body}</p>
                    <time>{new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                  </article>
                ))}
                <div ref={endRef} />
              </div>
              {error && <p className="support-error" role="alert">{error}</p>}
              <form className="support-compose" onSubmit={sendMessage}>
                <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Write a message..." maxLength="2000" rows="2" aria-label="Write a support message" required />
                <button aria-label="Send message" disabled={sending || !message.trim()}>{sending ? '…' : <Send size={17} />}</button>
              </form>
            </>
          )}
        </section>
      )}
      <button className="support-launcher" onClick={() => setOpen(!open)} aria-label={open ? 'Close support chat' : 'Open support chat'}>
        {open ? <X size={22} /> : <MessageCircle size={22} />}
        {!open && <span>Chat with us</span>}
      </button>
    </aside>
  )
}
