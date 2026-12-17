-- Migration 068 — Seeds 3 system appraisal templates de VENTA para imprimir.
--   · Completa: para la reunión; el precio va al final.
--   · Directa: para mandar por WhatsApp o mail; empieza por el precio.
--   · Una hoja: para imprimir y dejar en la visita.
--
-- Son genéricas: no traen cifras ni datos de ninguna inmobiliaria. Los datos de
-- mercado, honorarios y contacto institucional los carga cada organización en su
-- copia. Una página sin datos no se publica.
--
-- Usan `layout` en los bloques: las plantillas anteriores no lo tienen y se ven igual.
-- Requiere la 066 (columna operation_type). Va junto con el código que las dibuja.

INSERT OR IGNORE INTO appraisal_templates
  (id, org_id, agent_id, kind, name, description, preview_image_url, blocks_json, is_system, parent_template_id, active, sort_order, created_at, updated_at, operation_type)
VALUES (
  'sys-appraisal-venta-completa-v1', NULL, NULL, 'custom',
  'Venta — Completa',
  'Para la reunión con el propietario: primero cómo trabajás y cómo está el mercado, y el precio al final.',
  NULL,
  '[
    {"id": "b-cover", "type": "cover", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 0, "data": {"layout": "report", "title": "Tasación", "subtitle": "Cuánto vale tu propiedad, con qué la comparamos y cómo la vendemos."}},
    {"id": "b-proposal", "type": "proposal_commercial", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 1, "data": {"layout": "report", "title": "Cómo se vende al mejor valor", "subtitle": "Cuatro condiciones que tienen que darse juntas", "items": [{"title": "Salir a valor de mercado", "body": "El aviso recibe más visitas cuando es nuevo. Con un precio acorde, ese primer impulso juega a favor."}, {"title": "Destacarse", "body": "Fotos, video, plano y difusión para que tu propiedad se vea más que el resto."}, {"title": "Generar interés a la vez", "body": "Concentramos las visitas en los primeros días: cuando hay más de un interesado, las propuestas mejoran."}, {"title": "Hacer seguimiento", "body": "Volvemos a contactar a cada interesado para resolver dudas y objeciones."}]}},
    {"id": "b-showcase", "type": "services_grid", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 2, "data": {"layout": "report", "title": "Así mostramos tu propiedad", "subtitle": "Qué hacemos para que se venda al mejor valor posible", "services": [{"label": "Fotografía profesional"}, {"label": "Video de la propiedad"}, {"label": "Plano a medida"}, {"label": "Publicación en portales"}, {"label": "Difusión en redes"}], "updates_title": "Cómo te mantenemos al tanto", "updates": [{"title": "Mientras está publicada", "body": "Te enviamos las vistas, las consultas, las visitas y los comentarios de los interesados."}, {"title": "Ante cada propuesta", "body": "Te la presentamos y decidís si la aceptás, la rechazás o la negociamos."}, {"title": "Si el aviso no rinde", "body": "Revisamos juntos el precio y la publicación, con los datos a la vista."}]}},
    {"id": "b-market", "type": "market_stats", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 3, "data": {"layout": "report", "title": "Cómo está el mercado", "subtitle": "Por qué importan el precio de salida y la calidad del aviso", "vars": []}},
    {"id": "b-funnel", "type": "funnel_chart", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 4, "data": {"layout": "report", "title": "Cómo sabemos si el precio funciona", "subtitle": "Las vistas del aviso son la primera señal", "body": "Una vez publicada, medimos cuántas personas ven el aviso por día. De ahí salen las consultas, las visitas y la propuesta.", "funnel": [], "highlight": "Decidimos con datos: si el aviso no rinde, lo vemos enseguida y lo corregimos juntos."}},
    {"id": "b-history", "type": "notary_charts", "binding_mode": "org-static", "include_in_pdf": true, "sort_order": 5, "data": {"layout": "report", "title": "La historia del mercado"}},
    {"id": "b-property", "type": "property_data", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 6, "data": {"layout": "report", "title": "Tu propiedad, en detalle", "source": "appraisal.*"}},
    {"id": "b-zone", "type": "zone_map", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 7, "data": {"layout": "report", "title": "Qué está pasando en tu zona"}},
    {"id": "b-published", "type": "comparables_list", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 8, "data": {"layout": "report", "title": "Con qué compite tu propiedad", "source": "appraisal.comparables", "variant": "published"}},
    {"id": "b-sold", "type": "comparables_list", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 9, "data": {"layout": "report", "title": "Lo que realmente se pagó", "source": "appraisal.comparables", "variant": "reserved"}},
    {"id": "b-value", "type": "price_projection", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 10, "data": {"layout": "report", "title": "Cuánto vale tu propiedad", "source": "appraisal.prices"}},
    {"id": "b-conditions", "type": "work_conditions", "binding_mode": "default-override", "include_in_pdf": true, "sort_order": 11, "data": {"layout": "report", "title": "Cómo trabajamos", "subtitle": "Condiciones y documentación para empezar", "required_docs": ["Escritura", "DNI de todos los propietarios", "Reglamento de copropiedad", "Última liquidación de expensas", "ABL y AySA", "Plano de subdivisión y mensura"], "show_agent_contact": true}}
  ]',
  1, NULL, 1, 11, '2026-12-17T00:00:00Z', '2026-12-17T00:00:00Z', 'venta'
);

INSERT OR IGNORE INTO appraisal_templates
  (id, org_id, agent_id, kind, name, description, preview_image_url, blocks_json, is_system, parent_template_id, active, sort_order, created_at, updated_at, operation_type)
VALUES (
  'sys-appraisal-venta-directa-v1', NULL, NULL, 'custom',
  'Venta — Directa',
  'Para mandar por WhatsApp o mail: empieza por el precio y lo explica en pocas páginas.',
  NULL,
  '[
    {"id": "b-cover", "type": "cover", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 0, "data": {"layout": "report", "title": "Tasación", "subtitle": "Cuánto vale tu propiedad, con qué la comparamos y cómo la vendemos."}},
    {"id": "b-value", "type": "price_projection", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 1, "data": {"layout": "report", "title": "Cuánto vale tu propiedad", "source": "appraisal.prices"}},
    {"id": "b-property", "type": "property_data", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 2, "data": {"layout": "report", "title": "Tu propiedad, en detalle", "source": "appraisal.*"}},
    {"id": "b-published", "type": "comparables_list", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 3, "data": {"layout": "report", "title": "Con qué compite tu propiedad", "source": "appraisal.comparables", "variant": "published"}},
    {"id": "b-sold", "type": "comparables_list", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 4, "data": {"layout": "report", "title": "Lo que realmente se pagó", "source": "appraisal.comparables", "variant": "reserved"}},
    {"id": "b-conditions", "type": "work_conditions", "binding_mode": "default-override", "include_in_pdf": true, "sort_order": 5, "data": {"layout": "report", "title": "Cómo trabajamos", "subtitle": "Condiciones y documentación para empezar", "required_docs": ["Escritura", "DNI de todos los propietarios", "Reglamento de copropiedad", "Última liquidación de expensas", "ABL y AySA", "Plano de subdivisión y mensura"], "show_agent_contact": true}}
  ]',
  1, NULL, 1, 12, '2026-12-17T00:00:00Z', '2026-12-17T00:00:00Z', 'venta'
);

INSERT OR IGNORE INTO appraisal_templates
  (id, org_id, agent_id, kind, name, description, preview_image_url, blocks_json, is_system, parent_template_id, active, sort_order, created_at, updated_at, operation_type)
VALUES (
  'sys-appraisal-venta-una-hoja-v1', NULL, NULL, 'custom',
  'Venta — Una hoja',
  'Para imprimir y dejar en la visita: valor, comparables y contacto en una sola hoja.',
  NULL,
  '[
    {"id": "b-sheet", "type": "cover", "binding_mode": "tasacion", "include_in_pdf": true, "sort_order": 0, "data": {"layout": "sheet", "title": "Tasación"}}
  ]',
  1, NULL, 1, 13, '2026-12-17T00:00:00Z', '2026-12-17T00:00:00Z', 'venta'
);
