import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { WhatsAppTemplatePicker } from '../WhatsAppTemplatePicker'
import { leadWhatsAppContext, renderWhatsAppTemplate, whatsappChatUrl } from '@/lib/whatsapp-templates'

vi.mock('@/lib/auth', () => ({ getCurrentUser: () => ({ id: 'u1', full_name: 'Rocio Corbalan', role: 'agent' }) }))
vi.mock('next/link', () => ({ default: ({ children, href }: any) => <a href={href}>{children}</a> }))

const TEMPLATES = [
  { id: 't1', name: 'Primer contacto', body: 'Hola {{nombre}}, soy {{agente}}.' },
  { id: 't2', name: 'Consulta por propiedad', body: 'Hola {{nombre}}, te paso el aviso de {{direccion}}: {{link}}' },
] as any[]
const CONTEXT = { name: 'Gustavo Perez', address: 'Lavalle 2060', link: 'https://portal.com/aviso/1' }

describe('mensaje de WhatsApp', () => {
  it('{{link}} y {{direccion}} salen de la propiedad', () => {
    expect(renderWhatsAppTemplate(TEMPLATES[1].body, CONTEXT, { agentName: 'Rocio' }))
      .toBe('Hola Gustavo, te paso el aviso de Lavalle 2060: https://portal.com/aviso/1')
  })

  it('un comprador se contacta por la propiedad que consultó; un vendedor por la suya', () => {
    expect(leadWhatsAppContext({
      full_name: 'Ana', property_address: null, neighborhood: null,
      interest_property_address: 'Nazca 5012', interest_property_link: 'https://x.com/a',
    })).toEqual({ name: 'Ana', address: 'Nazca 5012', link: 'https://x.com/a' })
    expect(leadWhatsAppContext({ full_name: 'Luis', property_address: 'Pelliza 490' }))
      .toEqual({ name: 'Luis', address: 'Pelliza 490', link: null })
  })

  it('en computadora abre WhatsApp Web con el texto; en el celular, la app', () => {
    expect(whatsappChatUrl('5491122334455', 'Hola Ana')).toBe('https://web.whatsapp.com/send?phone=5491122334455&text=Hola%20Ana')
    const ua = vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)')
    expect(whatsappChatUrl('5491122334455', 'Hola Ana')).toBe('https://wa.me/5491122334455?text=Hola%20Ana')
    ua.mockRestore()
  })
})

describe('WhatsAppTemplatePicker', () => {
  const open = vi.fn()
  beforeEach(() => { open.mockReset(); vi.stubGlobal('open', open) })
  afterEach(() => { vi.unstubAllGlobals() })

  const mount = (props: Partial<React.ComponentProps<typeof WhatsAppTemplatePicker>> = {}) => {
    const onSend = vi.fn(); const onClose = vi.fn()
    render(<WhatsAppTemplatePicker open onClose={onClose} phone="11 2233-4455" templates={TEMPLATES} context={CONTEXT} onSend={onSend} {...props} />)
    return { onSend, onClose }
  }
  const box = () => screen.getByRole('textbox') as HTMLTextAreaElement

  it('arranca con el primer mensaje escrito y cambia al elegir otro', () => {
    mount()
    expect(box().value).toBe('Hola Gustavo, soy Rocio Corbalan.')
    fireEvent.click(screen.getByText('Consulta por propiedad'))
    expect(box().value).toBe('Hola Gustavo, te paso el aviso de Lavalle 2060: https://portal.com/aviso/1')
  })

  it('manda el texto como quedó después de editarlo', () => {
    const { onSend, onClose } = mount()
    fireEvent.change(box(), { target: { value: 'Hola Gustavo, ¿seguís buscando?' } })
    fireEvent.click(screen.getByRole('button', { name: /Abrir WhatsApp/ }))

    expect(open).toHaveBeenCalledWith(
      `https://web.whatsapp.com/send?phone=541122334455&text=${encodeURIComponent('Hola Gustavo, ¿seguís buscando?')}`,
      '_blank', 'noopener,noreferrer',
    )
    expect(onSend).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('sin mensajes predeterminados deja escribir uno propio', () => {
    mount({ templates: [] })
    expect(box().value).toBe('')
    fireEvent.change(box(), { target: { value: 'Hola' } })
    fireEvent.click(screen.getByRole('button', { name: /Abrir WhatsApp/ }))
    expect(open.mock.calls[0][0]).toContain('text=Hola')
  })

  it('avisa cuando la propiedad no tiene el link del aviso', () => {
    mount({ context: { name: 'Gustavo', address: 'Lavalle 2060' } })
    expect(screen.getByText(/no tiene el link del aviso cargado/)).toBeTruthy()
  })

  it('el agente no ve el acceso a editar los mensajes (es del admin)', () => {
    mount()
    expect(screen.queryByText('Editar mensajes predeterminados')).toBeNull()
  })
})
