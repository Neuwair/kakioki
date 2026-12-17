export const port = 3100;
export const baseURL = `http://localhost:${port}`;
export const isProdServer =
  process.env.CI === "true" || process.env.E2E_PROD === "1";
