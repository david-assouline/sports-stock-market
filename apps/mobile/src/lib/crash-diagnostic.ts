/** No arbitrary messages or URL query parameters in handled render reports. */
export function renderDiagnostic(error: Error): Error {
  const diagnostic = new Error('Screen rendering failed')
  diagnostic.name = 'RenderError'
  if (error.stack)
    diagnostic.stack = [
      'RenderError: Screen rendering failed',
      ...error.stack
        .split('\n')
        .slice(1)
        .filter((line) => /^\s*at\s/.test(line))
        .map((line) => line.replace(/[?&][^\s)]+/g, '')),
    ].join('\n')
  return diagnostic
}
