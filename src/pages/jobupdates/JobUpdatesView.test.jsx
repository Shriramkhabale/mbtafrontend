import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import JobUpdatesView from './JobUpdatesView';

const response = (data) => ({
  ok: true,
  status: 200,
  headers: { get: () => 'application/json' },
  json: async () => data
});
const job = {
  _id: '663000000000000000000001',
  title: 'Assistant Recruitment',
  category: 'Central Government Jobs',
  state: 'Karnataka',
  department: 'Public Service Commission',
  qualification: 'Degree',
  summary: 'Applications are open.',
  lastDate: '2027-01-30',
  sourceName: 'FreeJobAlert.com',
  sourceUrl: 'https://www.freejobalert.com/example/',
  officialNotificationUrl: 'https://example.gov.in/notice.pdf',
  applicationUrl: 'https://example.gov.in/apply',
  isBookmarked: false
};

test('searches published MB Mitra jobs and opens verified details', async () => {
  sessionStorage.setItem('sessionToken', 'jobs-retailer-session');
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response({ jobs: [job], count: 1, hasMore: false }))
    .mockResolvedValueOnce(response({ jobs: [job], count: 1, hasMore: false }))
    .mockResolvedValueOnce(response({ job }))
    .mockResolvedValueOnce(response({ bookmarked: true }));

  render(<JobUpdatesView />);
  expect(await screen.findByRole('heading', { name: 'Assistant Recruitment' })).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('State'), { target: { value: 'Karnataka' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search Jobs' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
  expect(global.fetch.mock.calls[1][0]).toContain('/api/mb-mitra-jobs?');
  expect(global.fetch.mock.calls[1][0]).toContain('state=Karnataka');

  expect(await screen.findByRole('link', { name: 'Source: FreeJobAlert.com' })).toHaveAttribute(
    'href',
    'https://www.freejobalert.com/example/'
  );
  expect(global.fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer jobs-retailer-session');

  fireEvent.click(screen.getByRole('button', { name: 'View details' }));
  expect(await screen.findByText('FreeJobAlert listing')).toBeInTheDocument();
  expect(await screen.findByText(/details have not been independently verified/)).toBeInTheDocument();
  expect(screen.getAllByText('Applications are open.').length).toBeGreaterThan(0);
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3));
  expect(screen.getByRole('link', { name: 'Official Notification' })).toHaveAttribute(
    'href',
    'https://example.gov.in/notice.pdf'
  );

  fireEvent.click(screen.getByRole('button', { name: '☆ Save' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(4));
  expect(global.fetch.mock.calls[3][1].method).toBe('PUT');
  expect(global.fetch.mock.calls[3][0]).toContain('/bookmark');

  sessionStorage.removeItem('sessionToken');
});

test('loads all active jobs without optional filters and explains an empty unfiltered result', async () => {
  global.fetch = jest.fn().mockResolvedValue(response({ jobs: [], count: 0, hasMore: false }));

  render(<JobUpdatesView />);

  expect(await screen.findByText('No active published admin-entered jobs are currently available.')).toBeInTheDocument();
  expect(global.fetch.mock.calls[0][0]).toContain('/api/mb-mitra-jobs?page=1&limit=20');
  expect(global.fetch.mock.calls[0][0]).toContain('source=admin');
  expect(global.fetch.mock.calls[0][0]).not.toMatch(/(?:q|qualification|state|department|category|dateFrom|dateTo|bookmarked)=/);
});

test('explains when the Jobs API returns an HTML error page', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 404,
    headers: { get: () => 'text/html; charset=utf-8' },
    json: async () => { throw new SyntaxError('Unexpected token <'); }
  });

  render(<JobUpdatesView />);

  expect(await screen.findByRole('alert')).toHaveTextContent(
    'The Jobs API returned HTTP 404 with text/html; charset=utf-8 instead of JSON.'
  );
  expect(screen.getByRole('alert')).toHaveTextContent('Check that the backend Jobs routes are deployed');
});

test('loads published FreeJobAlert entries from their dedicated source', async () => {
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response({ jobs: [], count: 0, hasMore: false }))
    .mockResolvedValueOnce(response({ jobs: [job], count: 1, hasMore: false }));

  render(<JobUpdatesView />);
  const sourceTabs = screen.getByRole('navigation', { name: 'Job sources' });
  const categoryTabs = screen.getByRole('navigation', { name: 'Job categories' });
  expect(sourceTabs.compareDocumentPosition(categoryTabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Admin-entered jobs' })).toHaveAttribute('aria-pressed', 'true');
  await screen.findByText('No active published admin-entered jobs are currently available.');
  fireEvent.click(screen.getByRole('button', { name: 'FreeJobAlert' }));

  expect(await screen.findByRole('heading', { name: 'Assistant Recruitment' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'FreeJobAlert' })).toHaveAttribute('aria-pressed', 'true');
  expect(global.fetch.mock.calls[1][0]).toContain('/api/mb-mitra-jobs?');
  expect(global.fetch.mock.calls[1][0]).toContain('source=freejobalert');
  expect(screen.getByText(/fetched and published automatically/)).toBeInTheDocument();
});

test('loads local and SarkariMap listings together from All sources', async () => {
  const sarkariMapJob = {
    title: 'SarkariMap Assistant Recruitment',
    slug: 'assistant-recruitment',
    category: 'LatestJob',
    state: 'Karnataka',
    applicationDeadline: '14 January 2027',
    url: 'https://sarkarimap.org/job/assistant-recruitment'
  };
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response({ jobs: [], count: 0, hasMore: false }))
    .mockResolvedValueOnce(response({ jobs: [job], count: 1, hasMore: false }))
    .mockResolvedValueOnce(response({ results: [sarkariMapJob], count: 1, hasMore: false }));

  render(<JobUpdatesView />);
  await screen.findByText('No active published admin-entered jobs are currently available.');
  fireEvent.click(screen.getByRole('button', { name: 'All sources' }));

  expect(await screen.findByRole('heading', { name: 'Assistant Recruitment' })).toBeInTheDocument();
  expect(await screen.findByRole('heading', { name: sarkariMapJob.title })).toBeInTheDocument();
  expect(global.fetch.mock.calls[1][0]).toContain('/api/mb-mitra-jobs?page=1&limit=10');
  expect(global.fetch.mock.calls[1][0]).not.toContain('source=');
  expect(global.fetch.mock.calls[2][0]).toContain('/api/job-updates/jobs?page=1&limit=10');
  expect(screen.getByRole('link', { name: 'Source: SarkariMap' })).toHaveAttribute('href', sarkariMapJob.url);
});

test('loads category jobs immediately from the category quick links', async () => {
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response({ jobs: [job], count: 1, hasMore: false }))
    .mockResolvedValueOnce(response({ jobs: [job], count: 1, hasMore: false }));

  render(<JobUpdatesView />);
  expect(await screen.findByRole('heading', { name: 'Assistant Recruitment' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Exam Results' }));

  expect(await screen.findByRole('button', { name: 'Exam Results' })).toHaveAttribute('aria-pressed', 'true');
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(2));
  expect(global.fetch.mock.calls[1][0]).toContain('category=Exam+Results');

  fireEvent.click(screen.getByRole('button', { name: 'All categories' }));
  await waitFor(() => expect(global.fetch).toHaveBeenCalledTimes(3));
  expect(global.fetch.mock.calls[2][0]).not.toMatch(/category=/);
});

test('loads open SarkariMap jobs and renders provider details without retailer bookmarks', async () => {
  const providerJob = {
    title: 'SarkariMap Assistant Recruitment',
    slug: 'assistant-recruitment',
    category: 'LatestJob',
    state: 'Karnataka',
    applicationDeadline: '14 January 2027',
    postDateLabel: 'New',
    isOpen: true,
    url: 'https://sarkarimap.org/job/assistant-recruitment'
  };
  global.fetch = jest.fn()
    .mockResolvedValueOnce(response({ jobs: [], count: 0, hasMore: false }))
    .mockResolvedValueOnce(response({ results: [providerJob], count: 1, hasMore: false }));

  render(<JobUpdatesView />);
  await screen.findByText('No active published admin-entered jobs are currently available.');
  fireEvent.click(screen.getByRole('button', { name: 'SarkariMap' }));

  expect(await screen.findByRole('heading', { name: providerJob.title })).toBeInTheDocument();
  expect(global.fetch.mock.calls[1][0]).toContain('/api/job-updates/jobs?page=1&limit=20');
  expect(screen.getByRole('link', { name: 'Source: SarkariMap' })).toHaveAttribute('href', providerJob.url);
  expect(screen.getByText('Last date: 14 January 2027')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: '☆ Save' })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'View details' }));
  expect(screen.getByText('SarkariMap listing')).toBeInTheDocument();
});
