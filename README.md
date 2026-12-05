# Kórtex UCuenca 🧠⚗️

**Plataforma Neuro-Académica, Estadística y Curricular Offline-First** creada para los estudiantes de la **Universidad de Cuenca** (precargada al 100% con las carreras de la **Facultad de Ciencias Químicas**: *Bioquímica y Farmacia*, *Ingeniería Química*, *Ingeniería Ambiental* e *Ingeniería Industrial*, y abierta para agregar cualquier carrera).

## Características Principales

1. **Sistema Oficial UCuenca (25 · 20 · 25 · 30) Editable:**
   - **Aprovechamiento I (25 pts)** y **Aprovechamiento II (25 pts)** completamente personalizables por puntos o porcentajes según cada docente.
   - **Examen Interciclo (20 pts)** y **Examen Final (30 pts)** fijos por reglamento.
   - Validación exacta del **Candado 30/70** (habilitación a Examen Final), **Candado 12/30** (mínimo 40% obligatorio en Final/Suspensión) e instancia de **Examen de Suspensión**.
2. **Simulador Estadístico Monte Carlo (5,000+ iteraciones):**
   - Estima probabilidad real de aprobación directa, probabilidad de ir a suspensión, percentiles crítico/realista/optimista y **Palanca de Puntos** (qué evaluación pendiente sube más tu probabilidad de aprobar).
3. **Malla Interactiva, Repetidores y Regularidad:**
   - Grafo dirigido de prerrequisitos ciclo por ciclo, detector de cuellos de botella, control de **2ª y 3ª matrícula**, semáforo de **Estudiante Regular (>= 60% créditos)** y alerta preventiva del **límite del 30% de gratuidad**.
4. **Laboratorio de Neurociencia y Sílabos:**
   - Protocolos basados en evidencia según la naturaleza cognitiva de la asignatura (*Interleaving*, *Active Recall*, doble codificación pre-laboratorio).
   - **Temporizador Ultradiano (50/75/90 min)** con micro-pausas de 10 segundos (*Efecto Gap Hipocampal*) y guía de **Suspiro Fisiológico** ante ansiedad de evaluación (*Modo Rescate Prefrontal — Ley de Yerkes-Dodson*).
   - **Cola de Repetición Espaciada (Curva de Ebbinghaus 1-3-7-16 días)** e **Importador Híbrido de Sílabos PDF** (heurístico local gratuito + opción con IA Gemini).
5. **Plantillas Compartibles de Paralelo (`KTX-...`) y Resiliencia Offline-First:**
   - Persistencia instantánea en el navegador/celular (`IndexedDB` + Service Worker PWA) incluso cuando falla el internet o el SGA, más esquema listo para nube multi-estudiante en `supabase/schema.sql`.

## Comandos Rápidos

```powershell
# Iniciar servidor de desarrollo
npm.cmd run dev

# Ejecutar pruebas unitarias automatizadas
npm.cmd run test

# Compilar versión de producción
npm.cmd run build
```
