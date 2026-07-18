# Ficha científica: agente de detección de Rancha en Papa

**Cultivo:** Papa (*Solanum tuberosum*)
**Problema principal:** Rancha / tizón tardío — Agente causal: *Phytophthora infestans* (Mont.) de Bary
**Alcance de esta ficha:** diagnóstico a partir de imágenes de follaje (parte aérea), para uso como base de conocimiento de un agente automatizado.

---

## Jerarquía de fuentes

Cada afirmación de este documento está etiquetada con el nivel de la fuente que la respalda:

- **[A]** Papers revisados por pares, CIP, INIA, SENASA, FAO.
- **[B]** Manuales técnicos, tesis o documentos institucionales sin revisión por pares formal.
- **[C]** Notas de prensa, sitios comerciales o fuentes divulgativas.
- **[Diseño]** Criterio propuesto por el equipo del hackathon (no es un dato de literatura; requiere calibración propia).

---

## 1. Base científica del agente causal

- *Phytophthora infestans* no es un hongo verdadero: pertenece al reino Chromista (oomiceto), con pared celular de celulosa, micelio no septado y ciclo diploide — a diferencia de los hongos, que tienen quitina en la pared y son haploides. **[A — CIP, Torres 2002]**
- Estructuras diagnósticas de laboratorio: esporangióforos de crecimiento ilimitado, esporangios papilados (forma de limón), zoosporas biflageladas, oosporas anfígenas. **[A — CIP, Torres 2002]**
- Origen: existe evidencia histórica de la enfermedad en los Andes peruanos desde 1590 (crónica del padre Acosta sobre el altiplano del Collao), además de evidencia genética y de resistencia en papas y tomates silvestres andinos. La teoría alternativa ubica el origen en México. Ambas teorías coexisten en la literatura; el CIP documenta evidencia a favor del origen andino sin zanjar el debate de forma definitiva. **[A — CIP, Torres 2002]**
- Variabilidad del patógeno: se han descrito 13 razas y dos grupos de apareamiento (A1 y A2); a la fecha de esa publicación (2002), el grupo A2 no se había reportado en el Perú (a diferencia de la mayoría de países). **[A — CIP, Torres 2002; dato con más de 20 años, verificar vigencia con SENASA antes de asumirlo como estado actual]**

---

## 2. Síntomas visibles de rancha (follaje)

| Órgano | Síntoma | Signo diagnóstico adicional |
|---|---|---|
| **Hojas** | Manchas irregulares verde pálido a oscuro, iniciando en bordes y ápice del foliolo; evolucionan a lesiones necróticas marrón-negras con **halo amarillento** | **Pelusilla blanquecina** (esporangios) en el **envés**, coincidente con la mancha del haz |
| **Tallos** | Lesiones oscuras alargadas (pueden superar 10 cm) en tercio medio-superior, de consistencia quebradiza/vidriosa | Se rompen con facilidad al contacto con viento, maquinaria o personas |
| **Tubérculo** (confirmatorio, no primario para este agente) | Depresiones superficiales marrón claro a oscuro; al corte, necrosis granular que avanza de la periferia al centro | Al raspar la piel con cuchillo/uña, el tejido bajo la lesión es marrón |

Bajo condiciones óptimas, el follaje puede morir completamente en **10–15 días**. **[A — CIP, Torres 2002]**

---

## 3. Diferencias frente a alternariosis (*Alternaria solani*)

| Criterio | Rancha (*P. infestans*) | Alternariosis (*A. solani*) |
|---|---|---|
| Patrón de la lesión foliar | Mancha irregular con **halo amarillento** difuso | Mancha con **anillos concéntricos** bien definidos |
| Límite de la lesión | Se expande sin restricción aparente | Restringida por las **nervaduras** de la hoja |
| Signo en el envés | **Sí**: pelusilla/esporulación blanquecina visible | **No** hay esporulación visible característica |
| Velocidad de progreso | Rápida (destrucción de follaje en 10–15 días con clima favorable) | Más lenta y gradual |
| Clima que la favorece | Fresco y muy húmedo (ver sección 5) | Calor con alternancia de días lluviosos y secos |
| Variedades más afectadas | Susceptibles sin resistencia horizontal (ver sección 4) | Variedades precoces en general |
| Lesión en tubérculo | Depresión húmeda, marrón rojiza; necrosis granular al corte | Mancha circular/irregular marrón oscura, ligeramente hundida (más "seca") |

**[A — CIP, Torres 2002; CIP/FAO, Pérez & Forbes 2011]**

**Regla práctica para el agente:** si la imagen muestra halo amarillento + pelusilla blanca en envés → prioridad alta a rancha. Si muestra anillos concéntricos sin pelusilla → prioridad alta a alternariosis. Si el patrón no es claro en ninguno de los dos rasgos, no forzar la clasificación (ver sección 7).

---

## 4. Susceptibilidad de Canchán (INIA 303)

- Canchán es una de las variedades mejoradas **más sembradas y comercializadas** del Perú, con buena aceptación de mercado, pero es **susceptible a rancha**: no tiene incorporada la resistencia horizontal que sí tienen otras variedades del INIA. **[A — INIA]**
- Dato cuantitativo directo: en campos con alta humedad y alta presión del hongo, Canchán (junto con Yungay y Tomasa Tito Condemayta) requiere entre **8 y 16 aplicaciones de fungicida** por campaña, frente a solo **4 a 5 aplicaciones** en la variedad resistente Serranita (INIA 309). **[A — INIA, ficha técnica de la variedad INIA 309 – Serranita]**
- Implicación para el agente: si el usuario indica que la variedad sembrada es Canchán, la probabilidad previa (*prior*) de rancha ante síntomas ambiguos debe ajustarse **al alza** respecto a variedades con resistencia conocida (Amarilis, Serranita, Chucmarina, Pallay Poncho, Chugayna). **[Diseño, basado en el dato A anterior]**

---

## 5. Condiciones ambientales favorables

| Variable | Rango óptimo para la enfermedad |
|---|---|
| Temperatura para esporulación | 12–15 °C (óptimo), producción de esporangios más rápida a ~21 °C |
| Humedad relativa | 95–100 % (mínimo relevante: >90 %) |
| Temperatura de penetración del tejido | 10–29 °C |
| Patrón climático clásico de riesgo | Mañana lluviosa y fría (favorece liberación de zoosporas) seguida de tarde soleada (favorece dispersión de esporangios) |

**[A — CIP, Torres 2002]**

**Implicación para el agente:** si hay datos de clima reciente disponibles (humedad >90 % sostenida y temperaturas entre 12–21 °C en los últimos días), el sistema puede elevar la alerta de riesgo de rancha independientemente de la imagen, y pedir monitoreo más frecuente. **[Diseño]**

---

## 6. Manejo previo (antes de que exista una alerta del agente)

| Tipo de control | Prácticas documentadas |
|---|---|
| **Cultural** | Semilla sana; aporques altos (cubren tubérculos superficiales); eliminar plantas voluntarias y rastrojos; evitar exceso de nitrógeno; no cosechar en días de lluvia |
| **Genético / varietal** | Uso de variedades con resistencia horizontal: Amarilis (INIA 302), Serranita (INIA 309), Chucmarina (INIA 310), Pallay Poncho (INIA 311), Chugayna (INIA 333) |
| **Químico** | Alternar fungicida sistémico + de contacto; en campos de semilla, iniciar aplicaciones preventivas ~26–30 días después de la siembra (90 % de emergencia); no más de 3 aplicaciones sistémicas seguidas antes de rotar a contacto, para evitar resistencia |
| **Legal / cuarentenario** | Control del movimiento de tubérculos entre zonas, para limitar la introducción de razas o del grupo de apareamiento A2 |

**[A — CIP, Torres 2002; CIP/FAO, Pérez & Forbes 2011; INIA, Buenas Prácticas Agrícolas en el Cultivo de Papa]**

---

## 7. Umbrales de abstención fotográfica

> Esta sección **no proviene de literatura científica**: es un criterio de ingeniería propuesto para este agente, derivado de los rasgos diagnósticos de las secciones 2 y 3. Debe calibrarse con datos reales de validación antes de fijarse en producción.

El agente debería **abstenerse de dar un diagnóstico cerrado** (y en su lugar pedir otra foto o mostrar las dos hipótesis más probables) cuando:

1. **Envés no visible.** El signo más discriminante entre rancha y alternariosis (la pelusilla blanquecina) solo se ve en el envés. Si la foto es únicamente del haz, marcar el caso como diagnóstico parcial y solicitar una foto del envés.
2. **Imagen borrosa o movida** al punto de no poder distinguir el borde de la lesión (halo vs. anillo concéntrico).
3. **Iluminación extrema**: sobreexposición (satura y oculta la pelusilla blanca) o subexposición severa (oculta el halo amarillento).
4. **Encuadre insuficiente**: la lesión ocupa una fracción muy pequeña del cuadro o el foliolo está a una distancia que impide ver el patrón de la mancha con nitidez.
5. **Estadio muy temprano o atípico**: mancha pequeña sin halo definido y sin anillos concéntricos claros — patrón compartido en fases iniciales de varias enfermedades foliares (ver Fichas técnicas del documento base más extenso).
6. **Confianza del modelo por debajo de un umbral definido en el entrenamiento** (valor ilustrativo a calibrar, p. ej. <70–80 % de confianza de la clase top-1): mostrar ambas hipótesis en vez de una etiqueta única.
7. **Patrón mixto**: la imagen muestra simultáneamente rasgos de halo amarillento y de anillos concéntricos (posible coinfección o imagen con más de una hoja/enfermedad) → marcar como "revisión mixta", no forzar una sola clase.

**[Diseño]**

---

## 8. Acciones seguras para el agricultor (mientras se confirma el diagnóstico)

Acciones de bajo riesgo que son razonables **incluso si el diagnóstico final resulta ser alternariosis en vez de rancha**, porque ambas comparten componentes de manejo cultural:

- Evitar el riego por aspersión o el riego en horas de la tarde/noche durante el periodo de alerta (reduce humedad foliar prolongada).
- Mejorar el aporque si los tubérculos están superficiales.
- No aplicar fungicida de etiqueta restringida por cuenta propia sin verificar la dosis y el producto recomendado vigente; priorizar consulta técnica para la elección del producto.
- Evitar fertilización nitrogenada adicional durante el brote.
- Retirar y no dejar en el campo el follaje muy afectado si la superficie dañada es pequeña y localizada, para reducir la fuente de inóculo.
- No cosechar en días de lluvia si hay sospecha de infección activa.

**[A-informado, basado en las prácticas culturales de la sección 6; la redacción como "acciones seguras para un no-especialista" es una síntesis del equipo, no una cita textual]**

---

## 9. Escalamiento a técnico o SENASA

Recomendar derivación a un técnico agrónomo o a SENASA cuando ocurra cualquiera de estas condiciones:

- El agente activó un umbral de abstención (sección 7) de forma repetida en la misma parcela en pocos días — sugiere que el problema es real pero no clasificable solo por imagen.
- Progresión visible del daño en el campo en un lapso corto (días), compatible con los reportes de brotes agresivos de rancha documentados en el Perú (p. ej. episodios que afectaron cientos a miles de hectáreas en Huánuco en años recientes). **[C — cobertura de prensa sobre brotes; usada aquí solo como contexto de urgencia, no como base científica del agente]**
- Variedad sembrada sin resistencia conocida (como Canchán) combinada con condiciones ambientales de alto riesgo (sección 5) — situación de alta probabilidad de pérdida económica si no se interviene pronto.
- Necesidad de documentación oficial del daño (p. ej. para acceder a seguro agrario catastrófico), lo cual requiere una constatación técnica, no solo una alerta automática.
- Sospecha de un patrón atípico para el Perú (por ejemplo, comportamiento compatible con el grupo de apareamiento A2, poco común en el país según la fuente de 2002) — esto debe verificarse en laboratorio, nunca declararse por imagen.

**[A/Diseño combinados]**

---

## 10. Fuentes

**Nivel A**
- Torres, H. (2002). *Manual de las enfermedades más importantes de la papa en el Perú*. Centro Internacional de la Papa (CIP), Lima, Perú. — Base de las secciones 1, 2, 3, 5, 6.
- Pérez, W.; Forbes, G. (2011). *Guía de identificación de plagas que afectan a la papa en la zona andina*. CIP / FAO / McKnight Foundation. ISBN 978-92-9060-402-0. — Base de la sección 3.
- Instituto Nacional de Innovación Agraria (INIA). Ficha técnica *Papa INIA 309 – Serranita*. — Base del dato cuantitativo de la sección 4.
- Instituto Nacional de Innovación Agraria (INIA) / Estación Experimental Baños del Inca (2013). *Buenas Prácticas Agrícolas en el Cultivo de Papa*. — Base de la sección 6.

**Nivel C (uso limitado, solo como contexto de urgencia en la sección 9, no como base científica)**
- Cobertura de prensa sobre brotes de rancha en Huánuco (Agroperú Informa, Inforegión, Agraria.pe) — citada únicamente para justificar la urgencia de escalamiento ante progresión rápida, no para afirmaciones biológicas.

*No se usaron fuentes de Nivel B en esta ficha; todas las afirmaciones técnicas están respaldadas por Nivel A.*

---

## 11. Limitaciones y vigencia

- El dato sobre distribución del grupo de apareamiento A2 en Perú proviene de una publicación de 2002; debe confirmarse su vigencia con SENASA antes de usarse en producción.
- Esta ficha cubre solo diagnóstico foliar. La confirmación definitiva de rancha (especialmente para decisiones de alto impacto económico) requiere inspección de tubérculo o diagnóstico de laboratorio.
- Los umbrales de la sección 7 son un punto de partida de diseño, no un estándar publicado; deben ajustarse con datos reales de validación del propio proyecto.

*Fin del documento.*

