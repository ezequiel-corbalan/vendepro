'use client'

import { useEffect, useState } from 'react'
import { MessageCircle, Send, Settings } from 'lucide-react'
import { formatWhatsApp } from '@/lib/crm-config'
import { getCurrentUser } from '@/lib/auth'
import {
  renderWhatsAppTemplate,
  whatsappChatUrl,
  type WhatsAppTemplate,
  type WhatsAppTemplateContext,
} from '@/lib/whatsapp-templates'
import { Modal } from './Modal'
import { Button } from './Button'
import { Field, Textarea } from './Input'
import { PillRadioGroup } from './ChoicePills'
import { Text } from './Typography'

/**
 * Armar el mensaje antes de abrir el chat. Es el paso 2 del botón de WhatsApp:
 * click en WhatsApp → se elige un mensaje predeterminado (queda escrito en el
 * cuadro, con las variables ya reemplazadas) → se retoca si hace falta → "Abrir
 * WhatsApp" abre el chat con ese texto.
 *
 * El texto siempre es editable: un mensaje predeterminado es un punto de
 * partida, no un envío a ciegas. Sin mensajes cargados el cuadro arranca vacío.
 *
 * Modal (y no popover) a propósito: el botón vive dentro de tarjetas de lista
 * y de columnas de kanban con overflow, donde un menú anclado se recorta o
 * queda fuera de pantalla en mobile.
 */
interface WhatsAppTemplatePickerProps {
  open: boolean
  onClose: () => void
  phone: string
  templates: WhatsAppTemplate[]
  context: WhatsAppTemplateContext
  orgName?: string | null
  /** Se dispara al abrir el chat (ej. registrar la actividad en el CRM). */
  onSend?: () => void
}

export function WhatsAppTemplatePicker({
  open, onClose, phone, templates, context, orgName, onSend,
}: WhatsAppTemplatePickerProps) {
  const [selectedId, setSelectedId] = useState('')
  const [message, setMessage] = useState('')

  const render = (t: WhatsAppTemplate) => renderWhatsAppTemplate(t.body, context, { orgName })

  // Cada vez que se abre arranca con el primer mensaje ya escrito: el caso más
  // común (primer contacto) queda a un click de mandarse.
  useEffect(() => {
    if (!open) return
    const first = templates[0]
    setSelectedId(first?.id ?? '')
    setMessage(first ? render(first) : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const pick = (id: string) => {
    const t = templates.find(x => x.id === id)
    if (!t) return
    setSelectedId(id)
    setMessage(render(t))
  }

  const openChat = () => {
    window.open(whatsappChatUrl(formatWhatsApp(phone), message), '_blank', 'noopener,noreferrer')
    onSend?.()
    onClose()
  }

  const who = context.name?.trim()
  const role = getCurrentUser()?.role
  const canEditTemplates = role === 'admin' || role === 'owner'

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enviar WhatsApp"
      icon={<MessageCircle className="w-4 h-4" />}
      className="max-w-lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={openChat} icon={<Send className="w-4 h-4" />}>Abrir WhatsApp</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Text size="xs" tone="muted">
          {who ? <>Mensaje para <span className="font-medium text-ink">{who}</span>.</> : 'Armá el mensaje.'}
          {' '}Podés cambiar el texto antes de mandarlo.
        </Text>

        {templates.length > 0 && (
          <PillRadioGroup
            aria-label="Mensajes predeterminados"
            value={selectedId}
            onChange={pick}
            options={templates.map(t => ({ value: t.id, label: t.name }))}
          />
        )}

        <Field label="Mensaje">
          <Textarea
            value={message}
            onChange={e => setMessage(e.target.value)}
            rows={6}
            placeholder="Escribí el mensaje…"
          />
        </Field>

        {context.address && !context.link && (
          <Text size="xs" tone="muted">
            Esta propiedad no tiene el link del aviso cargado. Se agrega desde la ficha de la propiedad.
          </Text>
        )}

        {canEditTemplates && (
          <Button
            href="/configuracion/whatsapp"
            variant="ghost"
            size="sm"
            icon={<Settings className="w-3.5 h-3.5" />}
            className="px-0"
          >
            Editar mensajes predeterminados
          </Button>
        )}
      </div>
    </Modal>
  )
}
