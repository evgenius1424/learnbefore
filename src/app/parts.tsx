import type { ReactNode } from 'react'
import type { Card } from '../books/model'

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
  return ipa.replaceAll('ɫ', 'l').replaceAll('ɹ', 'r').replaceAll('ɡ', 'g')
}

export function speak(text: string) {
  if (!window.speechSynthesis) return
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'en-US'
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

export function SpeakerIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M4 10v4h4l5 4V6L8 10H4zM16 9a4 4 0 010 6M18.5 6.5a7.5 7.5 0 010 11" />
    </svg>
  )
}

export function ChevronIcon({ left = false }: { left?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  )
}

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
