# Extensión de Chrome — Sumar a la tasación

Cuando pegás links de avisos en una tasación de VendéPro, esta extensión abre cada
aviso en tu Chrome, lee su texto y su foto principal, y cierra la pestaña. El
portal lo ve como una visita tuya, así que no lo bloquea como al servidor.

Sin la extensión, VendéPro sigue funcionando igual que antes.

## Instalarla (hasta que esté en la Chrome Web Store)

1. Abrí `chrome://extensions`.
2. Activá **Modo de desarrollador** (arriba a la derecha).
3. Tocá **Cargar descomprimida** y elegí esta carpeta (`vendepro-extension`).
4. Recargá la pestaña de VendéPro.

En la caja de links tiene que aparecer: "Cada aviso se abre un momento en tu Chrome y se cierra solo."

## Qué permisos pide y por qué

- **Los portales** (Zonaprop, Argenprop, Mercado Libre, Properati, RE/MAX, Inmoclick, Buscainmueble): para leer el aviso que abre.
- **VendéPro** (`*.vendepro.com.ar` y `localhost:3001`): para recibir el pedido de la página.

No lee ninguna otra página, no guarda nada y no manda datos a otro lado que a VendéPro.

## Cómo funciona

- `bridge.js` corre en VendéPro y pasa los pedidos de la página a la extensión.
- `background.js` abre el aviso, lo lee y devuelve texto y foto.
- La página manda ese texto a `POST /extract-comparable-url` (api-ai), que arma los datos.

Si el portal pide una verificación ("no soy un robot"), la pestaña pasa adelante y
la extensión espera 30 segundos a que la resuelvas; después sigue sola. Si no
llegás, la pestaña queda abierta y hay que volver a leer el link.

La lista de portales está también en el backend
(`extract-comparable-from-url.ts`). Un test falla si dejan de coincidir.
