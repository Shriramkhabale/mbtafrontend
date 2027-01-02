import { render, screen } from '@testing-library/react';
import App from './App';

jest.mock('./pages/login/Login', () => () => <div>Login page</div>);
jest.mock('./pages/dashboard/Dashboard', () => () => <div>Dashboard page</div>);
jest.mock('./pages/dashboard/PublicRetailerProfile', () => () => <div>Public shop profile</div>);
jest.mock('./pages/feedback/PublicFeedbackPage', () => () => null);
jest.mock('./pages/admin/AdminPanel', () => () => null);
jest.mock('./pages/admin/AdminLogin', () => () => null);
jest.mock('./pages/pancard/ETDSResultPage', () => () => null);

test('renders the authenticated dashboard on the recharge route', () => {
  localStorage.setItem('currentUser', 'test-user');
  window.history.pushState({}, '', '/recharge');

  render(<App />);

  expect(screen.getByText('Dashboard page')).toBeInTheDocument();
  expect(screen.queryByText('Login page')).not.toBeInTheDocument();
});

test('renders the login component on the registration route', () => {
  window.history.pushState({}, '', '/register');

  render(<App />);

  expect(screen.getByText('Login page')).toBeInTheDocument();
  expect(window.location.pathname).toBe('/register');
});

test('renders the public shop profile on the slug route', () => {
  window.history.pushState({}, '', '/shop/bright-star-mbtar001');

  render(<App />);

  expect(screen.getByText('Public shop profile')).toBeInTheDocument();
});
afterEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});
