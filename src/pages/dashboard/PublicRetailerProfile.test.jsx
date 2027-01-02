import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PublicRetailerProfile from './PublicRetailerProfile';

jest.mock('../../utils/apiClient', () => ({ API_URL: 'https://api.example.test' }));
jest.mock('../../utils/employeePhoto', () => ({ resolveEmployeePhotoUrl: (value) => value }));

afterEach(() => {
  global.fetch.mockReset();
});

test('loads the public shop by slug and renders only the business profile fields', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      success: true,
      publicProfile: {
        retailerId: 'MBTAR001',
        publicProfileSlug: 'bright-star-travels-mbtar001',
        shopDisplayName: 'Bright Star Travels',
        businessCategory: 'Travel',
        businessDescription: 'Travel and document services.',
        shopLogo: '',
        shopAddress: 'Main Road',
        shopPhone: '9876543210',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        publicProfileFields: [{ name: 'Opening Hours', value: '9 AM - 6 PM' }],
        socialLinks: {},
      },
    }),
  });

  render(
    <MemoryRouter initialEntries={['/shop/bright-star-travels-mbtar001']}>
      <Routes>
        <Route path="/shop/:slug" element={<PublicRetailerProfile />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByRole('heading', { name: 'Bright Star Travels' })).toBeInTheDocument();
  expect(screen.getByText('Main Road, Pune, Maharashtra, 411001')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '9876543210' })).toHaveAttribute('href', 'tel:9876543210');
  expect(screen.getByText('Opening Hours')).toBeInTheDocument();
  expect(screen.getByText('9 AM - 6 PM')).toBeInTheDocument();
  expect(global.fetch).toHaveBeenCalledWith(
    'https://api.example.test/api/users/public-profile/slug/bright-star-travels-mbtar001'
  );
  expect(screen.queryByText(/wallet|pan/i)).not.toBeInTheDocument();
});
