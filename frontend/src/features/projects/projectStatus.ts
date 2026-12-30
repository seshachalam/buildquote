export function isProjectClosed(status: string): boolean {
  return ['COMPLETED', 'REJECTED', 'ARCHIVED'].includes(status)
}

export function canArchiveProject(status: string): boolean {
  return ['COMPLETED', 'REJECTED'].includes(status)
}
