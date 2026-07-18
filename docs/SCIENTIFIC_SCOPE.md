# Alcance científico y seguridad

La aplicación ofrece un **triaje visual preliminar**, no un diagnóstico confirmado. Una foto de
follaje no confirma problemas de tubérculo, raíz, suelo o laboratorio. La v1 no afirma detectar
verruga, nematodos, roña, pudriciones internas ni prescribe agroquímicos.

## Corpus versionado

La base del agente está en `docs/ficha_rancha_hackathon.md`. Sus fuentes principales fueron
verificadas en los repositorios oficiales de CIP e INIA y se estructuraron por afirmación en
`lib/data/late-blight-knowledge.ts`:

- CIP, Torres (2002), *Manual de las enfermedades más importantes de la papa en el Perú*.
- CIP/FAO, Pérez y Forbes (2011), *Guía de identificación de plagas que afectan a la papa en la zona andina*.
- INIA, ficha de la variedad INIA 309 – Serranita.
- INIA, *Buenas prácticas agrícolas en el cultivo de papa* (2013).

Las señales A pueden apoyar hipótesis. Los umbrales de confianza, pesos de hipótesis y reglas de
diálogo siguen marcados como **Diseño**: son heurísticas transparentes, no exactitud científica.

## Límites de seguridad

- La visión solo describe follaje y localiza manchas visibles.
- El envés se solicita como evidencia discriminante cuando falta.
- La coexistencia de señales de rancha y alternariosis se marca como patrón mixto.
- El clima eleva vigilancia, pero nunca confirma la enfermedad.
- Progresión rápida, gran extensión, empeoramiento o evidencia fuera de alcance activa derivación.
- La selección y dosis de productos queda en manos de un profesional.

Antes de un piloto de campo se necesita validación de un ingeniero agrónomo, evaluación con fotos
locales independientes y calibración de umbrales con un conjunto de prueba etiquetado.
