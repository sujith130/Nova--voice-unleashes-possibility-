export async function getWeatherAPI(city: string): Promise<string> {
  try {
    const key = process.env.REACT_APP_WEATHER_API_KEY;
    if (!key) return 'Weather API key not configured (.env)';
    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${key}&units=metric`
    );
    const data = await res.json();
    if (data?.main) return `Weather in ${city}: ${data.main.temp}°C, ${data.weather?.[0]?.description || ''}`;
    return data?.message ? `Weather API: ${data.message}` : 'City not found.';
  } catch {
    return 'Error fetching weather.';
  }
}
