import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

export function useStored<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    const stored = localStorage.getItem(prefix + key)
    return stored === null ? initial : (JSON.parse(stored) as T)
  })
  useEffect(() => localStorage.setItem(prefix + key, JSON.stringify(value)), [key, value])
  return [value, setValue]
}

const prefix = 'learnbefore.'
