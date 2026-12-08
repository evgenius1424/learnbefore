import { lazy, Suspense } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { languageNames } from '../../books/language'
import type { Language } from '../../picker/lexicon'
import type { Level } from '../../picker/picker'
import type { Levels } from '../settings'

export default function Settings({
  languages,
  levels,
  setLevel,
  sync,
  email,
}: {
  languages: Language[]
  levels: Levels
  setLevel: (language: Language, level: Level) => void
  sync: boolean
  email: string | undefined
}) {
  return (
    <div className="narrow settings">
      <h1 className="title">Settings</h1>
      <section>
        <h2 className="settings-heading">Reading level</h2>
        {languages.map((language) => (
          <div className="settings-row" key={language}>
            <span>{languageNames[language]}</span>
            <Select items={levelChoices} value={levels[language] ?? 'comfortable'} onValueChange={(value) => value && setLevel(language, value as Level)}>
              <SelectTrigger className="level compact">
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
          </div>
        ))}
      </section>
      {sync && (
        <section>
          <h2 className="settings-heading">Sync</h2>
          <Suspense fallback={null}>
            <SyncPanel email={email} />
          </Suspense>
        </section>
      )}
    </div>
  )
}

const SyncPanel = lazy(() => import('./SyncPanel'))

const levelChoices = [
  { value: 'gettingBy', label: 'I get by' },
  { value: 'comfortable', label: 'I’m comfortable' },
  { value: 'almostFluent', label: 'Almost fluent' },
]
