export const STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const
export type Status = (typeof STATUSES)[number]
export const STATUS_NAME: Record<Status, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  done: 'Done',
}

export const PRIORITIES = ['high', 'normal', 'low'] as const
export type Priority = (typeof PRIORITIES)[number]
export const PRIORITY_NAME: Record<Priority, string> = { high: 'High', normal: 'Normal', low: 'Low' }

/** The columns a guest can write on a task. */
export interface TaskFields {
  title: string
  description: string
  status: Status
  priority: Priority
  due_date: string | null
  position: number
}

export interface Task extends TaskFields {
  id: string
  created_at: string
  assigneeIds: string[]
  labelIds: string[]
}

/** Everything the task form can change, including links to people and labels. */
export type TaskDraft = Omit<TaskFields, 'position'> & Pick<Task, 'assigneeIds' | 'labelIds'>

/** A team member or a label: both are a name with a color. */
export interface Tag {
  id: string
  name: string
  color: string
}
export type TagKind = 'members' | 'labels'

export interface Comment {
  id: string
  body: string
  created_at: string
}

export interface Activity {
  id: number
  kind: string
  detail: { from?: string | null; to?: string | null; name?: string | null; status?: Status }
  created_at: string
}

export interface BoardData {
  tasks: Task[]
  members: Tag[]
  labels: Tag[]
}
