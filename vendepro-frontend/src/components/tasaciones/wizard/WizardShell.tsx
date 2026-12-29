'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useWizardForm, canAdvance, type WizardStep } from './use-wizard-form'
import { StepTemplate } from './steps/StepTemplate'
import { StepProperty } from './steps/StepProperty'
import { StepVariableBlocks } from './steps/StepVariableBlocks'
import { StepDetails } from './steps/StepDetails'
import { StepCompetencia } from './steps/StepCompetencia'
import { StepReview } from './steps/StepReview'
import { RentalPropertyFields, RENTAL_SURFACE_WEIGHTS } from './rental/RentalPropertyFields'
import { RentalValueFields } from './rental/RentalValueFields'
import { RentalComparables } from './rental/RentalComparables'
import { useAppraisalAutofill } from './rental/use-rental-autofill'
import { ExpressForm } from './express/ExpressForm'
import { SalePricing } from './express/SalePricing'
import { SwotDraft } from './express/SwotDraft'
import { rememberTemplate } from './express/TemplateSelect'
import { CrmSuggestions } from '../shared/CrmSuggestions'
import { ListingIntake } from '../shared/ListingIntake'
import { comparableArea, patchWithUsdPerM2 } from '@/lib/sale-appraisal-math'
import { autoUsdPerM2, hasSurfaceErrors } from '@/lib/appraisal-validation'
import { expressChecks } from './express/express-checks'
import { useOrgHasLogo, useOrgSurfaceWeights } from '@/lib/use-surface-weights'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { neighborhoodFromBlocks } from '../renderer/blocks/rental/RentalMetricsBlock'
import { Alert } from '@/components/ui/Alert'
import type { RentalTextInput } from '@/lib/rental-appraisal-texts'
import { createAppraisal, updateAppraisal, publishAppraisal, syncTemplate, addComparable, deleteComparable, patchBlockOverride } from '../shared/api'
import { APPRAISAL_BLOCK_TYPES, type AppraisalBlockType } from '../renderer/types'
import { useToast } from '@/components/ui/Toast'
import { StepIndicator } from '@/components/ui/StepIndicator'
import { PageHeader } from '@/components/ui/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Input'
import ImageUpload from '@/components/landings/ImageUpload'
import { SaleZoneFields } from '../editor/block-forms/SaleReportForms'
import type { WizardState } from './use-wizard-form'

interface Props {
  initialTemplateId?: string | null
  initialLeadId?: string | null
  initialPropertyId?: string | null
  /** Modo edición: ID de la tasación existente. */
  existingAppraisalId?: string
  /** IDs de los comparables existentes — se borran y recrean al guardar. */
  existingComparableIds?: string[]
  /** Estado inicial pre-cargado desde la tasación existente. */
  initialData?: Partial<WizardState>
}

const STEP_LABELS = ['Template', 'Propiedad', 'Bloques', 'FODA + Precios', 'Comparables', 'Revisar']
// En alquiler los avisos van antes que el valor (el valor se decide mirándolos)
// y los bloques quedan al final: la plantilla ya los trae completos.
const RENTAL_STEP_LABELS = ['Operación', 'Propiedad', 'Avisos', 'Valor', 'Ajustes', 'Revisar']
const TOTAL_STEPS = STEP_LABELS.length

export function WizardShell({ initialTemplateId, initialLeadId, initialPropertyId, existingAppraisalId, existingComparableIds = [], initialData }: Props) {
  const isEditMode = !!existingAppraisalId
  const [state, dispatch] = useWizardForm(
    initialData ?? {
      template_id: initialTemplateId ?? null,
      lead_id: initialLeadId ?? null,
      property_id: initialPropertyId ?? null,
      step: initialTemplateId ? 2 : 1,
    }
  )
  const [publishing, setPublishing] = useState(false)
  // Una tasación nueva arranca con todo en una pantalla; el paso a paso queda a
  // un clic y comparte lo cargado. Al editar una guardada se usa el de siempre.
  const [mode, setMode] = useState<'express' | 'steps'>(isEditMode ? 'steps' : 'express')
  const [notes, setNotes] = useState('')
  const weights = useOrgSurfaceWeights()
  const orgHasLogo = useOrgHasLogo()
  const router = useRouter()
  const { toast } = useToast()
  const isRental = state.operation_type === 'alquiler'

  const autofill = useAppraisalAutofill({
    isRental,
    isEditMode,
    state,
    onFill: (fill, overwrite) => dispatch({ type: 'autofill', fill, overwrite }),
    onPatchOverride: (blockId, patch) => dispatch({ type: 'patch_block_override', blockId, patch }),
  })
  const filledFrom = [
    autofill.sources.property ? 'la propiedad del CRM' : null,
    autofill.sources.ficha ? 'la ficha del lead' : null,
  ].filter(Boolean).join(' y ')
  // Los mismos datos con los que el informe arma sus textos automáticos.
  const textInput: RentalTextInput = {
    currency: state.currency, property_address: state.property.address, property_type: state.property.property_type,
    covered_area: state.property.covered_area, strengths: state.details.strengths, weaknesses: state.details.weaknesses,
    suggested: state.details.suggested_price, test: state.details.test_price, trial_days: state.rental.trial_days,
    bathrooms: state.rental.bathrooms, comparables: state.comparables,
    neighborhood: neighborhoodFromBlocks(autofill.blocks, state.blockOverrides, state.property.neighborhood),
    date: state.rental.appraisal_date ?? new Date().toISOString(),
  }

  // Lo que una tasación de alquiler manda además de lo común. En venta va
  // vacío: el pedido al backend queda idéntico al de siempre.
  const rentalPayload = () => isRental
    ? {
        currency: state.currency,
        contact_name: state.contact_name,
        rental: { ...state.rental, surface_weights: state.rental.surface_weights ?? RENTAL_SURFACE_WEIGHTS },
      }
    : {}

  // Permite saltar a cualquier etapa desde el stepper. Hacia atrás siempre se
  // puede; hacia adelante exige la dirección (único campo obligatorio, igual
  // que canAdvance en el paso 2).
  const goToStep = (n: WizardStep) => {
    if (n === state.step) return
    if (n > state.step && !state.property.address.trim()) {
      toast('Completá la dirección antes de avanzar', 'error')
      dispatch({ type: 'goto', step: 2 })
      return
    }
    dispatch({ type: 'goto', step: n })
  }

  const buildCustomSnapshot = () => {
    if (!state.template_id && state.customBlocks.length > 0) {
      const orderOf = (t: AppraisalBlockType) => APPRAISAL_BLOCK_TYPES.indexOf(t)
      const sorted = [...state.customBlocks].sort((a, b) => orderOf(a.type) - orderOf(b.type))
      return sorted.map((b, i) => ({
        id: `custom-${b.type}`,
        type: b.type,
        binding_mode: 'tasacion',
        include_in_pdf: true,
        sort_order: i,
        data: b.data,
      }))
    }
    return null
  }

  const saveOverrides = async (appraisalId: string) => {
    const overrideEntries = Object.entries(state.blockOverrides).filter(
      ([, patch]) => patch && Object.keys(patch).length > 0,
    )
    if (overrideEntries.length > 0) {
      await Promise.all(
        overrideEntries.map(([blockId, patch]) => patchBlockOverride(appraisalId, blockId, patch)),
      )
    }
  }

  const handleSaveEdit = async () => {
    setPublishing(true)
    if (!state.property.address.trim()) {
      toast('La dirección es obligatoria', 'error')
      dispatch({ type: 'goto', step: 2 })
      setPublishing(false)
      return
    }
    try {
      const { address, ...restProperty } = state.property
      const customSnapshot = buildCustomSnapshot()
      await updateAppraisal(existingAppraisalId!, {
        template_id: state.template_id,
        ...(customSnapshot ? { template_snapshot_json: customSnapshot } : {}),
        property_address: address,
        ...restProperty,
        lead_id: state.lead_id,
        ...state.details,
        ...rentalPayload(),
      })
      if (state.template_id) {
        await syncTemplate(existingAppraisalId!)
      }
      if (existingComparableIds.length > 0) {
        await Promise.all(existingComparableIds.map(cid => deleteComparable(cid)))
      }
      for (let i = 0; i < state.comparables.length; i++) {
        await addComparable({ ...state.comparables[i], sort_order: i, appraisal_id: existingAppraisalId! })
      }
      await saveOverrides(existingAppraisalId!)
      router.push(`/tasaciones/${existingAppraisalId}/editar`)
    } catch (e: any) {
      toast(e?.message ?? 'Error al guardar', 'error')
      setPublishing(false)
    }
  }

  const handlePublish = async (publishPublic: boolean) => {
    setPublishing(true)
    if (!state.property.address.trim()) {
      toast('La dirección es obligatoria', 'error')
      dispatch({ type: 'goto', step: 2 })
      setPublishing(false)
      return
    }
    let appraisalId: string | null = null
    try {
      const { address, ...restProperty } = state.property
      const customSnapshot = buildCustomSnapshot()
      const { id } = await createAppraisal({
        template_id: state.template_id,
        ...(customSnapshot ? { template_snapshot_json: customSnapshot } : {}),
        property_id: state.property_id,
        property_address: address,
        ...restProperty,
        lead_id: state.lead_id,
        ...state.details,
        ...(isRental ? { operation_type: 'alquiler' } : {}),
        ...rentalPayload(),
      })
      appraisalId = id
      for (let i = 0; i < state.comparables.length; i++) {
        const { crm_ref: _ref, ...row } = state.comparables[i]
        await addComparable({ ...row, sort_order: i, appraisal_id: id })
      }
      await saveOverrides(id)
      rememberTemplate(state.operation_type, state.template_id)
      if (publishPublic) await publishAppraisal(id)
      router.push(`/tasaciones/${id}/editar?welcome=1`)
    } catch (e: any) {
      const msg = e?.message ?? 'Error al publicar'
      if (appraisalId) {
        toast('Tasación creada pero algo falló — continuá desde el editor', 'error')
        router.push(`/tasaciones/${appraisalId}/editar?partial=1`)
      } else {
        toast(msg, 'error')
        setPublishing(false)
      }
    }
  }

  // Al crear una venta el USD/m² se calcula solo; al editar una guardada, no.
  const autoPerM2 = !isRental && !isEditMode
  type Row = WizardState['comparables'][number]
  const onAddComparable = (c: Row) => {
    // Ya tildada y además pegada como link: se suma una sola vez.
    if (c.crm_ref && state.comparables.some((x) => x.crm_ref === c.crm_ref)) return
    dispatch({ type: 'add_comparable', comparable: autoPerM2 ? { ...c, ...patchWithUsdPerM2(c, {}, weights) } : c })
  }
  const onPatchComparable = (index: number, patch: Partial<Row>) => dispatch({
    type: 'patch_comparable',
    index,
    patch: autoPerM2 ? patchWithUsdPerM2(state.comparables[index], patch, weights) : patch,
  })
  const onRemoveComparable = (index: number) => dispatch({ type: 'remove_comparable', index })
  const onMoveComparable = (index: number, delta: -1 | 1) => dispatch({ type: 'move_comparable', index, delta })
  const onPatchDetails = (patch: Partial<WizardState['details']>) => dispatch({ type: 'patch_details', patch })

  // USD/m² = precio sugerido / metros de la propiedad. Sigue a los DOS: antes
  // sólo se recalculaba al tocar el precio, así que al cambiar los metros
  // quedaba un valor viejo que además pasaba por "escrito a mano". Con un dato
  // que no vale (negativo, metros que no cierran) queda vacío. El que escribió
  // el asesor no se toca.
  const saleArea = hasSurfaceErrors(state.property) ? null : comparableArea(state.property, weights)
  const perM2 = autoUsdPerM2(state.details.suggested_price, saleArea)
  const followsPerM2 = autoPerM2 && !state.usd_per_m2_manual
  useEffect(() => {
    if (followsPerM2 && (state.details.usd_per_m2 ?? null) !== perM2) {
      dispatch({ type: 'patch_details', patch: { usd_per_m2: perM2, suggested_price: state.details.suggested_price } })
    }
  }, [followsPerM2, perM2, state.details.usd_per_m2]) // eslint-disable-line react-hooks/exhaustive-deps
  const report = { templateBlocks: autofill.templateBlocks, orgHasLogo }
  const { invalid, warnings } = expressChecks(state, report)

  const swotTools = isEditMode ? undefined : (
    <SwotDraft
      operation={state.operation_type}
      property={state.property}
      rooms={state.rental.rooms}
      ageYears={state.rental.age_years}
      notes={notes}
      onNotes={setNotes}
      details={state.details}
      onPatchDetails={onPatchDetails}
    />
  )
  const suggestions = isEditMode ? undefined : (
    <CrmSuggestions
      query={{
        operation: state.operation_type,
        neighborhood: state.property.neighborhood,
        property_type: state.property.property_type,
        covered_area: state.property.covered_area,
        total_area: state.property.total_area,
        rooms: state.rental.rooms,
        exclude_property_id: state.property_id,
      }}
      selected={state.comparables.flatMap((c) => (c.crm_ref ? [c.crm_ref] : []))}
      onAdd={onAddComparable}
      onRemove={(ref) => onRemoveComparable(state.comparables.findIndex((c) => c.crm_ref === ref))}
    />
  )

  // Las secciones son las mismas en la carga exprés y en el paso a paso.
  const propertyFields = (
    <StepProperty
      property={state.property}
      propertyId={state.property_id}
      leadId={state.lead_id}
      onPatchProperty={(p) => dispatch({ type: 'patch_property', patch: p })}
      onSetPropertyId={(id) => dispatch({ type: 'set_property_id', id })}
      onSetLead={(id) => dispatch({ type: 'set_lead', id })}
      weightsOverride={isRental ? (state.rental.surface_weights ?? RENTAL_SURFACE_WEIGHTS) : undefined}
    >
      {filledFrom && (
        <Alert tone="success">{`Completamos lo que ya estaba en ${filledFrom}. Revisalo y seguí.`}</Alert>
      )}
      {isRental && (
        <RentalPropertyFields
          address={state.property.address}
          rental={state.rental}
          contactName={state.contact_name}
          onPatchRental={(patch) => dispatch({ type: 'patch_rental', patch })}
          onSetContactName={(name) => dispatch({ type: 'set_contact_name', name })}
          coverUrl={autofill.coverUrl}
          onSetCover={autofill.setCover}
        />
      )}
      {!isRental && autofill.setCover && (
        <Field label="Foto de portada" hint="Si elegís una propiedad del CRM, va la suya.">
          <ImageUpload key={autofill.coverUrl ?? 'sin-foto'} value={autofill.coverUrl ?? ''} onChange={(url) => autofill.setCover!(url || null)} />
        </Field>
      )}
    </StepProperty>
  )
  const comparableFields = isRental ? (
    <RentalComparables
      comparables={state.comparables}
      currency={state.currency}
      recommendedPrice={state.details.suggested_price}
      testPrice={state.details.test_price}
      coveredArea={state.property.covered_area}
      suggestions={suggestions}
      onAdd={onAddComparable}
      onPatch={onPatchComparable}
      onRemove={onRemoveComparable}
      onMove={onMoveComparable}
    />
  ) : (
    <StepCompetencia
      comparables={state.comparables}
      onAddComparable={onAddComparable}
      onPatchComparable={onPatchComparable}
      onRemoveComparable={onRemoveComparable}
      onMoveComparable={onMoveComparable}
      zone={autofill.zone ? <SaleZoneFields data={autofill.zone} onPatch={autofill.patchZone} /> : undefined}
      intake={isEditMode ? undefined : (
        <>
          {suggestions}
          <ListingIntake operation="venta" currency="USD" onAdd={onAddComparable} />
        </>
      )}
    />
  )
  const valueFields = isRental ? (
    <RentalValueFields
      details={state.details}
      rental={state.rental}
      currency={state.currency}
      textInput={textInput}
      onPatchDetails={onPatchDetails}
      onPatchRental={(patch) => dispatch({ type: 'patch_rental', patch })}
      onSetCurrency={(currency) => dispatch({ type: 'set_currency', currency })}
      swotTools={swotTools}
    />
  ) : (
    <StepDetails
      details={state.details}
      onPatchDetails={onPatchDetails}
      swotTools={swotTools}
      priceTools={isEditMode ? undefined : (
        <SalePricing
          property={state.property}
          comparables={state.comparables}
          details={state.details}
          weights={weights}
          onPatchDetails={onPatchDetails}
        />
      )}
    />
  )

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      {/* Header estándar del DS, igual que el resto de las pantallas: superficie
          blanca, título y la acción a la derecha. Era un <h1> con clases sueltas
          y un <Button variant="ghost" size="icon" className="p-0"> de texto gris. */}
      <PageHeader
        title={isEditMode ? 'Editar tasación' : 'Nueva tasación'}
        className="mb-6"
        actions={
          <Button
            variant="ghost"
            onClick={() => isEditMode ? router.push(`/tasaciones/${existingAppraisalId}/editar`) : router.back()}
          >
            {isEditMode ? 'Volver al editor' : 'Cancelar'}
          </Button>
        }
      />

      {/* Progreso, contenido y navegación van en UNA superficie: antes el
          stepper, el paso y el footer flotaban sueltos sobre el fondo gris, y
          el único contenedor era el header. Un wizard es una sola pieza. */}
      {!isEditMode && (
        <SegmentedControl
          className="mb-4"
          options={[{ value: 'express', label: 'Todo en una pantalla' }, { value: 'steps', label: 'Paso a paso' }]}
          value={mode}
          onChange={(v) => setMode(v as 'express' | 'steps')}
        />
      )}
      <Card padded={false}>
        {mode === 'express' ? (
          <ExpressForm
            state={state}
            onSetOperation={(operation) => dispatch({ type: 'set_operation', operation })}
            onSelectTemplate={(id) => dispatch({ type: 'set_template', id })}
            property={propertyFields}
            comparables={comparableFields}
            value={valueFields}
            publishing={publishing}
            onPublish={handlePublish}
            report={report}
          />
        ) : (
        <>
        <div className="px-5 pt-5 pb-4 border-b border-gray-100 overflow-x-auto">
          <StepIndicator
            steps={isRental ? RENTAL_STEP_LABELS : STEP_LABELS}
            current={state.step}
            onStepClick={n => goToStep(n as WizardStep)}
            allowForward
          />
        </div>

        {/* Step body */}
        <div className="min-h-[50vh] p-5">
        {state.step === 1 && (
          <StepTemplate
            selectedId={state.template_id}
            onSelect={(id) => dispatch({ type: 'set_template', id })}
            operation={state.operation_type}
            onSetOperation={isEditMode ? undefined : (operation) => dispatch({ type: 'set_operation', operation })}
          />
        )}
        {state.step === 2 && propertyFields}
        {state.step === (isRental ? 5 : 3) && (
          <StepVariableBlocks
            templateId={state.template_id}
            overrides={state.blockOverrides}
            onPatchOverride={(blockId, patch) =>
              dispatch({ type: 'patch_block_override', blockId, patch })
            }
            customBlocks={state.customBlocks}
            onToggleCustomBlock={(blockType) =>
              dispatch({ type: 'toggle_custom_block', blockType })
            }
            onPatchCustomBlock={(blockType, patch) =>
              dispatch({ type: 'patch_custom_block', blockType, patch })
            }
          />
        )}
        {state.step === (isRental ? 3 : 5) && comparableFields}
        {state.step === 4 && valueFields}
        {state.step === 6 && (
          <StepReview
            templateId={state.template_id}
            property={state.property}
            details={state.details}
            comparables={state.comparables}
            customBlocks={state.customBlocks}
            blockOverrides={state.blockOverrides}
            rentalCtx={isRental
              ? { operation_type: 'alquiler', currency: state.currency, rental: state.rental, contact_name: state.contact_name }
              : undefined}
          />
        )}
        </div>

        {/* Footer */}
        {(invalid.length > 0 || (state.step === TOTAL_STEPS && !isEditMode && warnings.length > 0)) && (
          <div className="space-y-2 px-5 pb-4">
            {invalid.length > 0 && <Alert tone="danger">{`Para guardar corregí: ${invalid.join(', ')}.`}</Alert>}
            {state.step === TOTAL_STEPS && !isEditMode && warnings.map((w) => <Alert key={w} tone="warning">{w}</Alert>)}
          </div>
        )}
        <footer className="flex justify-between gap-3 border-t border-gray-100 px-5 py-4">
        <Button
          variant="ghost"
          onClick={() => dispatch({ type: 'back' })}
          disabled={state.step === 1}
          icon={<ArrowLeft className="w-4 h-4" />}
        >
          Atrás
        </Button>

        {state.step < TOTAL_STEPS ? (
          <Button onClick={() => dispatch({ type: 'next' })} disabled={!canAdvance(state)}>
            Siguiente <ArrowRight className="w-4 h-4" />
          </Button>
        ) : isEditMode ? (
          <Button onClick={handleSaveEdit} loading={publishing} disabled={invalid.length > 0}>
            Guardar cambios
          </Button>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => handlePublish(false)} loading={publishing} disabled={invalid.length > 0}>
              Guardar borrador
            </Button>
            <Button onClick={() => handlePublish(true)} loading={publishing} disabled={invalid.length > 0}>
              Publicar
            </Button>
          </div>
        )}
        </footer>
        </>
        )}
      </Card>
    </div>
  )
}
