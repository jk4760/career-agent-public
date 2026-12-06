import { API_BASE } from '@/lib/apiRepository'
import type { Inspiration } from '@/types'

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init)
  const body = await response.json().catch(() => null)
  if (!response.ok) {
    const error = new Error(body?.error ?? `请求失败（${response.status}）`) as Error & { status?: number; current?: Inspiration }
    error.status = response.status
    error.current = body?.current
    throw error
  }
  return body as Promise<T>
}

export function listInspirations(): Promise<Inspiration[]> {
  return request('/inspirations')
}

export function saveInspiration(input: {
  id: string
  title: string
  content: Record<string, unknown>
  expectedVersion?: number
}): Promise<Inspiration> {
  return request('/inspirations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  })
}

export function deleteInspiration(id: string): Promise<{ ok: boolean }> {
  return request(`/inspirations/${id}`, { method: 'DELETE' })
}
