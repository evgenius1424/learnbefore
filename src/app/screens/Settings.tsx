import { lazy, Suspense } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { languageNames } from '../../books/language'
import type { Language } from '../../picker/lexicon'
import type { ComfortLevel } from '../../picker/picker'
import type { ComfortLevels } from '../settings'
import SyncPanel from './SyncPanel'

const GlassReadingLevel = lazy(() => import('./GlassReadingLevel'))

export default function Settings({
  languages,
  levels,
  setLevel,
  sync,
  email,
}: {
  languages: Language[]
  levels: ComfortLevels
  setLevel: (language: Language, level: ComfortLevel) => void
  sync: boolean
  email: string | undefined
}) {
  const glass = new URLSearchParams(window.location.search).get('glass') === '1'
  return (
    <div className="narrow settings">
      <h1 className="title">Settings</h1>
      <section>
        <h2 className="settings-heading">Reading level</h2>
        {languages.map((language) => (
          <div className="settings-row" key={language}>
            <span>{languageNames[language]}</span>
            {glass ? (
              <Suspense fallback={<ReadingLevel language={language} value={levels[language] ?? 'comfortable'} setLevel={setLevel} />}>
                <GlassReadingLevel language={language} value={levels[language] ?? 'comfortable'} setLevel={setLevel} options={levelChoices} />
              </Suspense>
            ) : (
              <ReadingLevel language={language} value={levels[language] ?? 'comfortable'} setLevel={setLevel} />
            )}
          </div>
        ))}
      </section>
      {sync && (
        <section>
          <h2 className="settings-heading">Sync</h2>
          <SyncPanel email={email} />
        </section>
      )}
    </div>
  )
}

function ReadingLevel({
  language,
  value,
  setLevel,
}: {
  language: Language
  value: ComfortLevel
  setLevel: (language: Language, level: ComfortLevel) => void
}) {
  return (
    <Select items={levelChoices} value={value} onValueChange={(next) => next && setLevel(language, next as ComfortLevel)}>
      <SelectTrigger className="level compact" aria-label={`${languageNames[language]} reading level`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="rounded-2xl p-1.5">
        {levelChoices.map((item) => (
          <SelectItem key={item.value} value={item.value} className="py-2.5 pl-3 text-base">
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

const levelChoices = [
  { value: 'gettingBy', label: 'I get by' },
  { value: 'comfortable', label: 'I’m comfortable' },
  { value: 'almostFluent', label: 'Almost fluent' },
]
