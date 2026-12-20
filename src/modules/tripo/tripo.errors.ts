export const TripoErrorKind = {
  non_retryable: 'non_retryable' as const,
  retryable: 'retryable' as const,
} as const;

export type TripoErrorKind = typeof TripoErrorKind[keyof typeof TripoErrorKind];

export class TripoError extends Error {
  public readonly kind: TripoErrorKind;
  public readonly code?: number;
  public readonly httpStatus?: number;
  public readonly tripoMessage?: string;

  constructor(params: {
    message: string;
    kind: TripoErrorKind;
    code?: number;
    httpStatus?: number;
    tripoMessage?: string;
  }) {
    super(params.message);
    this.name = 'TripoError';
    this.kind = params.kind;
    this.code = params.code;
    this.httpStatus = params.httpStatus;
    this.tripoMessage = params.tripoMessage;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}