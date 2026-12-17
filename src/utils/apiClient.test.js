import { getApiBaseUrl } from './apiClient';

const originalApiUrl = process.env.REACT_APP_API_URL;
const originalLocationDescriptor = Object.getOwnPropertyDescriptor(window, 'location');

const setHostname = (hostname) => {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { hostname },
  });
};

afterEach(() => {
  if (originalApiUrl === undefined) {
    delete process.env.REACT_APP_API_URL;
  } else {
    process.env.REACT_APP_API_URL = originalApiUrl;
  }
  Object.defineProperty(window, 'location', originalLocationDescriptor);
});

test('does not use a localhost API override from a public site', () => {
  process.env.REACT_APP_API_URL = 'http://localhost:5000';
  setHostname('one.mbmitra.in');

  expect(getApiBaseUrl()).toBe('https://api.mbmitra.in');
});

test('keeps localhost API configuration during local development', () => {
  process.env.REACT_APP_API_URL = 'http://localhost:5000';
  setHostname('localhost');

  expect(getApiBaseUrl()).toBe('http://localhost:5000');
});
