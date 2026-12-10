import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { languageNames } from '../../books/language'
import type { Language } from '../../picker/lexicon'
import type { ComfortLevel } from '../../picker/picker'
import type { ComfortLevels } from '../settings'
import SyncPanel from './SyncPanel'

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
  return (
    <div className="narrow settings">
      <h1 className="title">Settings</h1>
      <section>
        <h2 className="settings-heading">Reading level</h2>
        {languages.map((language) => (
          <div className="settings-row" key={language}>
            <span>{languageNames[language]}</span>
            <Select
              items={levelChoices}
              value={levels[language] ?? 'comfortable'}
              onValueChange={(value) => value && setLevel(language, value as ComfortLevel)}
            >
              <SelectTrigger className="level compact" aria-label={`${languageNames[language]} reading level`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl p-1.5">
                {levelChoices.map((item) => (
                  <SelectItem key={item.value} value={item.value} showIndicator={false} className="py-2.5 pl-3 text-base">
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
          <SyncPanel email={email} />
        </section>
      )}
    </div>
  )
}

const levelChoices = [
  { value: 'gettingBy', label: 'I get by' },
  { value: 'comfortable', label: 'I’m comfortable' },
  { value: 'almostFluent', label: 'Almost fluent' },
]
