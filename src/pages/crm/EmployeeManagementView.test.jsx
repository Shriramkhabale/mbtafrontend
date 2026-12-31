import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EmployeeManagementView from './EmployeeManagementView';
import { apiFetch } from '../../utils/apiClient';

jest.mock('../../utils/apiClient', () => ({
  API_URL: 'http://localhost:5000',
  apiFetch: jest.fn(),
}));
jest.mock('../../utils/userPermissions', () => ({
  hasUserAccess: () => true,
  getStoredUserPermissions: () => [],
}));
jest.mock('sweetalert2', () => ({
  __esModule: true,
  default: { fire: jest.fn() },
}));

afterEach(() => {
  apiFetch.mockReset();
  localStorage.clear();
});

test('uploads a selected employee photo and saves its URL with the employee record', async () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;
  URL.createObjectURL = jest.fn(() => 'blob:employee-photo');
  URL.revokeObjectURL = jest.fn();
  apiFetch.mockImplementation((url, options = {}) => {
    if (url.includes('/upload-photo')) {
      return Promise.resolve({
        ok: true,
        status: 201,
        json: async () => ({ success: true, photoUrl: '/api/files/employee-photo-id' }),
      });
    }
    if (url === '/api/crm/employees' && options.method === 'POST') {
      return Promise.resolve({
        ok: true,
        status: 201,
        json: async () => ({
          success: true,
          employee: { employeeUid: 'MBTAR001-EMP001', fullName: 'Aseem Samlewale' },
        }),
      });
    }
    if (url.startsWith('/api/crm/employees?')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true, employees: [] }),
      });
    }
    if (url.startsWith('/api/crm/employees/fields?')) {
      return Promise.resolve({
        ok: true,
        json: async () => ({ success: true, fields: [] }),
      });
    }
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  });

  let unmount;
  try {
    ({ unmount } = render(
      <EmployeeManagementView
        user="MBTAR001"
        onBack={jest.fn()}
        userPermissions={[]}
      />
    ));

    fireEvent.click(screen.getByRole('button', { name: /Add New Employee/ }));
    fireEvent.change(screen.getByPlaceholderText('e.g. Ramesh Kumar Sharma'), {
      target: { value: 'Aseem Samlewale' },
    });
    fireEvent.change(screen.getByPlaceholderText('10-digit mobile number'), {
      target: { value: '7418529630' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Min 4 characters/), {
      target: { value: 'test-password' },
    });
    fireEvent.change(screen.getByLabelText('Profile Photo (Optional)'), {
      target: { files: [new File(['photo'], 'employee.png', { type: 'image/png' })] },
    });

    fireEvent.click(screen.getByRole('button', { name: /Save Employee/ }));

    await waitFor(() => {
      const uploadCall = apiFetch.mock.calls.find(([url]) => url.includes('/upload-photo'));
      const createCall = apiFetch.mock.calls.find(([, options]) => options?.method === 'POST' && options.body && typeof options.body === 'string');
      expect(uploadCall).toBeDefined();
      expect(uploadCall[1].body.get('photo')).toBeInstanceOf(File);
      expect(createCall).toBeDefined();
      expect(JSON.parse(createCall[1].body).photo).toBe('/api/files/employee-photo-id');
    });
  } finally {
    if (unmount) unmount();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  }
});
