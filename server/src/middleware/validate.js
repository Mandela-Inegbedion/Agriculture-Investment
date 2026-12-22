export function validateBody(schema) {
  return (request, response, next) => {
    const result = schema.safeParse(request.body)
    if (!result.success) {
      return response.status(400).json({
        error: 'Please check the information you entered.',
        details: result.error.issues.map(({ path, message }) => ({ field: path.join('.'), message })),
      })
    }

    request.validatedBody = result.data
    return next()
  }
}
