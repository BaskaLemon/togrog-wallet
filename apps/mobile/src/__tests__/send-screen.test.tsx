import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import SendScreen from '@/app/(tabs)/send';
import { ApiError } from '@/lib/api';

const mockRequest = jest.fn();
jest.mock('@/lib/session', () => ({ useSession: () => ({ api: { request: mockRequest } }) }));
jest.mock('expo-crypto', () => {
  let n = 0;
  return { randomUUID: () => `key-${++n}` };
});

beforeEach(() => mockRequest.mockReset());

async function fillAndReview(recipient: string, amount: string) {
  await fireEvent.changeText(screen.getByLabelText('Recipient'), recipient);
  await fireEvent.changeText(screen.getByLabelText('Amount (₮)'), amount);
  await fireEvent.press(screen.getByRole('button', { name: 'Review' }));
}

describe('Send screen', () => {
  it('shows the masked recipient, sends with an idempotency key, then shows a receipt', async () => {
    mockRequest
      .mockResolvedValueOnce({ name: 'Saraa D.' })
      .mockResolvedValueOnce({ transactionId: 't1', amount: 12000, balance: 38000, replayed: false });
    await render(<SendScreen />);

    await fillAndReview('9911 2233', '12,000');
    expect(await screen.findByTestId('recipient-name')).toHaveTextContent('Saraa D.');
    expect(mockRequest).toHaveBeenCalledWith('/wallet/recipient', { query: { phone: '99112233' } });

    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Sent 12,000 ₮ to Saraa D.')).toBeTruthy();
    expect(screen.getByText('New balance 38,000 ₮')).toBeTruthy();
    expect(mockRequest).toHaveBeenLastCalledWith('/wallet/transfers', {
      method: 'POST',
      body: { toPhone: '99112233', amount: 12000, note: undefined, idempotencyKey: expect.stringMatching(/^key-/) },
    });
  });

  it('validates before calling the API', async () => {
    await render(<SendScreen />);
    await fillAndReview('nope', '-5');
    expect(screen.getByText('Enter an email or an 8-digit phone number')).toBeTruthy();
    expect(screen.getByText('Enter a whole amount above zero')).toBeTruthy();
    expect(mockRequest).not.toHaveBeenCalled();
  });

  it('explains an unknown recipient', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(404, 'Not found'));
    await render(<SendScreen />);
    await fillAndReview('ghost@test.mn', '100');
    expect(await screen.findByText('No Tögrög wallet uses that email or phone')).toBeTruthy();
  });

  it('keeps the same idempotency key when retrying a failed send', async () => {
    mockRequest
      .mockResolvedValueOnce({ name: 'Saraa D.' })
      .mockRejectedValueOnce(new TypeError('Network mockRequest failed'))
      .mockResolvedValueOnce({ transactionId: 't1', amount: 500, balance: 100, replayed: true });
    await render(<SendScreen />);

    await fillAndReview('saraa@test.mn', '500');
    await screen.findByTestId('recipient-name');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText(/you will not be charged twice/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Sent 500 ₮ to Saraa D.');
    const keys = mockRequest.mock.calls.filter(([path]) => path === '/wallet/transfers').map(([, opts]) => opts.body.idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it('asks for the password when the API wants it, then sends it with the same key', async () => {
    mockRequest
      .mockResolvedValueOnce({ name: 'Saraa D.' })
      .mockRejectedValueOnce(new ApiError(403, 'Enter your password to send 500,000 ₮ or more', 'STEP_UP_REQUIRED'))
      .mockResolvedValueOnce({ transactionId: 't1', amount: 600000, balance: 0, replayed: false });
    await render(<SendScreen />);
    await fillAndReview('saraa@test.mn', '600000');
    await screen.findByTestId('recipient-name');
    expect(screen.queryByLabelText('Your password')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Enter your password to send 500,000 ₮ or more')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Your password'), 'correct-horse-battery');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Sent 600,000 ₮ to Saraa D.');

    const sends = mockRequest.mock.calls.filter(([path]) => path === '/wallet/transfers').map(([, opts]) => opts.body);
    expect(sends[0].password).toBeUndefined();
    expect(sends[1]).toMatchObject({ password: 'correct-horse-battery', idempotencyKey: sends[0].idempotencyKey });
  });

  it('shows the API reason when a transfer is refused', async () => {
    mockRequest
      .mockResolvedValueOnce({ name: 'Saraa D.' })
      .mockRejectedValueOnce(new ApiError(422, 'Insufficient balance', 'INSUFFICIENT_FUNDS'));
    await render(<SendScreen />);
    await fillAndReview('saraa@test.mn', '999999');
    await screen.findByTestId('recipient-name');
    await fireEvent.press(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(screen.getByText('Insufficient balance')).toBeTruthy());
  });
});
