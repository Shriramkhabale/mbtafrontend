import React, { useEffect, useMemo, useState } from 'react';
import './JobUpdatesView.css';
import { apiFetch } from '../../utils/apiClient';
import { ALL_INDIAN_STATES } from '../../utils/indiaData';

const PAGE_SIZE = 20;
const CATEGORY_OPTIONS = [
  'Central Government Jobs',
  'Karnataka Government Jobs',
  'State Government Jobs',
  'Banking Jobs',
  'Railway Jobs',
  'Police & Defence Jobs',
  'Teaching Jobs',
  'PSU Jobs',
  'Admit Cards',
  'Exam Results',
  'Answer Keys'
];
const JOB_SOURCE_OPTIONS = [
  { value: 'all', label: 'All sources' },
  { value: 'admin', label: 'Admin-entered jobs' },
  { value: 'freejobalert', label: 'FreeJobAlert' },
  { value: 'sarkarimap', label: 'SarkariMap' }
];
const EMPTY_FILTERS = {
  q: '',
  qualification: '',
  state: '',
  department: '',
  category: '',
  dateFrom: '',
  dateTo: '',
  bookmarked: false
};

const getSessionHeaders = () => {
  const token = sessionStorage.getItem('sessionToken') || localStorage.getItem('sessionToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const safeExternalUrl = (value) => {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
};

const isFreeJobAlertJob = (job) => {
  const sourceUrl = safeExternalUrl(job && job.sourceUrl);
  if (!sourceUrl) return false;
  const hostname = new URL(sourceUrl).hostname.toLowerCase();
  return hostname === 'freejobalert.com' || hostname.endsWith('.freejobalert.com');
};

const readJobsApiResponse = async (response) => {
  const contentType = response.headers && response.headers.get('content-type');
  if (contentType && !contentType.toLowerCase().includes('application/json')) {
    throw new Error(
      `The Jobs API returned HTTP ${response.status} with ${contentType} instead of JSON. ` +
      'Check that the backend Jobs routes are deployed and the /api proxy points to the API server.'
    );
  }
  return response.json();
};

const normalizeSarkariMapJob = (job) => {
  if (!job || typeof job !== 'object' || typeof job.slug !== 'string' || typeof job.title !== 'string') {
    throw new Error('SarkariMap returned an unexpected job listing.');
  }
  return {
    _id: `sarkarimap:${job.slug}`,
    provider: 'sarkarimap',
    title: job.title,
    category: typeof job.category === 'string' ? job.category : 'SarkariMap Jobs',
    state: typeof job.state === 'string' ? job.state : '',
    lastDate: typeof job.applicationDeadline === 'string' ? job.applicationDeadline : '',
    postDateLabel: typeof job.postDateLabel === 'string' ? job.postDateLabel : '',
    sourceName: 'SarkariMap',
    sourceUrl: safeExternalUrl(job.url) || `https://sarkarimap.org/job/${encodeURIComponent(job.slug)}`
  };
};

const formatStateName = (state) => state
  .toLowerCase()
  .replace(/\b\w/g, (letter) => letter.toUpperCase())
  .replace(/\b(And|Of)\b/g, (word) => word.toLowerCase());

const JobUpdatesView = () => {
  const [jobSource, setJobSource] = useState('admin');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(filters);
  const [page, setPage] = useState(1);
  const [jobs, setJobs] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedJob, setSelectedJob] = useState(null);
  const [bookmarkBusy, setBookmarkBusy] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const isSarkariMap = jobSource === 'sarkarimap';
    const isAllSources = jobSource === 'all';
    const requestLimit = isAllSources ? PAGE_SIZE / 2 : PAGE_SIZE;
    const query = new URLSearchParams({
      page: String(page),
      limit: String(requestLimit),
      ...(appliedFilters.state ? { state: appliedFilters.state } : {}),
      ...(appliedFilters.category ? { category: appliedFilters.category } : {}),
      ...(appliedFilters.dateFrom ? { dateFrom: appliedFilters.dateFrom } : {}),
      ...(appliedFilters.dateTo ? { dateTo: appliedFilters.dateTo } : {}),
      ...(!isSarkariMap && appliedFilters.q.trim() ? { q: appliedFilters.q.trim() } : {}),
      ...(!isSarkariMap && appliedFilters.qualification.trim() ? { qualification: appliedFilters.qualification.trim() } : {}),
      ...(!isSarkariMap && appliedFilters.department.trim() ? { department: appliedFilters.department.trim() } : {}),
      ...(!isSarkariMap && appliedFilters.bookmarked ? { bookmarked: 'true' } : {}),
      ...(!isSarkariMap && !isAllSources ? { source: jobSource } : {})
    });
    const sarkariMapQuery = new URLSearchParams({
      page: String(page),
      limit: String(requestLimit),
      ...(appliedFilters.state ? { state: appliedFilters.state } : {}),
      ...(appliedFilters.category ? { category: appliedFilters.category } : {}),
      ...(appliedFilters.dateFrom ? { dateFrom: appliedFilters.dateFrom } : {}),
      ...(appliedFilters.dateTo ? { dateTo: appliedFilters.dateTo } : {})
    });

    const loadJobs = async () => {
      setLoading(true);
      setError('');
      setSelectedJob(null);
      setJobs([]);
      setHasMore(false);
      try {
        if (isAllSources) {
          const [localResponse, sarkariMapResponse] = await Promise.all([
            apiFetch(`/api/mb-mitra-jobs?${query}`, {
              headers: getSessionHeaders(),
              signal: controller.signal
            }),
            appliedFilters.bookmarked
              ? Promise.resolve(null)
              : apiFetch(`/api/job-updates/jobs?${sarkariMapQuery}`, {
                headers: getSessionHeaders(),
                signal: controller.signal
              })
          ]);
          const localData = await readJobsApiResponse(localResponse);
          if (!localResponse.ok) throw new Error(localData.message || 'Unable to load MB Mitra Jobs.');
          if (!Array.isArray(localData.jobs)) throw new Error('The Jobs service returned an unexpected response.');

          let sarkariMapJobs = [];
          let sarkariMapHasMore = false;
          if (sarkariMapResponse) {
            const sarkariMapData = await readJobsApiResponse(sarkariMapResponse);
            if (!sarkariMapResponse.ok) throw new Error(sarkariMapData.message || 'Unable to load MB Mitra Jobs.');
            if (!Array.isArray(sarkariMapData.results)) throw new Error('SarkariMap returned an unexpected response.');
            sarkariMapJobs = sarkariMapData.results.map(normalizeSarkariMapJob);
            sarkariMapHasMore = Boolean(sarkariMapData.hasMore);
          }

          setJobs([...localData.jobs, ...sarkariMapJobs]);
          setHasMore(Boolean(localData.hasMore || sarkariMapHasMore));
          return;
        }

        const endpoint = isSarkariMap ? '/api/job-updates/jobs' : '/api/mb-mitra-jobs';
        const response = await apiFetch(`${endpoint}?${query}`, {
          headers: getSessionHeaders(),
          signal: controller.signal
        });
        const data = await readJobsApiResponse(response);
        if (!response.ok) throw new Error(data.message || 'Unable to load MB Mitra Jobs.');
        if (isSarkariMap) {
          if (!Array.isArray(data.results)) throw new Error('SarkariMap returned an unexpected response.');
          setJobs(data.results.map(normalizeSarkariMapJob));
          setHasMore(Boolean(data.hasMore));
          return;
        }
        if (!Array.isArray(data.jobs)) throw new Error('The Jobs service returned an unexpected response.');
        setJobs(data.jobs);
        setHasMore(Boolean(data.hasMore));
      } catch (loadError) {
        if (loadError.name !== 'AbortError') setError(loadError.message || 'Unable to load MB Mitra Jobs.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    loadJobs();
    return () => controller.abort();
  }, [appliedFilters, jobSource, page]);

  const applyFilters = (event) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters, q: filters.q.trim(), qualification: filters.qualification.trim(), department: filters.department.trim() });
  };

  const selectCategory = (category) => {
    setFilters(previous => ({ ...previous, category }));
    setAppliedFilters(previous => ({ ...previous, category }));
    setPage(1);
  };

  const changeJobSource = (source) => {
    setJobSource(source);
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const loadJobDetails = async (job) => {
    if (job.provider === 'sarkarimap') {
      setSelectedJob(job);
      return;
    }
    try {
      const response = await apiFetch(`/api/mb-mitra-jobs/${encodeURIComponent(job._id)}`, {
        headers: getSessionHeaders()
      });
      const data = await readJobsApiResponse(response);
      if (!response.ok) throw new Error(data.message || 'Unable to load job details.');
      setSelectedJob(data.job);
    } catch (detailError) {
      setError(detailError.message || 'Unable to load job details.');
    }
  };

  const toggleBookmark = async (job) => {
    setBookmarkBusy(job._id);
    setError('');
    try {
      const method = job.isBookmarked ? 'DELETE' : 'PUT';
      const response = await apiFetch(`/api/mb-mitra-jobs/${encodeURIComponent(job._id)}/bookmark`, {
        method,
        headers: getSessionHeaders()
      });
      const data = await readJobsApiResponse(response);
      if (!response.ok) throw new Error(data.message || 'Unable to update saved jobs.');
      setJobs(previous => previous
        .map(item => item._id === job._id ? { ...item, isBookmarked: data.bookmarked } : item)
        .filter(item => !appliedFilters.bookmarked || item.isBookmarked));
      setSelectedJob(previous => previous && previous._id === job._id
        ? { ...previous, isBookmarked: data.bookmarked }
        : previous);
    } catch (bookmarkError) {
      setError(bookmarkError.message || 'Unable to update saved jobs.');
    } finally {
      setBookmarkBusy('');
    }
  };

  const detailRows = useMemo(() => {
    if (!selectedJob) return [];
    return [
      ['Department', selectedJob.department],
      ['Category', selectedJob.category],
      ['State', selectedJob.state],
      ['Vacancies', selectedJob.vacancies],
      ['Qualification', selectedJob.qualification],
      ['Age limit', selectedJob.ageLimit],
      ['Application fee', selectedJob.fee],
      ['Application start', selectedJob.applicationStartDate],
      ['Last date', selectedJob.lastDate],
      ['Exam date', selectedJob.examDate],
      ['Source', selectedJob.sourceName],
      ['Source published', selectedJob.sourcePublishedAt ? new Date(selectedJob.sourcePublishedAt).toLocaleDateString() : '']
    ].filter(([, value]) => value);
  }, [selectedJob]);
  const hasAppliedFilters = Boolean(
    appliedFilters.q ||
    appliedFilters.qualification ||
    appliedFilters.state ||
    appliedFilters.department ||
    appliedFilters.category ||
    appliedFilters.dateFrom ||
    appliedFilters.dateTo ||
    appliedFilters.bookmarked
  );
  const isSarkariMapSource = jobSource === 'sarkarimap';
  const isFreeJobAlertSource = jobSource === 'freejobalert';

  return (
    <main className="job-updates-page">
      <header className="job-updates-header">
        <div>
          <span className="job-updates-eyebrow">
            {isSarkariMapSource
              ? 'SarkariMap job listings'
              : isFreeJobAlertSource
                ? 'FreeJobAlert job listings'
                : 'Government job updates and recruitment information'}
          </span>
          <h1>MB Mitra Jobs</h1>
          <p>{isSarkariMapSource
            ? 'Browse open job listings provided by SarkariMap.'
            : isFreeJobAlertSource
              ? 'Browse job listings fetched from the FreeJobAlert feed.'
            : 'Browse verified vacancies, admit cards, results, and answer keys.'}</p>
        </div>
      </header>

      <nav className="job-updates-source-links" aria-label="Job sources">
        <span>Browse by source</span>
        <div>
          {JOB_SOURCE_OPTIONS.map(source => (
            <button
              type="button"
              key={source.value}
              className={jobSource === source.value ? 'is-active' : ''}
              aria-pressed={jobSource === source.value}
              onClick={() => changeJobSource(source.value)}
            >
              {source.label}
            </button>
          ))}
        </div>
      </nav>

      {!isSarkariMapSource && (
        <nav className="job-updates-category-links" aria-label="Job categories">
            <span>Browse by category</span>
            <div>
              <button
                type="button"
                className={!appliedFilters.category ? 'is-active' : ''}
                aria-pressed={!appliedFilters.category}
                onClick={() => selectCategory('')}
              >
                All categories
              </button>
              {CATEGORY_OPTIONS.map(category => (
                <button
                  type="button"
                  key={category}
                  className={appliedFilters.category === category ? 'is-active' : ''}
                  aria-pressed={appliedFilters.category === category}
                  onClick={() => selectCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
        </nav>
      )}

      <form className="job-updates-filters" onSubmit={applyFilters}>
        <label>Search jobs
          <input disabled={isSarkariMapSource} value={filters.q} onChange={event => setFilters({ ...filters, q: event.target.value })} placeholder="Title, department, or details" />
        </label>
        <label>Qualification
          <input disabled={isSarkariMapSource} value={filters.qualification} onChange={event => setFilters({ ...filters, qualification: event.target.value })} placeholder="e.g. 10th, Degree" />
        </label>
        <label>State
          <select value={filters.state} onChange={event => setFilters({ ...filters, state: event.target.value })}>
            <option value="">All states</option>
            {ALL_INDIAN_STATES.map(state => {
              const label = formatStateName(state);
              return <option key={state} value={label}>{label}</option>;
            })}
          </select>
        </label>
        <label>Department
          <input disabled={isSarkariMapSource} value={filters.department} onChange={event => setFilters({ ...filters, department: event.target.value })} placeholder="Department name" />
        </label>
        <label>Category
          <select value={filters.category} onChange={event => setFilters({ ...filters, category: event.target.value })}>
            <option value="">All categories</option>
            {CATEGORY_OPTIONS.map(category => <option key={category}>{category}</option>)}
          </select>
        </label>
        <label>Last date from<input type="date" value={filters.dateFrom} onChange={event => setFilters({ ...filters, dateFrom: event.target.value })} /></label>
        <label>Last date to<input type="date" value={filters.dateTo} onChange={event => setFilters({ ...filters, dateTo: event.target.value })} /></label>
        <label className="job-updates-open-filter">
          <input type="checkbox" disabled={isSarkariMapSource} checked={filters.bookmarked} onChange={event => setFilters({ ...filters, bookmarked: event.target.checked })} />
          Saved jobs only
        </label>
        <button type="submit">Search Jobs</button>
      </form>

      <p className="job-updates-cost-note">
        {isSarkariMapSource
          ? 'SarkariMap listings are provided by the external source. Confirm details through the official notification before applying.'
          : jobSource === 'all'
            ? 'Listings from all available job sources are shown together. Confirm details through the official notification before applying.'
          : jobSource === 'freejobalert'
            ? 'FreeJobAlert feed entries are fetched and published automatically. Confirm details through the official notification before applying.'
            : 'Listings are reviewed before publication. MB Mitra One is an independent information platform, not a government recruitment authority.'}
      </p>
      {error && <div className="job-updates-alert" role="alert">{error}</div>}
      {loading ? <div className="job-updates-empty" role="status">Loading jobs…</div> : (
        <div className="job-updates-content">
          <section className="job-updates-list" aria-label="Published job listings">
            {jobs.length === 0 ? (
              <div className="job-updates-empty">
                {isSarkariMapSource
                  ? hasAppliedFilters
                    ? 'No open SarkariMap jobs matched these filters.'
                    : 'No open jobs are currently available from SarkariMap.'
                  : hasAppliedFilters
                    ? 'No active published jobs matched these filters.'
                    : jobSource === 'all'
                      ? 'No active published jobs are currently available from any source.'
                    : jobSource === 'freejobalert'
                      ? 'No active published FreeJobAlert jobs are currently available.'
                      : 'No active published admin-entered jobs are currently available.'}
              </div>
            ) : jobs.map(job => (
              <article className="job-updates-card" key={job._id}>
                <div className="job-updates-card-top">
                  <span className="job-updates-category">{job.category}</span>
                  {job.lastDate && <span className="job-updates-status is-open">Last date: {job.lastDate}</span>}
                </div>
                <h2>{job.title}</h2>
                <div className="job-updates-meta">
                  {job.department && <span>{job.department}</span>}
                  {job.state && <span>{job.state}</span>}
                  {job.qualification && <span>{job.qualification}</span>}
                  {job.postDateLabel && <span>{job.postDateLabel}</span>}
                </div>
                {job.summary && <p className="job-updates-summary">{job.summary}</p>}
                <div className="job-updates-card-actions">
                  <button type="button" onClick={() => loadJobDetails(job)}>View details</button>
                  {!job.provider && (
                    <button
                      type="button"
                      className="job-updates-save-button"
                      disabled={bookmarkBusy === job._id}
                      onClick={() => toggleBookmark(job)}
                    >
                      {job.isBookmarked ? '★ Saved' : '☆ Save'}
                    </button>
                  )}
                  {safeExternalUrl(job.applicationUrl) && (
                    <a href={safeExternalUrl(job.applicationUrl)} target="_blank" rel="noopener noreferrer">Official Apply Link</a>
                  )}
                  {safeExternalUrl(job.sourceUrl) && (
                    <a href={safeExternalUrl(job.sourceUrl)} target="_blank" rel="noopener noreferrer">Source: {job.sourceName}</a>
                  )}
                </div>
              </article>
            ))}

            <nav className="job-updates-pagination" aria-label="Job listing pages">
              <button type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}>Previous</button>
              <span>Page {page}</span>
              <button type="button" onClick={() => setPage(current => current + 1)} disabled={!hasMore}>Next</button>
            </nav>
          </section>

          <aside className="job-updates-details" aria-live="polite">
            {!selectedJob ? (
              <div className="job-updates-empty">Select a job to view its details.</div>
            ) : (
              <div className="job-updates-detail-card">
                <span className="job-updates-eyebrow">
                  {selectedJob.provider === 'sarkarimap'
                    ? 'SarkariMap listing'
                    : isFreeJobAlertJob(selectedJob)
                      ? 'FreeJobAlert listing'
                      : 'Verified listing'}
                </span>
                <h2>{selectedJob.title}</h2>
                {selectedJob.summary && <p>{selectedJob.summary}</p>}
                <dl>
                  {detailRows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
                <div className="job-updates-detail-links">
                  {safeExternalUrl(selectedJob.officialNotificationUrl) && (
                    <a href={safeExternalUrl(selectedJob.officialNotificationUrl)} target="_blank" rel="noopener noreferrer">Official Notification</a>
                  )}
                  {safeExternalUrl(selectedJob.applicationUrl) && (
                    <a href={safeExternalUrl(selectedJob.applicationUrl)} target="_blank" rel="noopener noreferrer">Official Apply Link</a>
                  )}
                  {safeExternalUrl(selectedJob.sourceUrl) && (
                    <a href={safeExternalUrl(selectedJob.sourceUrl)} target="_blank" rel="noopener noreferrer">Source: {selectedJob.sourceName}</a>
                  )}
                </div>
                <p className="job-updates-verification-note">
                  {selectedJob.provider === 'sarkarimap'
                    ? 'This listing is provided by SarkariMap. Confirm details through the official notification before applying.'
                    : isFreeJobAlertJob(selectedJob)
                      ? 'This listing was fetched from FreeJobAlert and published automatically. Its details have not been independently verified; confirm them through the official notification before applying.'
                      : 'Information checked before publication. Always confirm details in the official notification.'}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}
    </main>
  );
};

export default JobUpdatesView;
