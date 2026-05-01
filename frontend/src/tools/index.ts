import exampleTools from './exampleTools';
import { getWeatherAPI } from '../apiConnectors';

export interface ToolSpec {
  fn: (...args: string[]) => Promise<string>;
  description: string;
}

export const tools: Record<string, ToolSpec> = {
  getTime: {
    fn: async () => new Date().toLocaleTimeString(),
    description: 'Returns current time'
  },
  getDate: {
    fn: async () => new Date().toLocaleDateString(),
    description: 'Returns current date'
  },
  getWeather: {
    fn: async (city = 'Hyderabad') => getWeatherAPI(city),
    description: 'Fetches weather info'
  },
  ...exampleTools
};
