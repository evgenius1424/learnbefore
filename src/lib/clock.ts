export function stamp(): number {
  last = Math.max(Date.now(), loaded() + 1)
  localStorage.setItem(clockKey, String(last))
  return last
}

export function observe(...times: (number | undefined)[]): void {
  const latest = Math.max(loaded(), ...times.map((time) => time ?? 0))
  if (latest <= last) return
  last = latest
  localStorage.setItem(clockKey, String(last))
}

function loaded(): number {
  last = Math.max(last, Number(localStorage.getItem(clockKey) ?? 0))
  return last
}

const clockKey = 'learnbefore.clock'
let last = 0
