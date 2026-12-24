import { useState, type ReactNode } from 'react'
import type { Card, CardSense } from '../books/model'

const vowels = new Set('ɪəiɝɛæʊɑeaoɔu')
const diphthongStarts = new Set('eaoɔ')
const plainSymbols: Record<string, string> = { ɫ: 'l', ɹ: 'r', ɡ: 'g' }
const stressedVowels: Record<string, string> = { i: 'iː', u: 'uː', ɑ: 'ɑː', ɔ: 'ɔː', ɝ: 'ɜːr', ə: 'ʌ' }
const unstressedVowels: Record<string, string> = { ɝ: 'ər' }

export function Cover({ title }: { title: string }) {
  return (
    <div className="cover" style={{ background: covers[hash(title) % covers.length] }}>
      <span>{title}</span>
    </div>
  )
}

export function highlighted(example: string, card: Card): ReactNode {
  const stem = card.lemma.split(' ')[0]
  const patterns = [escaped(card.surface), escaped(card.lemma), escaped(stem.slice(0, Math.max(3, stem.length - 2))) + "[\\w'-]*"]
  for (const pattern of patterns) {
    const match = new RegExp(`\\b${pattern}`, 'i').exec(example)
    if (!match) continue
    return (
      <>
        {example.slice(0, match.index)}
        <u>{match[0]}</u>
        {example.slice(match.index + match[0].length)}
      </>
    )
  }
  return example
}

export function readable(ipa: string): string {
  let text = ''
  let stressed = false
  const symbols = [...ipa]
  for (let i = 0; i < symbols.length; i++) {
    const symbol = symbols[i]
    if (symbol === 'ˈ' || symbol === 'ˌ') stressed = true
    if (!vowels.has(symbol)) {
      text += plainSymbols[symbol] ?? symbol
      continue
    }
    if (diphthongStarts.has(symbol) && (symbols[i + 1] === 'ɪ' || symbols[i + 1] === 'ʊ')) {
      text += symbol + symbols[++i]
    } else {
      text += (stressed ? stressedVowels : unstressedVowels)[symbol] ?? symbol
    }
    stressed = false
  }
  return text.replaceAll('ːː', 'ː')
}

export function useSense(card: Card): [CardSense, CardSense[], (meaning: CardSense) => void] {
  const [choice, setChoice] = useState({ lemma: card.lemma, index: 0 })
  const meanings = [card, ...(card.also ?? [])]
  const index = choice.lemma === card.lemma ? choice.index : 0
  return [meanings[index], meanings.filter((_, i) => i !== index), (meaning) => setChoice({ lemma: card.lemma, index: meanings.indexOf(meaning) })]
}

export function OtherSenses({ others, choose, className }: { others: CardSense[]; choose: (meaning: CardSense) => void; className: string }) {
  if (others.length === 0) return null
  return (
    <div className={className}>
      {others.map((other) => (
        <button key={other.meaning} onClick={() => choose(other)}>
          <span>or</span> {other.meaning}
        </button>
      ))}
    </div>
  )
}

export function Headword({ card }: { card: Card }) {
  if (!card.article) return card.lemma
  return (
    <>
      <span className="article">{card.article} </span>
      {card.lemma}
    </>
  )
}

export function speak(card: Card) {
  if (!window.speechSynthesis) return
  const utterance = new SpeechSynthesisUtterance(card.lemma)
  utterance.lang = card.language === 'de' ? 'de-DE' : card.language === 'ru' ? 'ru-RU' : 'en-US'
  utterance.rate = 0.9
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
}

export function PlusIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function UploadIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
    </svg>
  )
}

export function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function EyeIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function SpeakerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 10v4h4l5 4V6L8 10H4zM16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" />
    </svg>
  )
}

export function DictionaryLink({ lemma, className }: { lemma: string; className: string }) {
  if (!onMac) return null
  return (
    <a className={className} href={`dict://${encodeURIComponent(lemma)}`} aria-label="Look up in Dictionary">
      <BookIcon />
    </a>
  )
}

export function ChevronIcon({ left = false }: { left?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

function BookIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 6.5C10.5 5.3 8.3 4.8 5 5v13c3.3-.2 5.5.3 7 1.5 1.5-1.2 3.7-1.7 7-1.5V5c-3.3-.2-5.5.3-7 1.5zM12 6.5v13" />
    </svg>
  )
}

const onMac = typeof navigator !== 'undefined' && /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints === 0

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function hash(text: string): number {
  let value = 0
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) >>> 0
  return value
}

const covers = [
  'linear-gradient(160deg, #2A3238 0%, #161B1E 100%)',
  'linear-gradient(160deg, #2B2A25 0%, #15140F 100%)',
  'linear-gradient(160deg, #262A33 0%, #13151A 100%)',
  'linear-gradient(160deg, #2C2826 0%, #171413 100%)',
  'linear-gradient(160deg, #23302C 0%, #121816 100%)',
]
