# Agrónomo Autónomo — arquitectura del agente

## Objetivo

Gestionar un caso de posible rancha en papa desde la fotografía inicial hasta observar mejoría,
mantener vigilancia o derivar a un técnico.

## Bucle autónomo

1. **Planificar:** parte de la foto y publica objetivo, herramientas, razones y condiciones de parada.
2. **Percibir primero:** infiere cultivo visible, lado de la hoja, pelusilla, anillos y lesiones mediante visión multimodal.
3. **Preguntar lo mínimo:** solo solicita datos que la foto no puede contener; combina avance y extensión en una pregunta de campo.
4. **Investigar:** mantiene cuatro hipótesis: rancha, alternariosis, sana y otro problema.
5. **Contrastar:** separa evidencia visual, declarada, meteorológica y científica; busca evidencia en
   contra y contradicciones.
6. **Decidir:** una política determinista emite abstención, acción, seguimiento o escalamiento.
7. **Recalcular sin repetir visión:** cada respuesta actualiza hipótesis y decisión localmente.
8. **Replanificar:** identifica la siguiente mejor foto o dato y compara seguimientos con la referencia.
9. **Comunicar:** muestra una explicación resumida y auditable, no razonamiento interno oculto.

## Protocolo de acompañamiento

El seguimiento no es un guion fijo: el agente programa cada revisión a partir de
`decision.nextReviewHours` que emite la política. Con 48 h de revisión, el Día 1 encadena
Día 3, Día 5 y así sucesivamente hasta cerrar.

1. **Línea base:** la primera foto abre el caso y programa el siguiente checkpoint.
2. **Checkpoint vencido:** al llegar la fecha, el agente exige una foto nueva del mismo foco.
3. **Comparación real:** cada ronda vuelve a ejecutar visión comparando contra la revisión
   anterior, no contra el Día 1; la foto inicial se conserva para el reporte al técnico.
4. **Iteración:** el bucle repite mientras el protocolo siga `abierto`.

Condiciones de cierre:

- **Contenido:** estado `controlado`, o dos rondas consecutivas con mejora visible.
- **Derivado:** la política escala el caso.
- **Derivado por guarda de seguridad:** tres seguimientos sin mejora clara. El agente no
  acompaña indefinidamente un foco que no cede.

### Secuencia de demo

`public/demo_seguimiento_papa_labeled` contiene las fotos de los días 1, 3, 6 y 9. El
productor sube la foto del día 0 y cada checkpoint posterior reutiliza esas imágenes:
**solo la foto está pregrabada, el análisis se ejecuta de verdad** contra el modelo y
compara con la revisión anterior.

Una vez derivado el caso, la secuencia sigue disponible para documentar el avance
destinado al técnico; el agente deja de orientar de forma autónoma pero no deja de
registrar evidencia.

### Cuota del modelo

El free tier permite 20 peticiones por día **por modelo**. `lib/agent/vision-v2.ts`
encadena modelos de respaldo (`GEMINI_VISION_FALLBACKS`) ante un 429 para que una demo
en vivo no se quede sin evaluación.

## Componentes

- `lib/data/late-blight-knowledge.ts`: afirmaciones y fuentes verificadas.
- `lib/agent/interview.ts`: entrevista adaptativa.
- `lib/agent/vision-v2.ts`: calidad, cajas, diferencial y comparación.
- `lib/agent/reasoning.ts`: hipótesis, evidencia, contradicciones y vacíos.
- `lib/agent/case-policy.ts`: umbrales y transiciones de estado.
- `lib/agent/monitoring.ts`: rondas, tendencia y condiciones de cierre del acompañamiento.
- `lib/agent/playbook.ts`: orquestación SSE.
- `app/page.tsx`: expediente móvil e historial.

## Umbrales

Calidad 0.55, confianza media 0.60 y alta 0.80. Son umbrales de producto para abstención,
no métricas de accuracy. Deben calibrarse antes de producción.

## Verificación

- TypeScript estricto y ESLint.
- Pruebas de entrevista y política.
- Build de producción.
- Smoke test real con Gemini para planificación, cajas, hipótesis y decisión.

