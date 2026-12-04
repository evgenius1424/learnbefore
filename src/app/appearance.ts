import { useEffect } from 'react'
import { useStored } from './storage'

export type Appearance = 'automatic' | 'night' | 'day'

export const appearances: { value: Appearance; label: string }[] = [
  { value: 'automatic', label: 'Automatic' },
  { value: 'night', label: 'Night' },
  { value: 'day', label: 'Day' },
]

export function useAppearance(): [Appearance, (appearance: Appearance) => void] {
  const [appearance, setAppearance] = useStored<Appearance>('appearance', 'automatic')
  useEffect(() => {
    const light = matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const day = appearance === 'day' || (appearance === 'automatic' && light.matches)
      document.documentElement.dataset.theme = day ? 'day' : 'night'
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', day ? '#f4f1ea' : '#111517')
    }
    apply()
    light.addEventListener('change', apply)
    return () => light.removeEventListener('change', apply)
  }, [appearance])
  return [appearance, setAppearance]
}
