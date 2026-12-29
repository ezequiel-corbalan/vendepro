'use client'
import { useReducer } from 'react'
import type {
  AppraisalBlockType, AppraisalCurrency, AppraisalOperationType, AppraisalRentalData, BlockOverrides,
} from '../renderer/types'
import type { ComparableRowData } from '../shared/crm-comparables'

export interface CustomBlock {
  type: AppraisalBlockType
  data: Record<string, unknown>
}

export type WizardStep = 1 | 2 | 3 | 4 | 5 | 6

export interface WizardState {
  step: WizardStep
  /** Venta o alquiler. Se elige al empezar y no cambia después de creada. */
  operation_type: AppraisalOperationType
  /** Moneda de los valores. Venta: USD. Alquiler: pesos salvo que se cambie. */
  currency: AppraisalCurrency
  /** Datos propios de una tasación de alquiler. En venta queda vacío. */
  rental: AppraisalRentalData
  /** "Preparada para" (portada del informe de alquiler). */
  contact_name: string | null
  template_id: string | null
  property_id: string | null
  property: {
    address: string
    neighborhood?: string
    city?: string
    property_type?: string
    covered_area?: number | null
    total_area?: number | null
    semi_area?: number | null
    weighted_area?: number | null
  }
  lead_id: string | null
  details: {
    strengths?: string | null
    weaknesses?: string | null
    opportunities?: string | null
    threats?: string | null
    suggested_price?: number | null
    test_price?: number | null
    expected_close_price?: number | null
    usd_per_m2?: number | null
  }
  comparables: ComparableRowData[]
  blockOverrides: BlockOverrides
  /** El asesor escribió su propio USD/m²: la cuenta automática no lo pisa. */
  usd_per_m2_manual?: boolean
  /**
   * Lo cargado en la otra operación. Venta y alquiler no comparten comparables,
   * precios, moneda ni plantilla: al cambiar se guardan acá y vuelven al volver.
   */
  byOperation?: Partial<Record<AppraisalOperationType, OperationSlice>>
  /**
   * Bloques elegidos por el usuario cuando arranca "desde cero" (sin template).
   * Cuando hay `template_id` se ignoran.
   */
  customBlocks: CustomBlock[]
  publish: { generate_public_slug: boolean }
}

const PRICE_KEYS = ['suggested_price', 'test_price', 'expected_close_price', 'usd_per_m2'] as const
type Prices = Pick<WizardState['details'], (typeof PRICE_KEYS)[number]>

/** Lo que es propio de una operación (y no de la propiedad). */
export interface OperationSlice {
  currency: AppraisalCurrency
  template_id: string | null
  blockOverrides: BlockOverrides
  comparables: ComparableRowData[]
  prices: Prices
  usd_per_m2_manual: boolean
}

const pricesOf = (d: WizardState['details']): Prices => ({
  suggested_price: d.suggested_price ?? null, test_price: d.test_price ?? null,
  expected_close_price: d.expected_close_price ?? null, usd_per_m2: d.usd_per_m2 ?? null,
})
const emptySlice = (op: AppraisalOperationType): OperationSlice => ({
  currency: op === 'alquiler' ? 'ARS' : 'USD', template_id: null, blockOverrides: {}, comparables: [],
  prices: { suggested_price: null, test_price: null, expected_close_price: null, usd_per_m2: null },
  usd_per_m2_manual: false,
})

/** Datos que el sistema ya tiene (plantilla, propiedad del CRM, ficha del propietario). */
export interface AutofillData {
  property?: Partial<WizardState['property']>
  rental?: Partial<AppraisalRentalData>
  contact_name?: string | null
}

const isEmpty = (v: unknown) => v === null || v === undefined || v === ''
/** Suma `extra` a `base`: sólo completa lo vacío, salvo que se pida pisar. Nunca borra. */
function mergeKnown<T extends object>(base: T, extra: Partial<T> | undefined, overwrite: boolean): T {
  const next = { ...base }
  for (const [k, v] of Object.entries(extra ?? {})) {
    if (!isEmpty(v) && (overwrite || isEmpty((base as any)[k]))) (next as any)[k] = v
  }
  return next
}

type Action =
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'goto'; step: WizardStep }
  | { type: 'set_template'; id: string | null }
  | { type: 'set_operation'; operation: AppraisalOperationType }
  | { type: 'set_currency'; currency: AppraisalCurrency }
  | { type: 'patch_rental'; patch: Partial<AppraisalRentalData> }
  | { type: 'set_contact_name'; name: string | null }
  | { type: 'autofill'; fill: AutofillData; overwrite?: boolean }
  | { type: 'patch_property'; patch: Partial<WizardState['property']> }
  | { type: 'set_property_id'; id: string | null }
  | { type: 'set_lead'; id: string | null }
  | { type: 'patch_details'; patch: Partial<WizardState['details']> }
  | { type: 'add_comparable'; comparable: WizardState['comparables'][number] }
  | { type: 'patch_comparable'; index: number; patch: Partial<WizardState['comparables'][number]> }
  | { type: 'remove_comparable'; index: number }
  | { type: 'move_comparable'; index: number; delta: -1 | 1 }
  | { type: 'patch_block_override'; blockId: string; patch: Record<string, unknown> }
  | { type: 'toggle_custom_block'; blockType: AppraisalBlockType }
  | { type: 'patch_custom_block'; blockType: AppraisalBlockType; patch: Record<string, unknown> }
  | { type: 'toggle_public_slug' }

export const initialState: WizardState = {
  step: 1,
  operation_type: 'venta',
  currency: 'USD',
  rental: {},
  contact_name: null,
  template_id: null,
  property_id: null,
  lead_id: null,
  property: { address: '' },
  details: {},
  comparables: [],
  blockOverrides: {},
  customBlocks: [],
  publish: { generate_public_slug: true },
}

export function wizardReducer(state: WizardState, action: Action): WizardState {
  switch (action.type) {
    case 'goto':
      return { ...state, step: action.step }
    case 'next':
      return { ...state, step: Math.min(6, state.step + 1) as WizardStep }
    case 'back':
      return { ...state, step: Math.max(1, state.step - 1) as WizardStep }
    case 'set_template':
      // Clear overrides — block ids change with template.
      // Limpiamos también customBlocks: si se elige un template, los bloques
      // del modo "desde cero" no tienen sentido.
      return { ...state, template_id: action.id, blockOverrides: {}, customBlocks: action.id ? [] : state.customBlocks }
    case 'set_operation': {
      // Comparables, precios, moneda y plantilla son de UNA operación: un precio
      // de venta en dólares no es un alquiler en pesos. Lo de la operación que
      // se deja se guarda aparte y se recupera al volver; la otra arranca con
      // lo suyo (vacía la primera vez). La propiedad y el FODA se comparten.
      if (action.operation === state.operation_type) return state
      const leaving: OperationSlice = {
        currency: state.currency, template_id: state.template_id, blockOverrides: state.blockOverrides,
        comparables: state.comparables, prices: pricesOf(state.details), usd_per_m2_manual: state.usd_per_m2_manual === true,
      }
      const entering = state.byOperation?.[action.operation] ?? emptySlice(action.operation)
      return {
        ...state,
        operation_type: action.operation,
        currency: entering.currency,
        template_id: entering.template_id,
        blockOverrides: entering.blockOverrides,
        comparables: entering.comparables,
        details: { ...state.details, ...entering.prices },
        usd_per_m2_manual: entering.usd_per_m2_manual,
        byOperation: { ...state.byOperation, [state.operation_type]: leaving },
      }
    }
    case 'set_currency':
      return { ...state, currency: action.currency }
    case 'patch_rental':
      return { ...state, rental: { ...state.rental, ...action.patch } }
    case 'set_contact_name':
      return { ...state, contact_name: action.name }
    case 'autofill': {
      const overwrite = action.overwrite === true
      return {
        ...state,
        property: mergeKnown(state.property, action.fill.property, overwrite),
        rental: mergeKnown(state.rental, action.fill.rental, overwrite),
        contact_name: state.contact_name || action.fill.contact_name || null,
      }
    }
    case 'patch_property':
      return { ...state, property: { ...state.property, ...action.patch } }
    case 'set_property_id':
      return { ...state, property_id: action.id }
    case 'set_lead':
      return { ...state, lead_id: action.id }
    case 'patch_details': {
      // USD/m² cambiado solo (sin tocar el precio) = lo escribió el asesor.
      // Si lo vacía, vuelve a calcularse.
      const typed = 'usd_per_m2' in action.patch && !('suggested_price' in action.patch)
      return {
        ...state,
        details: { ...state.details, ...action.patch },
        usd_per_m2_manual: typed ? action.patch.usd_per_m2 != null : 'usd_per_m2' in action.patch ? false : state.usd_per_m2_manual,
      }
    }
    case 'add_comparable':
      return { ...state, comparables: [...state.comparables, action.comparable] }
    case 'patch_comparable':
      return {
        ...state,
        comparables: state.comparables.map((c, i) => i === action.index ? { ...c, ...action.patch } : c),
      }
    case 'remove_comparable':
      return { ...state, comparables: state.comparables.filter((_, i) => i !== action.index) }
    case 'move_comparable': {
      const target = action.index + action.delta
      if (action.index < 0 || action.index >= state.comparables.length) return state
      if (target < 0 || target >= state.comparables.length) return state
      const next = [...state.comparables]
      const tmp = next[action.index]
      next[action.index] = next[target]
      next[target] = tmp
      return { ...state, comparables: next }
    }
    case 'patch_block_override': {
      const prev = state.blockOverrides[action.blockId] ?? {}
      return {
        ...state,
        blockOverrides: {
          ...state.blockOverrides,
          [action.blockId]: { ...prev, ...action.patch },
        },
      }
    }
    case 'toggle_custom_block': {
      const exists = state.customBlocks.some(b => b.type === action.blockType)
      if (exists) {
        return {
          ...state,
          customBlocks: state.customBlocks.filter(b => b.type !== action.blockType),
        }
      }
      return {
        ...state,
        customBlocks: [...state.customBlocks, { type: action.blockType, data: {} }],
      }
    }
    case 'patch_custom_block': {
      return {
        ...state,
        customBlocks: state.customBlocks.map(b =>
          b.type === action.blockType ? { ...b, data: { ...b.data, ...action.patch } } : b,
        ),
      }
    }
    case 'toggle_public_slug':
      return { ...state, publish: { generate_public_slug: !state.publish.generate_public_slug } }
    default:
      return state
  }
}

export function useWizardForm(init?: Partial<WizardState>) {
  return useReducer(wizardReducer, { ...initialState, ...init })
}

export function canAdvance(state: WizardState): boolean {
  if (state.step === 2) return state.property.address.trim().length > 0
  return true
}
