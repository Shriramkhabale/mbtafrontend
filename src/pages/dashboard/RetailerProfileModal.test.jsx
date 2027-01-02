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

test('uploads retailer profile photo and shop logo as separate assets', async () => {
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
        json: async () => ({
          success: true,
          retailerProfileImage: 'https://assets.example/retailer-profile.png',
          shopProfile: { shopLogo: 'https://assets.example/logo.png' },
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
  fireEvent.click(await screen.findByRole('button', { name: /Edit Profile/ }));

  const logoFile = new File(['logo'], 'shop-logo.png', { type: 'image/png' });
  const retailerPhotoFile = new File(['retailer-photo'], 'retailer-profile.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText(/Upload Shop Logo/), {
    target: { files: [logoFile] },
  });
  fireEvent.change(screen.getByLabelText(/Upload Retailer Profile Photo/), {
    target: { files: [retailerPhotoFile] },
  });
  fireEvent.click(screen.getAllByRole('button', { name: 'Save Changes' })[0]);

  await waitFor(() => {
    const uploadCall = global.fetch.mock.calls.find(([, options]) => options?.method === 'PUT');
    expect(uploadCall).toBeDefined();
    expect(uploadCall[1].headers.Authorization).toBe('Bearer retailer-session-token');
    expect(uploadCall[1].body.get('shopLogo')).toBe(logoFile);
    expect(uploadCall[1].body.get('retailerProfileImage')).toBe(retailerPhotoFile);
    expect(global.fetch.mock.calls.every(([url]) => url.startsWith('https://api.mbmitra.in/'))).toBe(true);
  });
});

test('shows the local development OTP when setting a profile password', async () => {
  global.fetch = jest.fn((url) => {
    if (url.includes('/profile/password-status/')) {
      return Promise.resolve({ json: async () => ({ hasProfilePassword: false }) });
    }
    if (url.endsWith('/api/users/profile/send-otp')) {
      return Promise.resolve({
        json: async () => ({
          success: true,
          message: 'Development OTP generated. SMS was not sent.',
          developmentOtp: '123456',
          maskedMobile: '******1674',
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

  fireEvent.click(await screen.findByRole('button', { name: 'Set Password' }));

  expect(await screen.findByText('Development OTP: 123456 (SMS was not sent).')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('Enter 6-digit OTP')).toBeInTheDocument();
});

test('View Shop opens an editable preview and saves custom public business fields', async () => {
  global.fetch = jest.fn((url, options = {}) => {
    if (url.includes('/profile/password-status/')) {
      return Promise.resolve({ json: async () => ({ hasProfilePassword: true }) });
    }
    if (url.endsWith('/profile/verify-password')) {
      return Promise.resolve({
        json: async () => ({
          success: true,
          profile: {
            retailerDetails: {
              agencyName: 'Bright Star Travels',
              retailerId: 'MBTAR001',
              profileImage: '/api/files/retailer-profile-id',
            },
            shopProfile: {
              shopDisplayName: 'Bright Star Travels',
              businessCategory: 'Travel',
              shopLogo: '/api/files/shop-logo-id',
              shopAddress: 'Main Road',
              city: 'Pune',
              shopPhone: '9876543210',
              publicProfileSlug: 'bright-star-travels-mbtar001',
              publicProfileFields: [],
              socialLinks: {},
            },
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
        ok: true,
        json: async () => ({
          success: true,
          shopProfile: {
            shopDisplayName: 'Bright Star Travels',
            publicProfileSlug: 'bright-star-travels-mbtar001',
            publicProfileFields: [{ name: 'Opening Hours', value: '9 AM - 6 PM' }],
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
  fireEvent.click(await screen.findByRole('button', { name: 'View Shop' }));
  expect(screen.getByRole('dialog', { name: 'Shop Profile' })).toBeInTheDocument();
  expect(screen.getByLabelText('SHAREABLE SHOP LINK')).toHaveValue(`${window.location.origin}/shop/bright-star-travels-mbtar001`);
  const retailerImageUrl = 'https://api.mbmitra.in/api/files/retailer-profile-id';
  const shopLogoUrl = 'https://api.mbmitra.in/api/files/shop-logo-id';
  expect(screen.getByAltText('Retailer Profile')).toHaveAttribute('src', retailerImageUrl);
  expect(screen.getByAltText('Bright Star Travels')).toHaveAttribute('src', shopLogoUrl);
  expect(retailerImageUrl).not.toBe(shopLogoUrl);

  fireEvent.click(screen.getByRole('button', { name: 'Edit Shop Profile' }));
  fireEvent.click(screen.getByRole('button', { name: '+ Add field' }));
  fireEvent.change(screen.getByLabelText('Custom field name 1'), { target: { value: 'Opening Hours' } });
  fireEvent.change(screen.getByLabelText('Custom field value 1'), { target: { value: '9 AM - 6 PM' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Shop Profile' }));

  await waitFor(() => {
    const saveCall = global.fetch.mock.calls.find(([, options]) => options?.method === 'PUT');
    expect(saveCall).toBeDefined();
    expect(JSON.parse(saveCall[1].body.get('publicProfileFields'))).toEqual([
      { name: 'Opening Hours', value: '9 AM - 6 PM' },
    ]);
  });
  expect(await screen.findByText('Shop profile saved.')).toBeInTheDocument();
  expect(screen.getByText('Opening Hours')).toBeInTheDocument();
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
            shopProfile: { city: 'Sangli' },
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
  expect(holderSelect).toHaveTextContent('MBTAR001');
  fireEvent.change(holderSelect, { target: { value: 'MBTAR001-EMP001' } });

  expect(screen.getByRole('heading', { name: '📜 Employee Certificate of Authorization' })).toBeInTheDocument();
  expect(screen.getByText(/Employee ID: MBTAR001-EMP001/)).toBeInTheDocument();
  expect(screen.getByText(/Employee: Aseem Samlewale/)).toBeInTheDocument();
  expect(screen.getByText('City: Athani')).toBeInTheDocument();
  expect(screen.getByAltText('Aseem Samlewale profile')).toHaveAttribute(
    'src',
    'https://api.mbmitra.in/api/files/65f000000000000000000001'
  );

  fireEvent.change(holderSelect, { target: { value: '' } });
  expect(screen.getByRole('heading', { name: '📜 Retailer Certificate of Authorization' })).toBeInTheDocument();
  expect(screen.getAllByText('Retailer Name').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Sangli').length).toBeGreaterThan(0);
  const retailerId = screen.getAllByText('MBTAR001', { exact: true })
    .find((element) => element.style.overflow === 'visible');
  expect(retailerId).toBeDefined();
});
