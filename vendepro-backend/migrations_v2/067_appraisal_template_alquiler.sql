-- Migration 067 — Seeds 1 system appraisal template "Alquiler".
-- Informe de tasación de ALQUILER: portada, valor recomendado, la propiedad,
-- comparables, estrategia de precio, métricas, difusión, cuidado del alquiler,
-- condiciones y próximos pasos.
--
-- Es genérica: no trae cifras ni datos de ninguna inmobiliaria. Honorarios,
-- métricas, comunidad y datos institucionales los carga cada organización en
-- su copia. Los bloques sin datos no se publican (ej.: sin métricas, esa
-- página no sale).
--
-- Requiere la 066 (columna appraisal_templates.operation_type).

INSERT OR IGNORE INTO appraisal_templates
  (id, org_id, agent_id, kind, name, description, preview_image_url, blocks_json, is_system, parent_template_id, active, sort_order, created_at, updated_at, operation_type)
VALUES (
  'sys-appraisal-alquiler-v1', NULL, NULL, 'custom',
  'Alquiler',
  'Informe de tasación de alquiler: valor recomendado y de prueba, comparables, plan de precio y condiciones.',
  NULL,
  '[
    {"id": "b-cover", "type": "cover", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 0, "data": {"title": "Tasación de alquiler", "subtitle": "Cuánto vale, cómo lo alquilamos y cómo cuidamos tu propiedad."}},
    {"id": "b-rental-value", "type": "rental_value", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 1, "data": {"title": "El valor que recomendamos", "source": "appraisal.rental"}},
    {"id": "b-property", "type": "property_data", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 2, "data": {"title": "Tu propiedad, en detalle", "source": "appraisal.*"}},
    {"id": "b-comparables", "type": "comparables_list", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 3, "data": {"title": "Con qué compite tu propiedad", "source": "appraisal.comparables", "variant": "published"}},
    {"id": "b-rental-strategy", "type": "rental_strategy", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 4, "data": {"title": "Cómo vamos a manejar el precio", "subtitle": "Un plan con fechas, para no perder semanas con un valor que no funciona", "source": "appraisal.rental", "signals_title": "Qué miramos para decidir", "signals": [{"when": "Pocas consultas", "means": "El precio está por encima de la zona", "action": "Bajamos al valor siguiente"}, {"when": "Muchas consultas y pocas visitas", "means": "El aviso genera dudas", "action": "Mejoramos fotos, texto y datos"}, {"when": "Muchas visitas y ninguna reserva", "means": "Algo no convence al verla", "action": "Revisamos estado y condiciones"}]}},
    {"id": "b-rental-metrics", "type": "rental_metrics", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 5, "data": {"title": "Nuestras métricas para alquilar"}},
    {"id": "b-showcase", "type": "services_grid", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 6, "data": {"title": "Así mostramos tu propiedad", "subtitle": "Producción profesional y difusión en portales", "services": [{"label": "Fotografía profesional"}, {"label": "Video de la propiedad"}, {"label": "Planos"}, {"label": "Publicación en portales"}, {"label": "Difusión en redes"}, {"label": "Red de colegas"}], "updates_title": "Cómo te mantenemos al tanto", "updates": [{"title": "Mientras está publicada", "body": "Te enviamos las consultas, las visitas y los comentarios de los interesados."}, {"title": "Ante cada reserva", "body": "Te avisamos para que decidas si la aceptás."}, {"title": "A los 30 días", "body": "Revisamos juntos el precio, con los datos del primer mes."}]}},
    {"id": "b-care", "type": "numbered_steps", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 7, "data": {"title": "Cómo cuidamos tu alquiler", "subtitle": "Qué le pedimos al inquilino y qué pasa hasta que entregamos las llaves", "cards": [{"title": "Garantía", "body": "Evaluamos la garantía del inquilino antes de avanzar."}, {"title": "Ingresos demostrables", "body": "Comprobantes de los últimos 3 meses."}, {"title": "Depósito en garantía", "body": "Se entrega al firmar el contrato."}, {"title": "Mes de adelanto", "body": "El primer alquiler se paga por anticipado."}], "steps_title": "De la publicación a las llaves", "steps": [{"title": "Visitas", "body": "Coordinamos y mostramos la propiedad a los interesados."}, {"title": "Reserva", "body": "Te avisamos y vos decidís si se acepta o no."}, {"title": "Evaluación", "body": "Revisamos los ingresos y la garantía del inquilino."}, {"title": "Contrato", "body": "Negociamos plazo, ajuste y cláusulas en tu representación."}, {"title": "Firma y llaves", "body": "Se firma, se cobra el ingreso y se entrega la propiedad."}], "highlight": "Ninguna reserva avanza sin tu aprobación."}},
    {"id": "b-rental-conditions", "type": "rental_conditions", "binding_mode": "default-override", "include_in_pdf": true, "sort_order": 8, "data": {"title": "Condiciones de trabajo", "subtitle": "Honorarios, contrato y documentación, sin letra chica", "docs_title": "Qué necesitamos para empezar", "required_docs": ["Escritura", "DNI de todos los propietarios", "Reglamento de copropiedad", "Última liquidación de expensas", "ABL y AySA", "Últimas facturas de luz y gas"], "docs_note": "Alcanza con fotocopias o fotos legibles. Expensas y reglamento, solo si corresponde."}},
    {"id": "b-next", "type": "numbered_steps", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 9, "data": {"title": "¿Cómo seguimos?", "subtitle": "Tres pasos para tener tu propiedad publicada", "steps": [{"title": "Definimos el valor", "body": "Elegís si empezamos con el valor de prueba o con el recomendado."}, {"title": "Nos enviás la documentación", "body": "Con la lista de la página anterior alcanza para empezar."}, {"title": "Hacemos las fotos y publicamos", "body": "Coordinamos la sesión con vos y salimos en portales y redes."}], "show_agent_contact": true}}
  ]',
  1, NULL, 1, 10, '2026-12-15T00:00:00Z', '2026-12-15T00:00:00Z', 'alquiler'
);
