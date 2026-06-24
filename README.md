# Panel CEO

Panel interno de control de ventas, atribución y finanzas. CEO, COO y Mano Derecha ven y editan **los mismos datos en tiempo real**, conectados a una base de datos compartida (Supabase).

## Qué incluye

### Panel principal
- **Ventas y clientes**: alta de cada cliente con ticket comprado, avatar del cliente (pérdida de grasa, inflamación, menopausia, digestivo, SOP, otros), fuente (boca a boca, Google, WhatsApp, Inbound Instagram, Facebook/Meta Ads, Follow up, Follow Me Ads), tipo de inbound (mensaje, foto, comentario), setter que agendó, closer que vendió, facturado, recolectado, método de pago (Transferencia, Stripe, Wise, Hotmart) y tipo de venta (nuevo, renovación, suscripción).
- **Inversión en ads**: registro por semana del mes (1ª, 2ª, 3ª...), con resumen mensual automático y gráfico de evolución.

### Panel secundario
- **Comisiones**: calculadas automáticamente a partir de las ventas — 10% del facturado para closers, 5% para setters, y el tramo de Cris como COO (1% / 2% / 3% sobre el recolectado, según el % global de recolectado/facturado del periodo: 30–40% → 1%, 40–50% → 2%, >50% → 3%).
- **Gastos operativos**: registro de gastos por categoría, con resumen mensual (gastos + comisiones vs facturado = margen) y gráfico de evolución mes a mes.

Todos los datos se pueden filtrar por mes. Cualquier cambio que haga una persona aparece al instante en las pantallas de las otras dos (suscripción en tiempo real).

## Equipo precargado

- **Entrenadores**: Raquel, Arancha, Alex, Tamara, Alejandro, Iria (psicóloga), Patrick
- **Closers** (10%): Nahia, Gianni, Alexey, Cris, Miroslav
- **Setters** (5%): Sara, Mariana, Oriana, Tamara Castro
- **COO**: Cris — también closer; lleva comisión escalonada (1%/2%/3%) además de su 10% como closer
- **Mano derecha**: Patri — administración, jefa de entrenadores y control de la empresa; sin comisión variable

Para añadir, quitar o renombrar a alguien del equipo, edita las listas en `src/model.js`.

---

## Puesta en marcha — paso a paso

### 1. Crear el proyecto en Supabase

Ya hecho si sigues esta guía en orden.

### 2. Crear las tablas

1. En el panel de Supabase, ve a **SQL Editor**.
2. Abre el archivo `supabase/schema.sql` de este proyecto, copia todo su contenido y pégalo en el editor.
3. Dale a **Run**. Esto crea las tablas `clientes`, `inversiones`, `gastos`, activa seguridad por fila (solo usuarios con cuenta pueden leer/escribir) y activa el tiempo real.

### 3. Crear las cuentas de acceso (CEO, COO, Mano Derecha)

1. En Supabase, ve a **Authentication → Users**.
2. **Add user** → introduce el email y una contraseña para cada persona (tú, Cris, Patri).
3. Repite para las tres cuentas.

### 4. Conectar el proyecto con tus claves de Supabase

1. En Supabase: **Project Settings → API**.
2. Copia el **Project URL** y la clave **anon public**.
3. En este proyecto, copia `.env.example` a `.env`:
   ```bash
   cp .env.example .env
   ```
4. Pega tus valores:
   ```
   VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
   VITE_SUPABASE_ANON_KEY=tu-clave-anonima-publica
   ```

### 5. Probar en local

```bash
npm install
npm run dev
```

Abre `http://localhost:5173`, entra con uno de los emails que creaste en el paso 3.

### 6. Desplegar con dominio propio

**Opción recomendada: Vercel**

1. Sube esta carpeta a un repositorio de GitHub (el `.gitignore` ya excluye `.env`, así que tus claves no se suben).
2. En [vercel.com](https://vercel.com) → "Add New Project" → conecta el repo.
3. Antes de hacer deploy, ve a **Environment Variables** y añade:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Deploy. Conecta tu dominio propio en Settings → Domains.

**Opción Netlify**: build command `npm run build`, publish directory `dist`, mismas variables de entorno.

---

## Seguridad

- Cada persona necesita su propio email + contraseña, creados por ti desde Supabase. No hay registro abierto.
- Los datos viajan cifrados (HTTPS) y la base de datos solo permite leer/escribir a usuarios autenticados (RLS activado).
- Usa el botón **"Exportar copia"** de vez en cuando para tener un backup en JSON adicional.

## Gestionar usuarios más adelante

Para añadir o quitar acceso a alguien: Supabase → Authentication → Users → Add user / Delete user. No requiere tocar código.

## Estructura del proyecto

```
supabase/
  schema.sql            # Tablas, seguridad y tiempo real — ejecutar una vez en Supabase
src/
  model.js               # Equipo, tasas de comisión, fuentes, catálogos — edítalo aquí
  supabaseClient.js        # Conexión a Supabase (lee .env)
  useAuth.js                # Login / logout
  useSupabaseStore.js        # Datos en tiempo real (clientes, inversiones, gastos)
  ui.jsx                      # Componentes visuales reutilizables
  PanelVentas.jsx               # Alta de clientes y atribución de fuente
  PanelInversion.jsx             # Inversión en ads, resumen mensual y gráfico
  PanelComisiones.jsx             # Cálculo automático de comisiones
  PanelGastos.jsx                  # Gastos operativos, resumen mensual y gráfico
  App.jsx                           # Navegación, auth gate y ensamblaje
```
