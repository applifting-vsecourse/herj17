// Stops the backend the global setup started.
export default function globalTeardown(): void {
  globalThis.integrationBackend?.kill();
}
