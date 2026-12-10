/** An error whose message is safe to show to the caller, with the HTTP status it maps to. */
export class AppError extends Error {
  constructor(public readonly status: 400 | 404, message: string) {
    super(message);
    this.name = "AppError";
  }
}
export const notFound = (what: string) => new AppError(404, `Unknown ${what}`);
export const badRequest = (message: string) => new AppError(400, message);
