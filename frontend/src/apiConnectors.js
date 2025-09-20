export async function getWeatherAPI(city) {
  try {
    const key = process.env.REACT_APP_WEATHER_API_KEY;
    if (!key) return "Weather API key not configured (.env)";
    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${key}&units=metric`
    );
    const data = await res.json();
    if (data && data.main) return `Weather in ${city}: ${data.main.temp}°C, ${data.weather?.[0]?.description || ''}`;
    if (data && data.message) return `Weather API: ${data.message}`;
    return "City not found.";
  } catch (e) {
    return "Error fetching weather.";
  }
}
