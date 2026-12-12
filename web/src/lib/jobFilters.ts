import type { JobStatus, JobWithStatus } from '@/types'

export type JobsTab = 'recommended' | Exclude<JobStatus, 'new'>
export type TimeRange = 'all' | '7' | '30' | '90'

export function belongsToTab(job: JobWithStatus, tab: JobsTab, heldFrom?: Map<string, JobsTab>) {
  const held = heldFrom?.get(job.id)
  if (held) return held === tab
  return tab === 'recommended' ? job.status === 'new' : job.status === tab
}

export function filterJobs(jobs: JobWithStatus[], filters: { query: string; city: string; range: TimeRange }, now = new Date()) {
  const query = filters.query.trim().toLowerCase()
  return jobs.filter((job) => {
    if (query && !`${job.title} ${job.company}`.toLowerCase().includes(query)) return false
    if (filters.city !== 'all' && job.location !== filters.city) return false
    if (filters.range !== 'all') {
      const age = now.getTime() - Date.parse(job.collectedAt)
      if (age > Number(filters.range) * 86400000) return false
    }
    return true
  })
}
