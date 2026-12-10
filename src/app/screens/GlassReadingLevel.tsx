import type { CSSProperties } from 'react'
import { SelectContent, SelectList } from '@ui-sdk/react/select'
import { Select, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from '@/components/liquid-glass/glass-popup'
import { languageNames } from '../../books/language'
import type { Language } from '../../picker/lexicon'
import type { ComfortLevel } from '../../picker/picker'

export default function GlassReadingLevel({
  language,
  value,
  setLevel,
  options,
}: {
  language: Language
  value: ComfortLevel
  setLevel: (language: Language, level: ComfortLevel) => void
  options: { value: string; label: string }[]
}) {
  const popup = useGlassPopup({ matchWidth: true, tempo: 'quick' })
  return (
    <Select items={options} value={value} onValueChange={(next) => next && setLevel(language, next as ComfortLevel)}>
      <SelectTrigger data-glass-host="" className="glass-reading-level-trigger" aria-label={`${languageNames[language]} reading level`}>
        <GlassPopupAnchor popup={popup} />
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        data-glass-popup=""
        data-glass-skip=""
        side="bottom"
        sideOffset={12}
        align="end"
        alignItemWithTrigger={false}
        className="glass-reading-level-popup rounded-2xl"
      >
        <GlassPopupSurface popup={popup} />
        <SelectList className="glass-reading-level-list" data-glass-list="">
          {options.map((item, index) => (
            <SelectItem key={item.value} value={item.value} className="py-2.5 pl-3 text-base" style={{ '--glass-i': index } as CSSProperties}>
              {item.label}
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  )
}
