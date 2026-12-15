const paths: Record<string,string> = {
  mark: 'M3 17 8 4h4L7 17zm6 3L15 4l8 8z',
  eye: 'M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
  close: 'm6 6 12 12M6 18 18 6',
  left: 'm15 6-6 6 6 6',
  right: 'm9 6 6 6-6 6',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  save: 'M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z',
  arrow: 'M5 19 19 5M6 5h13v13',
  play: 'M6 4 20 12 6 20Z',
  pause: 'M6 4h4v16H6zm8 0h4v16h-4Z'
}
export function icon(key:string) {
  const filled = ['mark','pause','play','saved'].includes(key)
  return '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round" ' +
    (filled ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="1.8"') +
    '><path d="' + paths[key === 'saved' ? 'save' : key] + '"/></svg>'
}
