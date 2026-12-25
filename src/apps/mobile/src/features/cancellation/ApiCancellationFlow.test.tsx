import { cancellationPolicy } from './ApiCancellationFlow';

const quote = {
  id: 'q', bookingId: 'booking', ticketIds: ['A02'], policyVersion: 'cancel-mvp-v1',
  feeVnd: 0, refundVnd: 0, version: 1,
};

test('only identifies an unpaid ticket when its channel and quote agree', () => {
  expect(cancellationPolicy(quote, 'PAY_LATER')).toContain('chưa thu tiền');
  expect(cancellationPolicy(quote, 'PREPAID')).not.toContain('chưa thu tiền');
  expect(cancellationPolicy(quote)).not.toContain('chưa thu tiền');
  expect(cancellationPolicy({ ...quote, feeVnd: 1000 }, 'PAY_LATER')).not.toContain('chưa thu tiền');
});

test('does not infer tiers or expose internal policy identifiers from a refund quote', () => {
  for (const feeVnd of [10000, 20000, 30000, 35000]) {
    const message = cancellationPolicy({ ...quote, feeVnd, refundVnd: 100000 - feeVnd }, 'PREPAID');
    expect(message).toContain('Số tiền hoàn');
    expect(message).not.toMatch(/%|backend|cancel-mvp/);
  }
});
