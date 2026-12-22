import jwt from 'jsonwebtoken'

export function requireAuth(request, response, next) {
  const [scheme, token] = (request.headers.authorization || '').split(' ')
  if (scheme !== 'Bearer' || !token) {
    return response.status(401).json({ error: 'Sign in to continue.' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    request.user = { id: payload.sub, role: payload.role }
    return next()
  } catch {
    return response.status(401).json({ error: 'Your session has expired. Please sign in again.' })
  }
}

export function requireAdmin(request, response, next) {
  if (request.user?.role !== 'ADMIN') {
    return response.status(403).json({ error: 'Administrator access is required.' })
  }
  return next()
}
