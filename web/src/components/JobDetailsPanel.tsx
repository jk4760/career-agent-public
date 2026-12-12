import { useEffect, useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { FeedbackDialog, feedbackActionLabels } from '@/components/FeedbackDialog'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import type { FeedbackAction, JobWithStatus } from '@/types'

interface Props {
  job: JobWithStatus
  initialAction?: FeedbackAction | null
  onFeedback: (jobId: string, action: FeedbackAction, reason: string | null, comment: string) => Promise<void>
  onClose: () => void
}

export function JobDetailsPanel({ job, initialAction = null, onFeedback, onClose }: Props) {
  const [pendingAction, setPendingAction] = useState<FeedbackAction | null>(initialAction)
  useEffect(() => setPendingAction(initialAction), [job.id, initialAction])
  return (
    <aside className="sticky top-20 flex max-h-[calc(100vh-7rem)] flex-col self-start rounded-lg border bg-card" aria-label="岗位详情">
      <header className="flex items-start justify-between gap-3 border-b p-4">
        <div><h2 className="text-base font-semibold leading-snug">{job.title}</h2><p className="mt-1 text-xs text-muted-foreground">{job.company}</p></div>
        <Button variant="ghost" size="icon-sm" aria-label="关闭详情" onClick={onClose}><X /></Button>
      </header>
      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-wrap items-center gap-2"><StatusBadge status={job.status} /><span className="text-xs text-muted-foreground">匹配 {job.score.final} · {job.location ?? '地点未知'}</span></div>
        {job.score.llmHighlight && <p className="mt-4 text-sm text-muted-foreground">看点：{job.score.llmHighlight}</p>}
        <p className="mt-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">{job.description ?? '（无描述）'}</p>
        {job.feedbackEvents.length > 0 && <div className="mt-4 rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">{job.feedbackEvents.map((event) => <div key={event.id}>{event.createdAt.slice(0, 10)} 标记为「{feedbackActionLabels[event.action]}」{event.reason ? `（${event.reason}）` : ''}{event.comment ? `：${event.comment}` : ''}</div>)}</div>}
        <p className="mt-3 text-xs text-muted-foreground tabular-nums">最终分 {job.score.final} = {job.score.usedFallback ? `规则分 ${job.score.rule}（LLM 未评分）` : `LLM 分 ${job.score.llm}`}{job.score.feedback.total !== 0 && ` ${job.score.feedback.total > 0 ? '+' : ''}${job.score.feedback.total} 反馈调整`}</p>
        <Button className="mt-4" variant="outline" size="sm" render={<a href={job.sourceUrl} target="_blank" rel="noreferrer" />}><ExternalLink />投递链接</Button>
      </div>
      <footer className="flex flex-wrap gap-2 border-t p-3">
        <Button size="sm" variant="outline" onClick={() => setPendingAction('interested')}>感兴趣</Button>
        <Button size="sm" variant="outline" onClick={() => setPendingAction('pass')}>不合适</Button>
        <Button size="sm" variant="outline" onClick={() => setPendingAction('applied')}>已投递</Button>
      </footer>
      {pendingAction && <FeedbackDialog open action={pendingAction} jobTitle={`${job.company} · ${job.title}`} onOpenChange={(open) => { if (!open) setPendingAction(null) }} onConfirm={(reason, comment) => onFeedback(job.id, pendingAction, reason, comment)} />}
    </aside>
  )
}
