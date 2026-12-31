import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RechargeView from './RechargeView';

jest.mock('sweetalert2', () => ({
  __esModule: true,
  default: { mixin: () => ({ fire: jest.fn() }) }
}));

const originalFetch = global.fetch;

const operatorsResponse = {
  ok: true,
  json: async () => ({
    success: true,
    operators: {
      MOBILE_PREPAID: {
        A: { name: 'Airtel', category: 'prepaid' },
        RC: { name: 'Reliance Jio', category: 'prepaid' }
      }
    }
  })
};

const circlesResponse = {
  ok: true,
  json: async () => ({
    success: true,
    circles: [
      { code: '0', name: 'Unknown / Pan India' },
      { code: '13', name: 'Andhra Pradesh', planCircleCode: '49' },
      { code: '5', name: 'Delhi', planCircleCode: '10' },
      { code: '1', name: 'Punjab', planCircleCode: '02' }
    ]
  })
};

test('loads operators from the backend catalogue and allows selecting one', async () => {
  global.fetch = jest.fn()
    .mockResolvedValueOnce(operatorsResponse)
    .mockResolvedValueOnce(circlesResponse);

  render(<RechargeView />);

  const operator = await screen.findByRole('button', { name: /Reliance Jio/i });
  fireEvent.click(operator);

  expect(operator).toHaveAttribute('aria-pressed', 'true');
});

test('detects and selects the operator and circle when the mobile number loses focus', async () => {
  sessionStorage.setItem('sessionToken', 'retailer-session-token');
  global.fetch = jest.fn()
    .mockResolvedValueOnce(operatorsResponse)
    .mockResolvedValueOnce(circlesResponse)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        operatorCode: 'A',
        operatorName: 'AIRTEL',
        circleName: 'Andhra Pradesh',
        circleCode: '13'
      })
    });

  render(<RechargeView />);
  const numberInput = await screen.findByPlaceholderText('Enter phone number');
  fireEvent.change(numberInput, { target: { value: '8125943396' } });
  fireEvent.blur(numberInput);

  expect(await screen.findByText('Detected: AIRTEL · Andhra Pradesh')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Airtel/i })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('combobox')).toHaveValue('13');

  const detectCall = global.fetch.mock.calls.find(([url]) =>
    url.includes('/api/a1topup/detect-operator')
  );
  expect(detectCall[1].headers.Authorization).toBe('Bearer retailer-session-token');
});

test('sends recharge with the retailer session token and parses the API response', async () => {
  sessionStorage.setItem('sessionToken', 'retailer-session-token');
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        operators: {
          MOBILE_PREPAID: {
            RC: { name: 'Reliance Jio', category: 'prepaid' }
          }
        }
      })
    })
    .mockResolvedValueOnce(circlesResponse)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        status: 'Success',
        transaction: { status: 'Success' }
      })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, transactions: [] })
    });

  render(<RechargeView walletBalance={100} />);

  fireEvent.click(await screen.findByRole('button', { name: /Reliance Jio/i }));
  fireEvent.change(screen.getByPlaceholderText('Enter phone number'), {
    target: { value: '9876543210' }
  });
  fireEvent.change(screen.getByPlaceholderText('Enter amount (minimum ₹10)'), {
    target: { value: '20' }
  });
  fireEvent.click(screen.getByRole('button', { name: /Submit Recharge/i }));

  await waitFor(() => {
    const rechargeCall = global.fetch.mock.calls.find(([url]) =>
      url.includes('/api/a1topup/recharge')
    );
    expect(rechargeCall).toBeDefined();
    expect(rechargeCall[1].headers.Authorization).toBe('Bearer retailer-session-token');
    expect(rechargeCall[1].headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(rechargeCall[1].body)).toEqual({
      number: '9876543210',
      amount: 20,
      operatorcode: 'RC',
      circlecode: '0'
    });
  });
});

test('allows checking a pending order without submitting another recharge', async () => {
  sessionStorage.setItem('sessionToken', 'retailer-session-token');
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ success: true, operators: {} })
    })
    .mockResolvedValueOnce(circlesResponse)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        transactions: [{
          orderid: 'MBT123',
          status: 'Pending',
          amount: 20,
          operator: 'Reliance Jio',
          number: '9876543210',
          createdAt: new Date().toISOString()
        }]
      })
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        walletBalance: 80,
        transaction: {
          orderid: 'MBT123',
          status: 'Success',
          amount: 20,
          operator: 'Reliance Jio',
          number: '9876543210'
        }
      })
    });

  render(<RechargeView walletBalance={80} />);
  fireEvent.click(await screen.findByRole('button', { name: /Recharge History/i }));
  fireEvent.click(await screen.findByRole('button', { name: /Check Status/i }));

  await waitFor(() => {
    const statusCall = global.fetch.mock.calls.find(([url]) =>
      url.includes('/api/a1topup/status')
    );
    expect(statusCall).toBeDefined();
    expect(statusCall[1].headers.Authorization).toBe('Bearer retailer-session-token');
    expect(JSON.parse(statusCall[1].body)).toEqual({ orderid: 'MBT123' });
    expect(screen.getByText('Success')).toBeInTheDocument();
  });
});

test('fetches prepaid plans on demand and selecting one fills the amount', async () => {
  sessionStorage.setItem('sessionToken', 'retailer-session-token');
  global.fetch = jest.fn()
    .mockResolvedValueOnce(operatorsResponse)
    .mockResolvedValueOnce(circlesResponse)
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        success: true,
        operator: 'Reliance Jio',
        circle: 'Delhi',
        isSandbox: true,
        canSelect: true,
        groups: {
          'Recommended Packs': [
            { rs: 239, validity: '28 days', desc: '1.5 GB/day' }
          ]
        }
      })
    });

  render(<RechargeView walletBalance={100} />);
  fireEvent.click(await screen.findByRole('button', { name: /Reliance Jio/i }));
  await screen.findByRole('option', { name: 'Delhi (5)' });
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: 'View Plans' }));

  const planBenefit = await screen.findByText('1.5 GB/day');
  expect(planBenefit).toBeInTheDocument();
  const planCall = global.fetch.mock.calls.find(([url]) => url.includes('/api/a1topup/plans'));
  expect(planCall[1].headers.Authorization).toBe('Bearer retailer-session-token');
  expect(JSON.parse(planCall[1].body)).toEqual({ operatorcode: 'RC', circlecode: '5' });

  fireEvent.click(planBenefit.closest('button'));
  expect(screen.getByPlaceholderText('Enter amount (minimum ₹10)')).toHaveValue(239);
});

afterEach(() => {
  sessionStorage.removeItem('sessionToken');
  if (originalFetch) {
    global.fetch = originalFetch;
  } else {
    delete global.fetch;
  }
});
