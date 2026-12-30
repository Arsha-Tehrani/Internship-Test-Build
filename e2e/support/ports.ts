/** Everything runs next to each other, so two test runs need a different PORT. */
export const APP_PORT = Number(process.env.PORT ?? 3100);
/** The same app, on a database where some houses miss a value. */
export const GAPS_PORT = APP_PORT + 1;
/** The same app, with a database that answers nothing but errors. */
export const DOWN_PORT = APP_PORT + 2;
/** The same app, with the hundreds of invented houses in data/samples/. */
export const SAMPLES_PORT = APP_PORT + 3;
export const DB_PORT = APP_PORT + 1000;
