// Where people can support the developer. Empty: no button is shown anywhere.
// Only a full https address counts, for example https://ko-fi.com/name
export const SUPPORT_URL = '';
export const canSupport = () => /^https:\/\/[^\s/]+\.[^\s/]+/.test(SUPPORT_URL);
