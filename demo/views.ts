import { VIEWS, type Spot } from '../app/src/views/names.ts'

export const shown = VIEWS.map(v => v.id)
export const isOn = (s: Spot) => !s.part || s.part === 'fan'
