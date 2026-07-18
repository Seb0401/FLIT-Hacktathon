// Paso 2 del playbook (CLAUDE.md §4): clima vía Open-Meteo por GPS (ADR-2).
// API pública, gratuita, sin key — dato verificable en vivo frente al jurado.

export interface DailyForecast {
  date: string;
  maxTempC: number;
  minTempC: number;
  meanRelativeHumidityPct: number;
  precipitationMm: number;
}

export interface WeatherForecast {
  available: boolean;
  days: DailyForecast[];
  blightRiskNote: string | null;
}

const OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast";

// Humedad alta + temperatura templada favorece la propagación de rancha (Phytophthora infestans).
function assessBlightRisk(days: DailyForecast[]): string | null {
  if (days.length === 0) return null;

  const highRiskDays = days.filter(
    (d) => d.meanRelativeHumidityPct > 90 && d.maxTempC >= 12 && d.minTempC <= 21
  );

  if (highRiskDays.length === 0) {
    return "El pronóstico no supera simultáneamente los rangos de vigilancia usados para posible rancha.";
  }

  return `${highRiskDays.length} de los próximos ${days.length} días superan los rangos de humedad y temperatura usados para elevar la vigilancia de posible rancha; esto no confirma enfermedad.`;
}

export async function getWeatherForecast(params: {
  latitude: number;
  longitude: number;
}): Promise<WeatherForecast> {
  const url = new URL(OPEN_METEO_URL);
  url.searchParams.set("latitude", params.latitude.toString());
  url.searchParams.set("longitude", params.longitude.toString());
  url.searchParams.set(
    "daily",
    "temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_sum"
  );
  url.searchParams.set("forecast_days", "7");
  url.searchParams.set("timezone", "auto");

  try {
    const response = await fetch(url.toString(), {
      // Degradación amable si el clima falla en vivo (CLAUDE.md §7): nunca lanzar sin capturar.
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return { available: false, days: [], blightRiskNote: null };
    }

    const data = await response.json();
    const daily = data.daily;

    const days: DailyForecast[] = daily.time.map((date: string, i: number) => ({
      date,
      maxTempC: daily.temperature_2m_max[i],
      minTempC: daily.temperature_2m_min[i],
      meanRelativeHumidityPct: daily.relative_humidity_2m_mean[i],
      precipitationMm: daily.precipitation_sum[i],
    }));

    return { available: true, days, blightRiskNote: assessBlightRisk(days) };
  } catch {
    return { available: false, days: [], blightRiskNote: null };
  }
}
