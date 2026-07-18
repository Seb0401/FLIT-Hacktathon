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

## Componentes

- `lib/data/late-blight-knowledge.ts`: afirmaciones y fuentes verificadas.
- `lib/agent/interview.ts`: entrevista adaptativa.
- `lib/agent/vision-v2.ts`: calidad, cajas, diferencial y comparación.
- `lib/agent/reasoning.ts`: hipótesis, evidencia, contradicciones y vacíos.
- `lib/agent/case-policy.ts`: umbrales y transiciones de estado.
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

