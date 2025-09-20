import exampleTools from './exampleTools';
import { getWeatherAPI } from '../apiConnectors';

export async function getTime() {
  return new Date().toLocaleTimeString();
}

export async function getDate() {
  return new Date().toLocaleDateString();
}

export async function getWeather(city = "Hyderabad") {
  return await getWeatherAPI(city);
}

export const tools = {
  getTime: { fn: getTime, description: "Returns current time" },
  getDate: { fn: getDate, description: "Returns current date" },
  getWeather: { fn: getWeather, description: "Fetches real weather info" },
  ...exampleTools,
};
