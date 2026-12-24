import { useState } from 'react'
import { Eye, EyeOff, X } from 'lucide-react'
import api from '../services/api'

const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ')
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })
const countries = countryCodes
  .map((code) => ({ code, name: countryNames.of(code) || code }))
  .sort((first, second) => first.name.localeCompare(second.name))

export default function AuthDialog({ mode, onModeChange, onAuthenticated, onClose }) {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [countryCode, setCountryCode] = useState('')
  const [phoneNumber, setPhoneNumber] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const isRegister = mode === 'register'
  const passwordRules = [
    ['At least 12 characters', password.length >= 12],
    ['One uppercase letter', /[A-Z]/.test(password)],
    ['One lowercase letter', /[a-z]/.test(password)],
    ['One number', /\d/.test(password)],
    ['One symbol', /[^A-Za-z0-9]/.test(password)],
  ]

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post(`/auth/${isRegister ? 'register' : 'login'}`, {
        ...(isRegister ? { firstName, lastName, countryCode, phoneNumber } : {}),
        email,
        password,
      })
      window.localStorage.setItem('agronuvia-token', data.token)
      onAuthenticated(data.user)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'We could not reach the server. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog auth-dialog" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="dialog-close" onClick={onClose} aria-label="Close"><X size={20} /></button>
        <img className="dialog-logo" src="/favicon.svg" alt="AgroNuvia" />
        <p className="section-kicker">{isRegister ? 'Create your account' : 'Welcome back'}</p>
        <h2 id="auth-title">{isRegister ? 'Start growing with AgroNuvia' : 'Sign in to AgroNuvia'}</h2>
        <form onSubmit={submit} className="dialog-form">
          {isRegister && (
            <div className="name-fields">
              <label>First name
                <input autoComplete="given-name" required minLength="1" maxLength="50" value={firstName} onChange={(event) => setFirstName(event.target.value)} />
              </label>
              <label>Last name
                <input autoComplete="family-name" required minLength="1" maxLength="50" value={lastName} onChange={(event) => setLastName(event.target.value)} />
              </label>
            </div>
          )}
          {isRegister && (
            <div className="country-phone-fields">
              <label>Country
                <select autoComplete="country-name" required value={countryCode} onChange={(event) => setCountryCode(event.target.value)}>
                  <option value="" disabled>Select country</option>
                  {countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
                </select>
              </label>
              <label>Phone number
                <input autoComplete="tel" type="tel" inputMode="tel" required maxLength="25" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="+1 202 555 0123" />
              </label>
            </div>
          )}
          <label>Email address
            <input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <div className={isRegister ? 'password-fields' : ''}>
            <label>Password
              <span className="password-input-wrap">
                <input autoComplete={isRegister ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} required value={password} onChange={(event) => setPassword(event.target.value)} />
                <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            {isRegister && (
              <label>Confirm password
                <span className="password-input-wrap">
                  <input autoComplete="new-password" type={showConfirmPassword ? 'text' : 'password'} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
                  <button type="button" className="password-toggle" onClick={() => setShowConfirmPassword(!showConfirmPassword)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}>
                    {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
              </label>
            )}
          </div>
          {isRegister && (
            <ul className="password-rules" aria-label="Password requirements">
              {passwordRules.map(([rule, passed]) => <li className={passed ? 'passed' : ''} key={rule}>{rule}</li>)}
            </ul>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary dialog-submit" disabled={submitting || (isRegister && (!passwordRules.every(([, passed]) => passed) || password !== confirmPassword))}>{submitting ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="dialog-switch">
          {isRegister ? 'Already have an account?' : 'New to AgroNuvia?'}
          <button onClick={() => { setError(''); onModeChange(isRegister ? 'login' : 'register') }}>
            {isRegister ? 'Sign in' : 'Create account'}
          </button>
        </p>
      </section>
    </div>
  )
}
