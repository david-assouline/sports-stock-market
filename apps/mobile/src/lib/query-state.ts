export interface ReadState<T> {
  key: string
  request: number
  data?: T
  error: string | null
  pending: boolean
}

export type ReadAction<T> =
  | { type: 'start'; key: string; request: number }
  | { type: 'success'; key: string; request: number; data: T }
  | { type: 'failure'; key: string; request: number; error: string }
  | { type: 'cancel'; request: number }

export function readReducer<T>(
  state: ReadState<T> | undefined,
  action: ReadAction<T>
): ReadState<T> | undefined {
  if (action.type === 'start')
    return {
      key: action.key,
      request: action.request,
      data: state?.key === action.key ? state.data : undefined,
      error: null,
      pending: true,
    }
  if (!state || state.request !== action.request) return state
  if (action.type === 'cancel') return { ...state, pending: false }
  if (!state.pending || state.key !== action.key) return state
  if (action.type === 'success')
    return { ...state, data: action.data, error: null, pending: false }
  return { ...state, error: action.error, pending: false }
}

/** Reads may time out; never use this for mutations with an unknown outcome. */
export async function boundedRead<T>(
  fetcher: () => Promise<T>,
  timeoutMs = 15_000
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      Promise.resolve().then(fetcher),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error('Connection timed out. Try again.')),
          timeoutMs
        )
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
