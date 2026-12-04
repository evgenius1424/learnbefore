export function isRtf(start: string): boolean {
  return start.startsWith('{\\rtf')
}

export function rtfText(source: string): string {
  let text = ''
  let depth = 0
  const skipped: number[] = []
  let i = 0
  const skipping = () => skipped.length > 0 && depth >= skipped[skipped.length - 1]
  while (i < source.length) {
    const c = source[i]
    if (c === '{') {
      depth++
      i++
      if (
        source.startsWith('\\*', i) ||
        /^\\(fonttbl|colortbl|stylesheet|info|pict|header|footer|footnote|listtable|listoverridetable|rsidtbl|generator|xmlnstbl)\b/.test(
          source.slice(i, i + 20),
        )
      ) {
        skipped.push(depth)
      }
    } else if (c === '}') {
      if (skipped.length && skipped[skipped.length - 1] === depth) skipped.pop()
      depth--
      i++
    } else if (c === '\\') {
      const next = source[i + 1]
      if (next === '\n' || next === '\r') {
        if (!skipping()) text += '\n'
        i += 2
      } else if (next === '\\' || next === '{' || next === '}') {
        if (!skipping()) text += next
        i += 2
      } else if (next === "'") {
        if (!skipping()) text += new TextDecoder('windows-1252').decode(Uint8Array.of(parseInt(source.slice(i + 2, i + 4), 16)))
        i += 4
      } else {
        const match = /^\\([a-z]+)(-?\d+)? ?/i.exec(source.slice(i, i + 40))
        if (!match) {
          i += 2
          continue
        }
        i += match[0].length
        const word = match[1]
        if (skipping()) continue
        if (word === 'par' || word === 'line' || word === 'sect' || word === 'page') text += '\n'
        else if (word === 'tab') text += ' '
        else if (word === 'u' && match[2]) {
          text += String.fromCharCode((Number(match[2]) + 65536) % 65536)
          if (source[i] === '?') i++
        } else if (word === 'emdash') text += '—'
        else if (word === 'endash') text += '–'
        else if (word === 'lquote') text += '‘'
        else if (word === 'rquote') text += '’'
        else if (word === 'ldblquote') text += '“'
        else if (word === 'rdblquote') text += '”'
      }
    } else {
      if (!skipping() && c !== '\r' && c !== '\n') text += c
      i++
    }
  }
  return text
}
