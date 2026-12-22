import { X } from 'lucide-react'

const legalCopy = {
  'Privacy Policy': 'AgroNuvia uses account and contact information to operate the platform, respond to support requests, and provide requested updates. Account and investment records are stored in the platform database. This draft must be reviewed and completed for the jurisdictions where AgroNuvia operates before launch.',
  'Terms of Use': 'Use of the platform is subject to account verification, project-specific terms, and applicable law. Investment opportunities carry risk and may not be suitable for every person. This draft is not a substitute for final legal terms and must be reviewed before launch.',
  'Risk Disclosure': 'Agricultural investments involve operational, market, climate, liquidity, and technology risks. Project projections are assumptions, not promises. Returns are not guaranteed and investors may lose some or all of their investment. Bitcoin payments are irreversible; verify the address and amount before sending.',
}

export default function LegalDialog({ title, onClose }) {
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog legal-dialog" role="dialog" aria-modal="true" aria-labelledby="legal-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <p className="section-kicker">AgroNuvia information</p>
        <h2 id="legal-title">{title}</h2>
        <p>{legalCopy[title]}</p>
        <p className="legal-draft">Draft platform information — have qualified counsel review final policies and terms before public launch.</p>
        <button className="primary dialog-submit" onClick={onClose}>Close</button>
      </section>
    </div>
  )
}
