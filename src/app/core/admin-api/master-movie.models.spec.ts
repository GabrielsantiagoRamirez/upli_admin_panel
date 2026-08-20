import {
  canApproveMovieRequest, canCancelMovieRequest, canReserveMovieRequest,
  MovieRequestStatus, validateMovieAliases, validateMovieIdempotencyKey,
} from './master-movie.models';

describe('master movie contracts', () => {
  it('exige igualdad entre aliases cuando ambos se envían', () => {
    expect(validateMovieAliases({ chatId: 1, conversationId: 2, tickets: 2, ticketCount: 2 }, true))
      .toContain('deben coincidir');
    expect(validateMovieAliases({ chatId: 1, conversationId: 1, tickets: 2, ticketCount: 3 }, true))
      .toContain('deben coincidir');
    expect(validateMovieAliases({ chatId: 1, conversationId: 1, tickets: 2, ticketCount: 2 }, true)).toBeNull();
  });

  it('aplica máquina de estados de request', () => {
    expect(canApproveMovieRequest(MovieRequestStatus.Pending)).toBeTrue();
    expect(canCancelMovieRequest(MovieRequestStatus.Approved)).toBeTrue();
    expect(canCancelMovieRequest(MovieRequestStatus.Reserved)).toBeFalse();
    expect(canReserveMovieRequest(MovieRequestStatus.Approved)).toBeTrue();
  });

  it('valida idempotencia Movie 8..100', () => {
    expect(validateMovieIdempotencyKey('1234567')).not.toBeNull();
    expect(validateMovieIdempotencyKey('12345678')).toBeNull();
    expect(validateMovieIdempotencyKey('x'.repeat(101))).not.toBeNull();
  });
});
