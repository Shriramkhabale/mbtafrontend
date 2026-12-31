import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RetailerProfileModal from './RetailerProfileModal';
import { apiFetch } from '../../utils/apiClient';

jest.mock('./WebPassDocCard', () => () => null);
jest.mock('../../utils/apiClient', () => ({
  API_URL: 'https://api.mbmitra.in',
  apiFetch: jest.fn(),
}));

const originalFetch = global.fetch;
const originalCreateObjectURL = URL.createObjectURL;

afterEach(() => {
  global.fetch = originalFetch;
  apiFetch.mockReset();
  sessionStorage.clear();
  localStorage.clear();
  URL.createObjectURL = originalCreateObjectURL;
});

test('uploads a shop logo with the sessionStorage auth token', async () => {
  sessionStorage.setItem('sessionToken', 'retailer-session-token');
  URL.createObjectURL = jest.fn(() => 'blob:shop-logo');
  global.fetch = jest.fn((url, options = {}) => {
    if (url.includes('/profile/password-status/')) {
      return Promise.resolve({ json: async () => ({ hasProfilePassword: true }) });
    }
    if (url.endsWith('/profile/verify-password')) {
      return Promise.resolve({
        json: async () => ({
          success: true,
          profile: {
            retailerDetails: {},
            shopProfile: {},
            businessGst: {},
            kycVerification: {},
            bankDetails: {},
            profileOptions: {},
          },
        }),
      });
    }
    if (url.endsWith('/api/users/profile') && options.method === 'PUT') {
      return Promise.resolve({
        json: async () => ({ success: true, shopProfile: { shopLogo: 'https://assets.example/logo.png' } }),
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  render(
    <MemoryRouter>
      <RetailerProfileModal userId="MBTAR001" onClose={jest.fn()} />
    </MemoryRouter>
  );

  fireEvent.change(screen.getByPlaceholderText('Enter your profile password'), {
    target: { value: 'profile-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Verify & Open Profile' }));
  fireEvent.click(await screen.findByRole('button', { name: /Edit Profile/ }));

  const logoFile = new File(['logo'], 'shop-logo.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText(/Upload Shop Logo/), {
    target: { files: [logoFile] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

  await waitFor(() => {
    const uploadCall = global.fetch.mock.calls.find(([, options]) => options?.method === 'PUT');
    expect(uploadCall).toBeDefined();
    expect(uploadCall[1].headers.Authorization).toBe('Bearer retailer-session-token');
    expect(uploadCall[1].body.get('shopLogo')).toBe(logoFile);
    expect(global.fetch.mock.calls.every(([url]) => url.startsWith('https://api.mbmitra.in/'))).toBe(true);
  });
});

test('loads retailer employees and previews the selected employee ID card details and photo', async () => {
  apiFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      employees: [{
        employeeUid: 'MBTAR001-EMP001',
        fullName: 'Aseem Samlewale',
        mobileNumber: '7418529630',
        designation: 'Staff',
        department: 'Customer Service',
        dob: '1999-12-19',
        joiningDate: '2026-12-30T00:00:00.000Z',
        photo: '/api/files/65f000000000000000000001',
        status: 'Active',
      }],
    }),
  });
  global.fetch = jest.fn((url) => {
    if (url.includes('/profile/password-status/')) {
      return Promise.resolve({ json: async () => ({ hasProfilePassword: true }) });
    }
    if (url.endsWith('/profile/verify-password')) {
      return Promise.resolve({
        json: async () => ({
          success: true,
          profile: {
            retailerDetails: {
              fullName: 'Retailer Name',
              retailerId: 'MBTAR001',
            },
            shopProfile: {},
            businessGst: {},
            kycVerification: {},
            bankDetails: {},
            profileOptions: {},
          },
        }),
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  render(
    <MemoryRouter>
      <RetailerProfileModal userId="MBTAR001" onClose={jest.fn()} />
    </MemoryRouter>
  );

  fireEvent.change(screen.getByPlaceholderText('Enter your profile password'), {
    target: { value: 'profile-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Verify & Open Profile' }));
  fireEvent.click(await screen.findByRole('button', { name: /Download ID Card/ }));

  const holderSelect = await screen.findByRole('combobox', { name: 'Select ID card holder' });
  await waitFor(() => expect(holderSelect).toHaveTextContent('Aseem Samlewale'));
  fireEvent.change(holderSelect, { target: { value: 'MBTAR001-EMP001' } });

  expect(screen.getByRole('heading', { name: '🪪 Employee ID Card' })).toBeInTheDocument();
  expect(screen.getByText('MBTAR001-EMP001')).toBeInTheDocument();
  expect(screen.getAllByText('Aseem Samlewale').length).toBeGreaterThan(0);
  expect(screen.getByAltText('ID card holder')).toHaveAttribute(
    'src',
    'https://api.mbmitra.in/api/files/65f000000000000000000001'
  );
  expect(apiFetch).toHaveBeenCalledWith(expect.stringContaining('/api/crm/employees?retailerId=MBTAR001'));
});

test('selects an employee for the certificate and preserves the retailer certificate option', async () => {
  apiFetch.mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      employees: [{
        employeeUid: 'MBTAR001-EMP001',
        fullName: 'Aseem Samlewale',
        designation: 'Customer Service',
        joiningDate: '2026-12-30T00:00:00.000Z',
        address: '12 Main St',
        city: 'Athani',
        state: 'Karnataka',
        pinCode: '591304',
        photo: '/api/files/65f000000000000000000001',
        status: 'Active',
      }],
    }),
  });
  global.fetch = jest.fn((url) => {
    if (url.includes('/profile/password-status/')) {
      return Promise.resolve({ json: async () => ({ hasProfilePassword: true }) });
    }
    if (url.endsWith('/profile/verify-password')) {
      return Promise.resolve({
        json: async () => ({
          success: true,
          profile: {
            retailerDetails: {
              fullName: 'Retailer Name',
              retailerId: 'MBTAR001',
              registrationDate: '2024-01-15T00:00:00.000Z',
            },
            shopProfile: {},
            businessGst: {},
            kycVerification: {},
            bankDetails: {},
            profileOptions: {},
          },
        }),
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  render(
    <MemoryRouter>
      <RetailerProfileModal userId="MBTAR001" onClose={jest.fn()} />
    </MemoryRouter>
  );

  fireEvent.change(screen.getByPlaceholderText('Enter your profile password'), {
    target: { value: 'profile-password' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Verify & Open Profile' }));
  fireEvent.click(await screen.findByRole('button', { name: /View Certificate/ }));

  const holderSelect = await screen.findByRole('combobox', { name: 'Select certificate holder' });
  await waitFor(() => expect(holderSelect).toHaveTextContent('Aseem Samlewale'));
  fireEvent.change(holderSelect, { target: { value: 'MBTAR001-EMP001' } });
  fireEvent.click(screen.getByRole('button', { name: 'Royal Navy' }));

  expect(screen.getByRole('heading', { name: '📜 Employee Certificate of Authorization' })).toBeInTheDocument();
  expect(screen.getByText('Employee ID:')).toBeInTheDocument();
  expect(screen.getByText('MBTAR001-EMP001')).toBeInTheDocument();
  expect(screen.getAllByText('Aseem Samlewale').length).toBeGreaterThan(0);
  expect(screen.getByText('12 Main St, Athani, Karnataka, 591304')).toBeInTheDocument();
  expect(screen.getByAltText('Aseem Samlewale profile')).toHaveAttribute(
    'src',
    'https://api.mbmitra.in/api/files/65f000000000000000000001'
  );

  fireEvent.change(holderSelect, { target: { value: '' } });
  expect(screen.getByRole('heading', { name: '📜 Retailer Certificate of Authorization' })).toBeInTheDocument();
  expect(screen.getAllByText('Retailer Name').length).toBeGreaterThan(0);
  expect(screen.getByText('Agent Id:')).toBeInTheDocument();
});
