'use client'

import { useMemo, useRef, useState } from 'react'
import { FileSpreadsheet, Upload, UserCheck } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Field, Input, Select, Textarea } from '@/components/ui/Input'
import { Text } from '@/components/ui/Typography'
import { WidgetHeader } from '@/components/ui/WidgetHeader'
import { useToast } from '@/components/ui/Toast'

type VpUser = { id: string; full_name?: string; email?: string }

interface ImportResult {
  ok: boolean
  error?: string
  assigned: number
  unmatched: Array<{ name: string; properties: number }>
  without_responsable: number
  properties_updated: number
  properties_pending: number
  leads_reassigned: number
}

interface Props {
  /** `config_json` de la integración KiteProp: de ahí sale cuántas propiedades ya tienen responsable. */
  configJson: string | null | undefined
  users: VpUser[]
  /** Se llama después de una carga exitosa, para refrescar la integración. */
  onImported?: () => void
}

/**
 * Planilla de responsables de propiedades (KiteProp).
 *
 * El admin pega la hoja (o sube el Excel/CSV) con `property_id` y `responsable`.
 * Desde ahí, cada consulta de un comprador entra asignada a quien se encarga de
 * esa propiedad. Los nombres que no coinciden con un usuario se resuelven acá
 * mismo, una sola vez: la elección queda guardada para las próximas cargas.
 */
export default function PropertyResponsablesCard({ configJson, users, onImported }: Props) {
  const { toast } = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [nameMap, setNameMap] = useState<Record<string, string>>({})

  const loadedCount = useMemo(() => {
    try {
      const map = configJson ? JSON.parse(configJson)?.property_agent_map : null
      return map && typeof map === 'object' ? Object.keys(map).length : 0
    } catch { return 0 }
  }, [configJson])

  async function handleFile(file: File | undefined) {
    if (!file) return
    setError(null)
    try {
      if (/\.xlsx?$/i.test(file.name)) {
        const XLSX = await import('xlsx')
        const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
        const sheet = wb.Sheets[wb.SheetNames[0]]
        // Tabulado: las direcciones con coma ("Laprida 994, Recoleta") no rompen columnas.
        setText(XLSX.utils.sheet_to_csv(sheet, { FS: '\t' }))
      } else {
        setText(await file.text())
      }
      setFileName(file.name)
      setResult(null)
    } catch {
      setError('No pude leer el archivo. Probá copiando las celdas de la hoja y pegándolas acá.')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  async function handleImport() {
    setBusy(true)
    setError(null)
    try {
      const res = await apiFetch('crm', '/integrations/kiteprop/property-responsables', {
        method: 'PUT',
        body: JSON.stringify({ text, name_map: nameMap }),
      })
      const data = (await res.json()) as any
      if (!res.ok || !data.ok) {
        setError(data?.error || 'No se pudo cargar la planilla')
        setResult(null)
      } else {
        setResult(data as ImportResult)
        toast(`Responsables cargados: ${data.assigned} propiedades`)
        onImported?.()
      }
    } catch {
      setError('No se pudo cargar la planilla')
    }
    setBusy(false)
  }

  return (
    <Card className="space-y-4">
      <WidgetHeader
        icon={<UserCheck className="w-4 h-4" />}
        title="Responsables de propiedades"
        subtitle="Cada consulta de un comprador entra asignada a quien se encarga de esa propiedad. Si la persona ya tiene un lead abierto con otro agente, sigue con ese agente."
      />

      <Text size="xs" tone="muted">
        {loadedCount > 0
          ? `Hay ${loadedCount} propiedades con responsable cargado. Volvé a cargar la planilla cuando cambie: reemplaza la anterior.`
          : 'Todavía no cargaste la planilla. Sin ella, el lead se asigna al agente que KiteProp le puso al contacto.'}
      </Text>

      <Field
        label="Planilla"
        hint='Copiá las celdas de tu hoja (con la fila de títulos "property_id" y "responsable") y pegalas acá, o subí el archivo.'
      >
        <Textarea
          value={text}
          onChange={e => { setText(e.target.value); setFileName(null); setResult(null) }}
          rows={5}
          placeholder={'property_id\tresponsable\tdireccion\n504591\tRocio\tSan Blas 4799'}
          className="font-mono text-xs"
        />
      </Field>

      {/* ds-todo: candidato a componente "FileButton" (botón que abre el selector de archivos) */}
      <Input
        ref={fileRef}
        type="file"
        accept=".xlsx,.xls,.csv,.tsv,.txt"
        className="hidden"
        onChange={e => handleFile(e.target.files?.[0])}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onClick={handleImport}
          loading={busy}
          disabled={!text.trim()}
          icon={<Upload className="w-4 h-4" />}
        >
          Cargar responsables
        </Button>
        <Button
          variant="ghost"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          icon={<FileSpreadsheet className="w-4 h-4" />}
        >
          Subir Excel o CSV
        </Button>
        {fileName && <Text size="xs" tone="muted" className="truncate">{fileName}</Text>}
      </div>

      {error && <Alert tone="danger">{error}</Alert>}

      {result && (
        <Alert tone={result.unmatched.length > 0 ? 'warning' : 'success'} title={`${result.assigned} propiedades con responsable`}>
          <ul className="space-y-0.5">
            <li>{result.properties_updated} propiedades de VendéPro cambiaron de responsable.</li>
            {result.properties_pending > 0 && (
              <li>{result.properties_pending} todavía no están en VendéPro: se aplican cuando entre su primera consulta.</li>
            )}
            <li>{result.leads_reassigned} leads en “Nuevo” pasaron al responsable de su propiedad.</li>
            {result.without_responsable > 0 && (
              <li>{result.without_responsable} filas no tienen responsable escrito.</li>
            )}
          </ul>
        </Alert>
      )}

      {result && result.unmatched.length > 0 && (
        <div className="space-y-2">
          <Text size="sm" weight="medium">
            No reconocí estos nombres. Elegí a quién corresponden y volvé a cargar:
          </Text>
          <div className="divide-y divide-gray-50">
            {result.unmatched.map(u => (
              <div key={u.name} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <Text weight="medium" className="truncate">{u.name}</Text>
                  <Text size="xs" tone="muted">{u.properties} {u.properties === 1 ? 'propiedad' : 'propiedades'}</Text>
                </div>
                <Select
                  value={nameMap[u.name] ?? ''}
                  onChange={e => setNameMap(m => ({ ...m, [u.name]: e.target.value }))}
                  className="w-auto shrink-0 px-2.5 py-1.5 max-w-[55%]"
                  aria-label={`Usuario para ${u.name}`}
                >
                  <option value="">— sin asignar —</option>
                  {users.map(x => (
                    <option key={x.id} value={x.id}>{x.full_name || x.email || x.id}</option>
                  ))}
                </Select>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
