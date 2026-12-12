/** A business rule was broken; the message is safe to show to the coach. */
export class ServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ServiceError";
  }
}
