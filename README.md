# Margen

**PWA de control de inventario y ventas con costeo FIFO para vendedores independientes.**

Calcula cuánto ganas *de verdad* en cada venta, no solo cuánto facturas.

**[Abrir la app →](https://gen-lang-client-0483115644.web.app)**

> El botón **"Probar la demo"** entra a la app con datos de ejemplo, sin crear cuenta.

## Capturas

| Inicio | Inventario | Gráficas |
| :---: | :---: | :---: |
| ![Inicio](docs/screenshots/02-inicio.png) | ![Inventario](docs/screenshots/03-inventario.png) | ![Gráficas](docs/screenshots/07-graficas.png) |

| Landing | Vender | Más opciones |
| :---: | :---: | :---: |
| ![Landing](docs/screenshots/01-landing.png) | ![Vender](docs/screenshots/05-vender.png) | ![Más](docs/screenshots/06-mas.png) |

---

## El problema

Quien revende —libros, ropa, tenis, perfumes, abarrotes— suele llevar sus números en una hoja de cálculo o en la cabeza. Y el problema no es registrar la venta: es saber **cuánto ganó realmente**.

Porque el costo de un producto no es un número fijo. Cambia según el lote que compraste, el tipo de cambio de ese día, el flete, la aduana y el empaque. Una hoja de cálculo te dice que vendiste $4,850. No te dice si ganaste $1,940 o perdiste $300.

## La solución

Margen registra cada compra como un **lote con su costo real**, descuenta inventario por **FIFO** (primero en entrar, primero en salir) y calcula el margen neto de cada venta después de prorratear gastos.

Todo en una PWA que funciona en el teléfono, sin instalar nada.

## Qué hace

- **Compras por lote** — cada entrada de inventario guarda su costo unitario real.
- **Prorrateo de gastos** — flete, aduana y empaque se reparten entre las unidades del lote, no se pierden.
- **Descuento FIFO** — al vender, consume primero el lote más antiguo y usa *su* costo, no un promedio.
- **Margen neto real** — resta gastos fijos del negocio (renta, servicios, publicidad) para dar el resultado contable.
- **Gastos operativos e históricos** — separados de las compras, para no ensuciar el costo del producto.
- **Ajustes de inventario** — mermas y correcciones sin romper el historial.
- **Multi-negocio** — una cuenta puede operar varios negocios, con uno activo a la vez.
- **Vitrina pública** — cada negocio puede publicar su catálogo en `/{slug}`, compartible con QR, sin que el cliente tenga cuenta.
- **Gráficas de ventas y márgenes** — utilidad por producto y por periodo.
- **Exportación a Excel** — para contabilidad o para quien todavía vive en la hoja de cálculo.
- **PWA instalable** — service worker propio, funciona offline.

## El detalle técnico que importa: costeo FIFO

Es la parte que separa a Margen de un CRUD de inventario, y la que más cuidado pide.

Cada producto acumula **lotes** (`batches`), y cada lote tiene su propio costo unitario. Cuando se registra una venta:

1. Se recorren los lotes del producto ordenados por fecha de compra.
2. Se descuenta cantidad del lote más antiguo con existencia.
3. Si la venta excede ese lote, continúa con el siguiente.
4. El costo de venta se calcula con el costo **de cada lote consumido**, no con un promedio ponderado.

El resultado es un margen que refleja la realidad: si compraste caro en enero y vendiste en marzo, lo sabes.

## Arquitectura

```
React + Vite (SPA)  ──►  Firebase Auth
        │
        ├──►  Firestore (datos por usuario y por negocio)
        │        users/{uid}/businesses/{businessId}/
        │          ├── products    ├── batches     ├── sales
        │          ├── expenses    ├── adjustments ├── categories
        │          └── settings
        │
        └──►  Firebase Hosting (PWA)
```

**Modelo de datos multi-negocio.** Todo cuelga de `users/{uid}/businesses/{businessId}`, y el perfil guarda cuál negocio está activo. Eso permite que una cuenta maneje varios negocios sin mezclar datos y sin duplicar la lógica.

**Modo invitado sin backend.** Si no hay sesión, los datos viven en `localStorage` por `businessId`. La app es completamente usable sin cuenta; la nube es un upgrade, no un requisito.

**Seguridad en reglas, no en el cliente.** La `apiKey` de Firebase es pública por diseño. La seguridad real está en `firestore.rules`: cada usuario solo lee y escribe su propio árbol, y la lectura pública de la vitrina está condicionada a que el negocio la tenga activa (`fail-closed`: sin configuración, se deniega).

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | React 19, Vite 6, TypeScript, Tailwind CSS v4 |
| Backend | Firebase Auth + Firestore |
| Hosting | Firebase Hosting |
| PWA | Service worker propio + manifest |
| Gráficas | Componente propio en SVG (barras, líneas, puntos y radial), sin librería |
| Extras | `xlsx` (export), `qrcode.react` (QR), `lucide-react`, `motion` |

## Correr en local

```bash
npm install
npm run dev      # http://localhost:3000
```

```bash
npm run lint     # tsc --noEmit
npm run build    # genera dist/
```

## Estado

Aplicación en uso real, operando el inventario y las ventas de un negocio propio. El desarrollo continúa sobre `main`.

Prototipado originalmente en Google AI Studio y desde entonces evolucionado con desarrollo asistido por agentes.

## Autor

**Kevin** — [github.com/soykevinpuas](https://github.com/soykevinpuas)
