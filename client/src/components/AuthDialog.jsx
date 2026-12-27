import { useState } from 'react'
import { Eye, EyeOff, LoaderCircle, X } from 'lucide-react'
import api from '../services/api'

const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ')
const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })
const countryCallingCodes = {
  AD: '376', AE: '971', AF: '93', AG: '1', AI: '1', AL: '355', AM: '374', AO: '244', AQ: '672', AR: '54', AS: '1', AT: '43', AU: '61', AW: '297', AX: '358', AZ: '994',
  BA: '387', BB: '1', BD: '880', BE: '32', BF: '226', BG: '359', BH: '973', BI: '257', BJ: '229', BM: '1', BN: '673', BO: '591', BR: '55', BS: '1', BT: '975', BW: '267', BY: '375', BZ: '501',
  BL: '590', BQ: '599', BV: '47', CA: '1', CC: '61', CD: '243', CF: '236', CG: '242', CH: '41', CI: '225', CK: '682', CL: '56', CM: '237', CN: '86', CO: '57', CR: '506', CU: '53', CV: '238', CW: '599', CX: '61', CY: '357', CZ: '420',
  DE: '49', DJ: '253', DK: '45', DM: '1', DO: '1', DZ: '213', EC: '593', EE: '372', EG: '20', EH: '212', ER: '291', ES: '34', ET: '251', FI: '358', FJ: '679', FM: '691', FO: '298', FR: '33',
  GA: '241', GB: '44', GD: '1', GE: '995', GF: '594', GG: '44', GH: '233', GI: '350', GL: '299', GM: '220', GN: '224', GP: '590', GQ: '240', GR: '30', GS: '500', GT: '502', GU: '1', GW: '245', GY: '592', HK: '852', HM: '672', HN: '504', HR: '385', HT: '509', HU: '36',
  ID: '62', IE: '353', IL: '972', IM: '44', IN: '91', IO: '246', IQ: '964', IR: '98', IS: '354', IT: '39', JE: '44', JM: '1', JO: '962', JP: '81', KE: '254', KG: '996', KH: '855', KI: '686', KM: '269', KN: '1', KP: '850', KR: '82', KW: '965', KZ: '7',
  LA: '856', LB: '961', LC: '1', LI: '423', LK: '94', LR: '231', LS: '266', LT: '370', LU: '352', LV: '371', LY: '218', MA: '212', MC: '377', MD: '373', ME: '382', MG: '261', MH: '692', MK: '389', ML: '223', MM: '95', MN: '976', MO: '853', MP: '1', MQ: '596', MR: '222', MS: '1', MT: '356', MU: '230', MV: '960', MW: '265', MX: '52', MY: '60', MZ: '258',
  MF: '590', NA: '264', NC: '687', NE: '227', NF: '672', NG: '234', NI: '505', NL: '31', NO: '47', NP: '977', NR: '674', NU: '683', NZ: '64', OM: '968', PA: '507', PE: '51', PF: '689', PG: '675', PH: '63', PK: '92', PL: '48', PM: '508', PN: '64', PR: '1', PS: '970', PT: '351', PW: '680', PY: '595', QA: '974', RE: '262', RO: '40', RS: '381', RU: '7', RW: '250',
  SA: '966', SB: '677', SC: '248', SD: '249', SE: '46', SG: '65', SH: '290', SI: '386', SJ: '47', SK: '421', SL: '232', SM: '378', SN: '221', SO: '252', SR: '597', SS: '211', ST: '239', SV: '503', SX: '1', SY: '963', SZ: '268', TC: '1', TD: '235', TF: '262', TG: '228', TH: '66', TJ: '992', TL: '670', TM: '993', TN: '216', TO: '676', TR: '90', TT: '1', TV: '688', TW: '886', TZ: '255', UA: '380', UG: '256', UM: '1', US: '1', UY: '598', UZ: '998', VA: '39', VC: '1', VE: '58', VG: '1', VI: '1', VN: '84', VU: '678', WF: '681', WS: '685', YE: '967', ZA: '27', ZM: '260', ZW: '263',
}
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
    if (isRegister && (!countryCode || !phoneNumber)) {
      setError('Select your country and enter your phone number.')
      return
    }
    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post(`/auth/${isRegister ? 'register' : 'login'}`, {
        ...(isRegister ? { firstName, lastName, countryCode, phoneNumber: `+${countryCallingCodes[countryCode]}${phoneNumber.replace(/\D/g, '')}` } : {}),
        email,
        password,
      })
      window.localStorage.setItem('agronuvia-token', data.token)
      onAuthenticated(data.user, isRegister)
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
        <img className="dialog-logo" src="/agronuvia-mark.png" alt="" />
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
                <select autoComplete="country-name" required value={countryCode} onChange={(event) => { setCountryCode(event.target.value); setPhoneNumber('') }}>
                  <option value="" disabled>Select country</option>
                  {countries.map(({ code, name }) => <option value={code} key={code}>{name}</option>)}
                </select>
              </label>
              <label>Phone number
                <span className="phone-input-wrap">
                  {countryCode && <span className="phone-prefix" aria-label={`Country calling code +${countryCallingCodes[countryCode]}`}>+{countryCallingCodes[countryCode]}</span>}
                  <input autoComplete="tel-national" type="tel" inputMode="numeric" required disabled={!countryCode} maxLength={countryCode ? 15 - countryCallingCodes[countryCode].length : 15} value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value.replace(/\D/g, ''))} placeholder={countryCode ? 'Phone number' : 'Select country first'} />
                </span>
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
          <button className="primary dialog-submit" disabled={submitting || (isRegister && (!countryCode || !phoneNumber || !passwordRules.every(([, passed]) => passed) || password !== confirmPassword))}>
            {submitting ? <><LoaderCircle className="button-spinner" size={18} aria-hidden="true" />{isRegister ? 'Creating account...' : 'Signing in...'}</> : isRegister ? 'Create account' : 'Sign in'}
          </button>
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
