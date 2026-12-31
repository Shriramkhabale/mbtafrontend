import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../../../utils/apiClient';
import './AdminJobsPage.css';

const CATEGORIES = [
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
  'Answer Keys',
  'Uncategorized'
];
const STATUSES = ['pending_verification', 'draft', 'approved', 'published', 'expired', 'archived', 'rejected'];
const EMPTY_JOB = {
  title: '',
  summary: '',
  department: '',
  category: 'Uncategorized',
  state: '',
  vacancies: '',
  qualification: '',
  ageLimit: '',
  fee: '',
  applicationStartDate: '',
  lastDate: '',
  examDate: '',
  officialNotificationUrl: '',
  applicationUrl: '',
  sourceName: 'MB Mitra One (Manual)',
  sourceUrl: '',
  sourcePublishedAt: ''
};
const DEFAULT_SETTINGS = {
  newJobs: true,
  admitCards: true,
  results: true,
  answerKeys: true,
  lastDateReminders: true,
  reminderDaysBefore: 1
};

const getAdminToken = () => sessionStorage.getItem('adminSessionToken') ||
  localStorage.getItem('adminSessionToken') ||
  sessionStorage.getItem('sessionToken') ||
  localStorage.getItem('sessionToken');

const statusLabel = (value) => String(value || '').replace(/_/g, ' ');

const AdminJobsPage = () => {
  const navigate = useNavigate();
  const [tab, setTab] = useState('jobs');
  const [statusFilter, setStatusFilter] = useState('pending_verification');
  const [jobs, setJobs] = useState([]);
  const [sources, setSources] = useState([]);
  const [runs, setRuns] = useState([]);
  const [auditLog, setAuditLog] = useState([]);
  const [auditJobTitle, setAuditJobTitle] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [form, setForm] = useState(EMPTY_JOB);
  const [editingId, setEditingId] = useState('');
  const [editingJob, setEditingJob] = useState(null);
  const [sourceForm, setSourceForm] = useState({
    name: 'FreeJobAlert.com',
    feedUrl: 'https://www.freejobalert.com/feed/',
    intervalMinutes: 60,
    permissionConfirmed: false,
    articleDetailsPermissionConfirmed: false,
    enabled: false
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const headers = useMemo(() => ({
    Authorization: `Bearer ${getAdminToken() || ''}`,
    'Content-Type': 'application/json'
  }), []);

  useEffect(() => {
    const adminAuth = sessionStorage.getItem('adminAuth') || localStorage.getItem('adminAuth');
    const role = sessionStorage.getItem('userRole') || localStorage.getItem('userRole');
    if (adminAuth !== 'true' || !['admin', 'staff'].includes(String(role || '').toLowerCase())) {
      navigate('/admin-login', { replace: true });
      return;
    }
    setIsAuthenticated(true);
  }, [navigate]);

  const request = useCallback(async (path, options = {}) => {
    const response = await apiFetch(path, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || 'The Jobs request failed.');
    return data;
  }, [headers]);

  const loadJobs = useCallback(async () => {
    const query = new URLSearchParams({ status: statusFilter, limit: '100' });
    const data = await request(`/api/mb-mitra-jobs/admin/jobs?${query}`);
    setJobs(data.jobs || []);
  }, [request, statusFilter]);

  const loadSources = useCallback(async () => {
    const [sourceData, runData] = await Promise.all([
      request('/api/mb-mitra-jobs/admin/sources'),
      request('/api/mb-mitra-jobs/admin/runs?limit=20')
    ]);
    setSources(sourceData.sources || []);
    setRuns(runData.runs || []);
  }, [request]);

  const loadSettings = useCallback(async () => {
    const settingsData = await request('/api/mb-mitra-jobs/admin/settings');
    setSettings({ ...DEFAULT_SETTINGS, ...(settingsData.settings?.notifications || {}) });
  }, [request]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (tab === 'jobs') await loadJobs();
      else if (tab === 'sources') await loadSources();
      else await loadSettings();
    } catch (loadError) {
      setError(loadError.message || 'Unable to load MB Mitra Jobs.');
    } finally {
      setLoading(false);
    }
  }, [loadJobs, loadSettings, loadSources, tab]);

  useEffect(() => {
    if (isAuthenticated) load();
  }, [isAuthenticated, load]);

  const resetForm = () => {
    setForm(EMPTY_JOB);
    setEditingId('');
    setEditingJob(null);
  };

  const saveJob = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const data = await request(
        editingId ? `/api/mb-mitra-jobs/admin/jobs/${editingId}` : '/api/mb-mitra-jobs/admin/jobs',
        {
          method: editingId ? 'PATCH' : 'POST',
          body: JSON.stringify(form)
        }
      );
      setMessage(editingId ? 'Job draft updated.' : 'Job saved as a draft.');
      setJobs(previous => {
        const next = editingId
          ? previous.map(job => job._id === editingId ? data.job : job)
          : [data.job, ...previous];
        return next.filter(job => !statusFilter || job.status === statusFilter);
      });
      resetForm();
    } catch (saveError) {
      setError(saveError.message || 'Unable to save the job.');
    } finally {
      setSaving(false);
    }
  };

  const runJobAction = async (job, action, body = {}) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await request(`/api/mb-mitra-jobs/admin/jobs/${job._id}/${action}`, {
        method: 'POST',
        body: JSON.stringify(body)
      });
      const nextStatusFilter = action === 'verify' && body.approved ? 'approved' : statusFilter;
      if (nextStatusFilter !== statusFilter) setStatusFilter(nextStatusFilter);
      setMessage(action === 'verify' && body.approved
        ? 'Job verified and approved. Click “Publish to retailers” in the Approved queue to make it visible.'
        : action === 'publish' && result.notificationResults?.failed
          ? 'Job published, but one or more retailer alerts failed. Check server logs.'
          : action === 'publish'
            ? 'Job published and is now available to retailers.'
            : `Job ${action.replace(/_/g, ' ')} successfully.`);
      setJobs(previous => previous
        .map(item => item._id === job._id ? result.job : item)
        .filter(item => !nextStatusFilter || item.status === nextStatusFilter));
    } catch (actionError) {
      setError(actionError.message || 'Unable to update this job.');
    } finally {
      setSaving(false);
    }
  };

  const submitForVerification = (job) => {
    if (window.confirm(`Submit "${job.title}" for verification?`)) {
      runJobAction(job, 'submit');
    }
  };

  const verifyJob = (job, approved) => {
    const reason = window.prompt(approved ? 'Verification notes (optional):' : 'Reason for rejection:');
    if (reason === null) return;
    if (!approved && !reason.trim()) {
      setError('Enter a reason before rejecting a job.');
      return;
    }
    runJobAction(job, 'verify', { approved, reason: reason.trim() });
  };

  const publishJob = (job) => {
    if (window.confirm(`Publish "${job.title}" to retailer dashboards?`)) {
      runJobAction(job, 'publish');
    }
  };

  const editJob = (job) => {
    setForm(Object.fromEntries(Object.keys(EMPTY_JOB).map(key => [
      key,
      key === 'sourcePublishedAt' && job[key] ? new Date(job[key]).toISOString().slice(0, 10) : job[key] || ''
    ])));
    setEditingId(job._id);
    setEditingJob(job);
    setTab('jobs');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const extendJob = (job) => {
    const lastDate = window.prompt('New official last date (YYYY-MM-DD):', job.lastDate || '');
    if (lastDate === null) return;
    const reason = window.prompt('Reason (confirm the official notice was checked):');
    if (reason === null) return;
    runJobAction(job, 'extend', { lastDate, reason, officialNoticeChecked: true });
  };

  const closeJob = (job) => {
    const reason = window.prompt('Reason for closing (confirm the official notice was checked):');
    if (reason === null) return;
    runJobAction(job, 'close', { reason, officialNoticeChecked: true });
  };

  const viewAudit = async (job) => {
    setAuditLoading(true);
    setAuditJobTitle(job.title);
    setError('');
    try {
      const data = await request(`/api/mb-mitra-jobs/admin/jobs/${job._id}/audit`);
      setAuditLog(data.audit || []);
    } catch (auditError) {
      setError(auditError.message || 'Unable to load job audit history.');
    } finally {
      setAuditLoading(false);
    }
  };

  const addSource = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await request('/api/mb-mitra-jobs/admin/sources', {
        method: 'POST',
        body: JSON.stringify(sourceForm)
      });
      setMessage('Authorized RSS source added.');
      setSourceForm(previous => ({
        ...previous,
        enabled: false,
        permissionConfirmed: false,
        articleDetailsPermissionConfirmed: false
      }));
      await loadSources();
    } catch (sourceError) {
      setError(sourceError.message || 'Unable to add RSS source.');
    } finally {
      setSaving(false);
    }
  };

  const updateSource = async (source, patch) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await request(`/api/mb-mitra-jobs/admin/sources/${source._id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch)
      });
      await loadSources();
      setMessage('RSS source updated.');
    } catch (sourceError) {
      setError(sourceError.message || 'Unable to update RSS source.');
    } finally {
      setSaving(false);
    }
  };

  const runSource = async (source) => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const data = await request(`/api/mb-mitra-jobs/admin/sources/${source._id}/run`, { method: 'POST', body: '{}' });
      if (data.run?.status === 'failed') {
        throw new Error(data.run.errorMessage || 'The RSS source check failed.');
      }
      await loadSources();
      const detailsFetched = Number(data.run?.detailsFetched || 0);
      const detailsFailed = Number(data.run?.detailsFailed || 0);
      setMessage(`RSS check completed: fetched details from ${detailsFetched} article pages${detailsFailed ? `; ${detailsFailed} could not be fetched` : ''}. New items remain pending verification.`);
    } catch (sourceError) {
      setError(sourceError.message || 'Unable to check RSS source.');
    } finally {
      setSaving(false);
    }
  };

  const updateSetting = async (key, value) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    setError('');
    try {
      const data = await request('/api/mb-mitra-jobs/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ notifications: { [key]: value } })
      });
      setSettings({ ...DEFAULT_SETTINGS, ...(data.settings?.notifications || {}) });
    } catch (settingsError) {
      setError(settingsError.message || 'Unable to save notification settings.');
      setSettings(settings);
    }
  };

  if (!isAuthenticated) return null;

  return (
    <main className="mb-jobs-admin">
      <header className="mb-jobs-admin-header">
        <div>
          <span className="mb-jobs-eyebrow">MB Mitra One</span>
          <h1>MB Mitra Jobs</h1>
          <p>Manage manual listings, verification, publication, and approved RSS sources.</p>
        </div>
        <button type="button" className="mb-jobs-secondary" onClick={() => navigate('/admin-panel')}>
          Back to Admin Panel
        </button>
      </header>

      <nav className="mb-jobs-tabs" aria-label="Jobs administration">
        <button type="button" className={tab === 'jobs' ? 'active' : ''} onClick={() => setTab('jobs')}>Jobs & review</button>
        <button type="button" className={tab === 'sources' ? 'active' : ''} onClick={() => setTab('sources')}>RSS sources</button>
        <button type="button" className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>Notifications</button>
      </nav>

      {error && <div className="mb-jobs-message error" role="alert">{error}</div>}
      {message && <div className="mb-jobs-message success" role="status">{message}</div>}

      {tab === 'jobs' && (
        <div className="mb-jobs-admin-grid">
          <section className="mb-jobs-admin-card">
            <div className="mb-jobs-section-head">
              <h2>{editingId ? 'Edit job' : 'Add a job draft'}</h2>
              {editingId && <button type="button" className="mb-jobs-link-button" onClick={resetForm}>Cancel edit</button>}
            </div>
            {editingJob?.dataCollectionMethod === 'rss' && (
              <p className={`mb-jobs-compliance-note ${editingJob.sourceDetailsStatus === 'failed' ? 'mb-jobs-error-text' : ''}`}>
                {editingJob.sourceDetailsStatus === 'failed'
                  ? `Article details could not be fetched: ${editingJob.sourceDetailsError || 'Check the RSS source and try again.'}`
                  : editingJob.sourceDetailsStatus === 'fetched'
                    ? 'Available job facts were auto-filled from the source page. Confirm every field and official link before approving.'
                    : editingJob.sourceDetailsStatus === 'partial'
                      ? `The source page was checked, but it did not expose more supported details${editingJob.sourceDetailsError ? `: ${editingJob.sourceDetailsError}` : '.'}`
                      : 'Article details are waiting to be fetched. In RSS sources, enable the authorized article-details option and select “Check now”.'}
              </p>
            )}
            <form className="mb-jobs-form" onSubmit={saveJob}>
              <label>Title *<input required maxLength="300" value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
              <label>Category
                <select value={form.category} onChange={event => setForm({ ...form, category: event.target.value })}>
                  {CATEGORIES.map(category => <option key={category}>{category}</option>)}
                </select>
              </label>
              <label>Department<input value={form.department} onChange={event => setForm({ ...form, department: event.target.value })} /></label>
              <label>State<input value={form.state} onChange={event => setForm({ ...form, state: event.target.value })} /></label>
              <label>Vacancies<input value={form.vacancies} onChange={event => setForm({ ...form, vacancies: event.target.value })} /></label>
              <label>Qualification<input value={form.qualification} onChange={event => setForm({ ...form, qualification: event.target.value })} /></label>
              <label>Age limit<input value={form.ageLimit} onChange={event => setForm({ ...form, ageLimit: event.target.value })} /></label>
              <label>Application fee<input value={form.fee} onChange={event => setForm({ ...form, fee: event.target.value })} /></label>
              <label>Application start date<input type="date" value={form.applicationStartDate} onChange={event => setForm({ ...form, applicationStartDate: event.target.value })} /></label>
              <label>Official last date<input type="date" value={form.lastDate} onChange={event => setForm({ ...form, lastDate: event.target.value })} /></label>
              <label>Exam date<input type="date" value={form.examDate} onChange={event => setForm({ ...form, examDate: event.target.value })} /></label>
              <label className="full-width">Summary / details<textarea rows="4" maxLength="5000" value={form.summary} onChange={event => setForm({ ...form, summary: event.target.value })} /></label>
              <label className="full-width">Official notification URL<input type="url" placeholder="https://" value={form.officialNotificationUrl} onChange={event => setForm({ ...form, officialNotificationUrl: event.target.value })} /></label>
              <label className="full-width">Official application URL<input type="url" placeholder="https://" value={form.applicationUrl} onChange={event => setForm({ ...form, applicationUrl: event.target.value })} /></label>
              <label>Source name<input value={form.sourceName} onChange={event => setForm({ ...form, sourceName: event.target.value })} /></label>
              <label>Original source URL<input type="url" placeholder="https://" value={form.sourceUrl} onChange={event => setForm({ ...form, sourceUrl: event.target.value })} /></label>
              <label>Source publication date<input type="date" value={form.sourcePublishedAt} onChange={event => setForm({ ...form, sourcePublishedAt: event.target.value })} /></label>
              <div className="mb-jobs-form-actions full-width">
                <button type="submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save draft'}</button>
                {!editingId && <span>Drafts are not visible to retailers.</span>}
              </div>
            </form>
          </section>

          <section className="mb-jobs-admin-card">
            <div className="mb-jobs-section-head">
              <h2>Jobs and verification queue</h2>
              <select aria-label="Filter by status" value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                {STATUSES.map(status => <option value={status} key={status}>{statusLabel(status)}</option>)}
              </select>
            </div>
            <p className="mb-jobs-workflow-note">
              Verify moves a job to Approved. It appears in retailer listings only after you publish it.
            </p>
            {loading ? <p role="status">Loading jobs…</p> : jobs.length === 0 ? <p className="mb-jobs-empty">No jobs in this queue.</p> : (
              <div className="mb-jobs-admin-list">
                {jobs.map(job => (
                  <article className="mb-jobs-admin-job" key={job._id}>
                    <div className="mb-jobs-job-top">
                      <strong>{job.title}</strong>
                      <span className={`mb-jobs-status status-${job.status}`}>{statusLabel(job.status)}</span>
                    </div>
                    <p>{job.category} · {job.department || 'Department not set'} · Last date: {job.lastDate || 'Not specified'}</p>
                    <p className="mb-jobs-source-line">Source: {job.sourceName} · {job.dataCollectionMethod}</p>
                    {job.status === 'pending_verification' &&
                      (job.category === 'Uncategorized' || !job.officialNotificationUrl) && (
                        <p className="mb-jobs-review-requirement">
                          Add a category and official notification/result link before approval.
                        </p>
                      )}
                    {job.status === 'approved' && (
                      <p className="mb-jobs-workflow-note">
                        Approved, but not yet visible to retailers. Publish this listing to make it available.
                      </p>
                    )}
                    <div className="mb-jobs-row-actions">
                      <button type="button" onClick={() => editJob(job)}>Edit</button>
                      {['draft', 'rejected'].includes(job.status) && <button type="button" onClick={() => submitForVerification(job)}>Submit for verification</button>}
                      {job.status === 'pending_verification' && <>
                        <button type="button" onClick={() => verifyJob(job, true)}>Verify &amp; approve</button>
                        <button type="button" className="danger" onClick={() => verifyJob(job, false)}>Reject</button>
                      </>}
                      {job.status === 'approved' && <button type="button" onClick={() => publishJob(job)}>Publish to retailers</button>}
                      {job.status === 'published' && <>
                        <button type="button" onClick={() => extendJob(job)}>Extend last date</button>
                        <button type="button" className="danger" onClick={() => closeJob(job)}>Close listing</button>
                      </>}
                      <button type="button" onClick={() => viewAudit(job)}>Audit history</button>
                    </div>
                  </article>
                ))}
              </div>
            )}
            {auditJobTitle && (
              <section className="mb-jobs-audit">
                <h3>Activity: {auditJobTitle}</h3>
                {auditLoading ? <p>Loading audit history…</p> : auditLog.length === 0 ? <p>No activity recorded.</p> : auditLog.map(entry => (
                  <p key={entry._id}>
                    <strong>{entry.action.replace(/_/g, ' ')}</strong> · {entry.actorId} · {new Date(entry.createdAt).toLocaleString()}
                    {entry.reason ? ` · ${entry.reason}` : ''}
                  </p>
                ))}
              </section>
            )}
          </section>
        </div>
      )}

      {tab === 'sources' && (
        <div className="mb-jobs-admin-grid">
          <section className="mb-jobs-admin-card">
            <h2>Add an authorized RSS feed</h2>
            <p className="mb-jobs-compliance-note">
              The feed provides title, short summary, article link, and publication date. Structured factual job fields are fetched from article pages only when separately authorized; full article text is not copied. Imported items remain pending verification.
            </p>
            <form className="mb-jobs-form" onSubmit={addSource}>
              <label>Source name<input required value={sourceForm.name} onChange={event => setSourceForm({ ...sourceForm, name: event.target.value })} /></label>
              <label>HTTPS feed URL<input required type="url" value={sourceForm.feedUrl} onChange={event => setSourceForm({ ...sourceForm, feedUrl: event.target.value })} /></label>
              <label>Interval in minutes<input type="number" min="60" max="10080" value={sourceForm.intervalMinutes} onChange={event => setSourceForm({ ...sourceForm, intervalMinutes: Number(event.target.value) })} /></label>
              <label className="mb-jobs-check full-width">
                <input type="checkbox" checked={sourceForm.permissionConfirmed} onChange={event => setSourceForm({ ...sourceForm, permissionConfirmed: event.target.checked })} />
                I confirm written permission covers importing the feed fields.
              </label>
              <label className="mb-jobs-check full-width">
                <input type="checkbox" checked={sourceForm.articleDetailsPermissionConfirmed} onChange={event => setSourceForm({ ...sourceForm, articleDetailsPermissionConfirmed: event.target.checked })} />
                I confirm written permission also covers fetching structured factual job details from article pages.
              </label>
              <label className="mb-jobs-check full-width">
                <input type="checkbox" checked={sourceForm.enabled} onChange={event => setSourceForm({ ...sourceForm, enabled: event.target.checked })} />
                Enable polling after adding
              </label>
              <button type="submit" disabled={saving}>Add feed</button>
            </form>
          </section>

          <section className="mb-jobs-admin-card">
            <h2>Configured sources</h2>
            {sources.length === 0 ? <p className="mb-jobs-empty">No RSS sources configured.</p> : sources.map(source => (
              <article className="mb-jobs-admin-job" key={source._id}>
                <div className="mb-jobs-job-top">
                  <strong>{source.name}</strong>
                  <span className={`mb-jobs-status ${source.enabled ? 'status-published' : 'status-draft'}`}>{source.enabled ? 'enabled' : 'disabled'}</span>
                </div>
                <p className="mb-jobs-url">{source.feedUrl}</p>
                <p>Every {source.intervalMinutes} minutes · Last checked: {source.lastRunAt ? new Date(source.lastRunAt).toLocaleString() : 'Never'}</p>
                {source.lastError && <p className="mb-jobs-error-text">{source.lastError}</p>}
                <label className="mb-jobs-source-permission">
                  <input
                    type="checkbox"
                    checked={Boolean(source.articleDetailsPermissionConfirmed)}
                    onChange={event => updateSource(source, { articleDetailsPermissionConfirmed: event.target.checked })}
                  />
                  I confirm permission covers structured factual details from article pages.
                </label>
                <div className="mb-jobs-row-actions">
                  <button type="button" disabled={saving || !source.permissionConfirmed} onClick={() => updateSource(source, { enabled: !source.enabled })}>
                    {source.enabled ? 'Disable' : 'Enable'}
                  </button>
                  <button type="button" disabled={saving || !source.enabled} onClick={() => runSource(source)}>Check now</button>
                </div>
              </article>
            ))}
            <h3>Recent feed runs</h3>
            {runs.map(run => (
              <p className="mb-jobs-run-row" key={run._id}>
                {run.sourceName} · {run.status} · queued {run.itemsQueued} · duplicates {run.duplicates} · details fetched {run.detailsFetched || 0} · fetch errors {run.detailsFailed || 0} · {new Date(run.createdAt).toLocaleString()}
                {run.errorMessage ? ` · ${run.errorMessage}` : ''}
              </p>
            ))}
          </section>
        </div>
      )}

      {tab === 'settings' && (
        <section className="mb-jobs-admin-card mb-jobs-settings">
          <h2>Retailer notification settings</h2>
          {[
            ['newJobs', 'New job notifications'],
            ['admitCards', 'Admit card alerts'],
            ['results', 'Result alerts'],
            ['answerKeys', 'Answer key alerts'],
            ['lastDateReminders', 'Last-date reminders']
          ].map(([key, label]) => (
            <label className="mb-jobs-setting-row" key={key}>
              <span>{label}</span>
              <input type="checkbox" checked={Boolean(settings[key])} onChange={event => updateSetting(key, event.target.checked)} />
            </label>
          ))}
          <label className="mb-jobs-setting-row">
            <span>Remind retailers this many days before the last date</span>
            <input
              type="number"
              min="0"
              max="30"
              value={settings.reminderDaysBefore}
              onChange={event => updateSetting('reminderDaysBefore', Number(event.target.value))}
            />
          </label>
        </section>
      )}
      <footer className="mb-jobs-disclaimer">
        MB Mitra One is an independent information platform, not a government recruitment authority.
      </footer>
    </main>
  );
};

export default AdminJobsPage;
