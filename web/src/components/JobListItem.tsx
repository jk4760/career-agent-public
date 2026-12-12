import { StatusBadge } from '@/components/StatusBadge'
import { cn } from '@/lib/utils'
import type { JobWithStatus } from '@/types'

export function JobListItem({ job, selected, dimmed, onSelect }: { job: JobWithStatus; selected: boolean; dimmed: boolean; onSelect: () => void }) {
  return (
    <button type="button" aria-label={`查看岗位：${job.title}`} onClick={onSelect} className={cn('w-full border-b px-4 py-4 text-left transition-colors last:border-0 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring', selected && 'bg-accent/70', dimmed && 'opacity-55')}>
      <span className="flex items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold leading-snug">{job.title}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{job.company}{job.location ? ` · ${job.location}` : ''}</span>
        </span>
        <StatusBadge status={job.status} />
      </span>
      <span className="mt-2 block text-xs text-muted-foreground tabular-nums">匹配 {job.score.final} · {job.salaryMin != null && job.salaryMax != null ? `${Math.round(job.salaryMin / 1000)}k–${Math.round(job.salaryMax / 1000)}k` : '薪资面议'} · {job.collectedAt.slice(0, 10)}</span>
    </button>
  )
}
