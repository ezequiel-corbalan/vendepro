import { describe, it, expect } from 'vitest'
import { parseResponsablesSheet, matchResponsable } from '../../src/domain/rules/property-responsables'

describe('parseResponsablesSheet', () => {
  it('lee la hoja pegada (tabulada) con columnas extra', () => {
    const text = [
      'property_id\tresponsable\tcalendly\tdireccion\tEstado\t\t\tRocio',
      '504591\tRocio\t\tSan Blas 4799,\tINACTIVA\t\tTELEFONO\t54 9 11',
      '547650\tAndrés\t\tGiribone 2378\tINACTIVA',
    ].join('\n')
    const res = parseResponsablesSheet(text)
    expect(res.error).toBeNull()
    expect(res.rows).toEqual([
      { external_id: '504591', responsable: 'Rocio', address: 'San Blas 4799,' },
      { external_id: '547650', responsable: 'Andrés', address: 'Giribone 2378' },
    ])
  })

  it('lee CSV con comas entre comillas', () => {
    const res = parseResponsablesSheet('property_id,responsable,direccion\n582643,Andres,"Laprida 994, Recoleta"\n')
    expect(res.rows[0]).toEqual({ external_id: '582643', responsable: 'Andres', address: 'Laprida 994, Recoleta' })
  })

  it('ID repetido: gana la última fila con responsable', () => {
    const res = parseResponsablesSheet('property_id\tresponsable\n607547\tGaston \n609046\t\n607547\tRocio\n609046\tRocio')
    expect(res.rows).toEqual([
      { external_id: '607547', responsable: 'Rocio', address: null },
      { external_id: '609046', responsable: 'Rocio', address: null },
    ])
    expect(res.withoutResponsable).toBe(0)
  })

  it('cuenta las filas sin responsable', () => {
    const res = parseResponsablesSheet('property_id\tresponsable\n1\tRocio\n2\t')
    expect(res.rows).toHaveLength(1)
    expect(res.withoutResponsable).toBe(1)
  })

  it('error claro si faltan los encabezados o está vacía', () => {
    expect(parseResponsablesSheet('504591\tRocio').error).toContain('property_id')
    expect(parseResponsablesSheet('  \n').error).toContain('vacía')
  })
})

describe('matchResponsable', () => {
  const users = [
    { id: 'u-rocio', full_name: 'Rocío Corbalán', email: 'rociocorbalan@mg.com' },
    { id: 'u-andres', full_name: 'Andrés Giunta', email: 'andres@dein.com' },
    { id: 'u-gaston', full_name: 'Gaston Corbalan', email: 'gaston@mg.com' },
  ]

  it('reconoce por nombre de pila, sin importar acentos, mayúsculas ni espacios', () => {
    expect(matchResponsable('Rocio', users)).toBe('u-rocio')
    expect(matchResponsable('andres', users)).toBe('u-andres')
    expect(matchResponsable('Andrés', users)).toBe('u-andres')
    expect(matchResponsable('Gaston ', users)).toBe('u-gaston')
  })

  it('reconoce por nombre completo', () => {
    expect(matchResponsable('andres giunta', users)).toBe('u-andres')
  })

  it('no adivina: nombre desconocido o repetido devuelve null', () => {
    expect(matchResponsable('Danila', users)).toBeNull()
    expect(matchResponsable('Andres', [...users, { id: 'u2', full_name: 'Andres Perez', email: null }])).toBeNull()
  })
})
