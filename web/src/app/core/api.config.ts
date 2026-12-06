// Overridable at build/serve time: ng build --define COMMERCE_API_BASE_URL="'http://127.0.0.1:5085'"
declare const COMMERCE_API_BASE_URL: string | undefined;

export const apiBaseUrl: string =
  typeof COMMERCE_API_BASE_URL === 'string' ? COMMERCE_API_BASE_URL : 'http://127.0.0.1:5080';
