-- Link del aviso de la propiedad (portal o web de la inmobiliaria).
--
-- Lo usa el botón de WhatsApp: la variable {{link}} de los mensajes
-- predeterminados se completa con este dato cuando el agente le escribe a un
-- interesado por una propiedad. Se carga a mano en la ficha de la propiedad; el
-- sync de KiteProp lo completa cuando el aviso trae su URL.
ALTER TABLE properties ADD COLUMN listing_url TEXT;

-- Mensaje predeterminado que usa el link, para responder la consulta de un
-- comprador por una propiedad puntual. Editable desde Configuración → WhatsApp.
INSERT OR IGNORE INTO whatsapp_templates (id, org_id, name, body, sort_order, is_active, created_at, updated_at)
SELECT
  'watpl-consulta-propiedad-' || o.id,
  o.id,
  'Consulta por propiedad',
  'Hola {{nombre}}, soy {{agente}} de {{inmobiliaria}}. Te escribo por tu consulta sobre la propiedad de {{direccion}}. Te dejo el aviso: {{link}} ¿Querés que coordinemos una visita?',
  3, 1, datetime('now'), datetime('now')
FROM organizations o;
