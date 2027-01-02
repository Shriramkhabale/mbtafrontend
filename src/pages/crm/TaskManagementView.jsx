import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import Swal from 'sweetalert2';
import * as XLSX from 'xlsx';
import { apiFetch } from '../../utils/apiClient';
import { hasUserAccess, getStoredUserPermissions } from '../../utils/userPermissions';
import './TaskManagementView.css';

const DEFAULT_TASK_CATEGORIES = [
  'Aadhaar',
  'PAN',
  'Passport',
  'Voter ID',
  'General',
  'Documentation',
  'Customer Follow-up',
  'Billing / Accounting',
  'Banking & Settlements',
  'Government Applications',
  'Utility & Bill Payments',
  'Office Administration',
  'Client Verification',
  'Technical Support'
];

const PRIORITIES = [
  { value: 'Low', label: 'Low', color: '#64748b', bg: '#f1f5f9' },
  { value: 'Medium', label: 'Medium', color: '#2563eb', bg: '#eff6ff' },
  { value: 'High', label: 'High', color: '#f59e0b', bg: '#fffbeb' },
  { value: 'Urgent', label: 'Urgent', color: '#ef4444', bg: '#fef2f2' }
];

const DEFAULT_WORK_STATUSES = [
  { value: 'Not Started', label: 'Not Started', color: '#64748b', bg: '#f1f5f9', icon: '⚪' },
  { value: 'In Progress', label: 'In Progress', color: '#2563eb', bg: '#eff6ff', icon: '🔄' },
  { value: 'Pending', label: 'Pending', color: '#f59e0b', bg: '#fffbeb', icon: '⏳' },
  { value: 'Sent to Vendor', label: 'Sent to Vendor', color: '#7c3aed', bg: '#f5f3ff', icon: '📤' },
  { value: 'Sent to Govt Portal', label: 'Sent to Govt Portal', color: '#0284c7', bg: '#f0f9ff', icon: '🏛️' },
  { value: 'Received', label: 'Received', color: '#0d9488', bg: '#f0fdfa', icon: '📥' },
  { value: 'Post/Courier', label: 'Post/Courier', color: '#ea580c', bg: '#fff7ed', icon: '📮' },
  { value: 'Completed', label: 'Completed', color: '#10b981', bg: '#ecfdf5', icon: '✅' },
  { value: 'Cancelled', label: 'Cancelled', color: '#94a3b8', bg: '#f8fafc', icon: '❌' }
];

function getTodayString() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function normalizeStatusLabel(rawStatus) {
  const s = String(rawStatus || '').trim();
  if (!s) return 'Not Started';
  const lower = s.toLowerCase();
  if (lower === 'on hold' || lower === 'on_hold' || lower === 'on-hold') return 'Pending';
  return s;
}

export default function TaskManagementView({ user, onBack, userPermissions, quickOpenTrigger = 0, isActiveTab = true }) {
  const effectivePermissions = useMemo(() => {
    return userPermissions || getStoredUserPermissions();
  }, [userPermissions]);

  // Determine if current user is an employee
  const isEmployee = useMemo(() => {
    return Boolean(
      (user && (user.isEmployee || user.role === 'employee' || user.employeeUid)) ||
      (typeof user === 'string' && user.includes('-EMP')) ||
      (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('userRole') === 'employee') ||
      (typeof localStorage !== 'undefined' && localStorage.getItem('userRole') === 'employee') ||
      (typeof localStorage !== 'undefined' && (localStorage.getItem('currentUser') || '').includes('-EMP'))
    );
  }, [user]);

  // Current employee UID if logged in as employee
  const currentEmployeeUid = useMemo(() => {
    if (typeof user === 'string' && user.includes('-EMP')) return user.trim();
    if (user && typeof user === 'object' && user.employeeUid) return String(user.employeeUid).trim();
    if (user && typeof user === 'object' && typeof user.userId === 'string' && user.userId.includes('-EMP')) return user.userId.trim();
    if (typeof localStorage !== 'undefined') {
      const cur = localStorage.getItem('currentUser') || '';
      if (cur.includes('-EMP')) return cur.trim();
      try {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        if (stored.employeeUid) return String(stored.employeeUid).trim();
      } catch (_) { }
    }
    return null;
  }, [user]);

  // Active Employees for selection
  const [employees, setEmployees] = useState([]);

  const currentEmployeeName = useMemo(() => {
    // If employees list is loaded, find by currentEmployeeUid (guaranteed correct: e.g. "rutuja")
    if (employees && employees.length > 0 && currentEmployeeUid) {
      const matched = employees.find(e => (e.employeeUid || '').toLowerCase() === currentEmployeeUid.toLowerCase());
      if (matched && matched.fullName) return matched.fullName;
    }
    if (user && typeof user === 'object') {
      if (user.fullName) return user.fullName;
      if (user.employeeName) return user.employeeName;
      if (user.name && user.employeeUid) return user.name;
    }
    if (typeof localStorage !== 'undefined') {
      try {
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        // Only use stored name if it genuinely belongs to this employeeUid
        if (stored.employeeUid && currentEmployeeUid && stored.employeeUid.toLowerCase() === currentEmployeeUid.toLowerCase()) {
          if (stored.fullName || stored.name) return stored.fullName || stored.name;
        }
      } catch (_) { }
    }
    return currentEmployeeUid || 'Employee';
  }, [user, currentEmployeeUid, employees]);

  // Retailer ID - MUST ALWAYS BE THE CANONICAL RETAILER ID (e.g. MBTAR000010101), NEVER the EMP UID
  const activeRetailerId = useMemo(() => {
    if (typeof user === 'string' && user.trim() && user.trim().toLowerCase() !== 'user' && user.trim().toLowerCase() !== 'admin') {
      const s = user.trim();
      return s.includes('-EMP') ? s.split('-EMP')[0].trim() : s;
    }
    if (user && typeof user === 'object') {
      if (user.retailerId && String(user.retailerId).trim() && String(user.retailerId).trim().toLowerCase() !== 'user') {
        const rid = String(user.retailerId).trim();
        return rid.includes('-EMP') ? rid.split('-EMP')[0].trim() : rid;
      }
      const id = user.userId || user.userUid || user.customId;
      if (id && String(id).trim() && String(id).trim().toLowerCase() !== 'user') {
        const rid = String(id).trim();
        return rid.includes('-EMP') ? rid.split('-EMP')[0].trim() : rid;
      }
      if (user.username && user.username !== 'user') {
        const un = String(user.username).trim();
        return un.includes('-EMP') ? un.split('-EMP')[0].trim() : un;
      }
    }
    const current = localStorage.getItem('currentUser');
    if (current && current.trim() && current.trim().toLowerCase() !== 'user' && current.trim().toLowerCase() !== 'admin') {
      const cur = current.trim();
      return cur.includes('-EMP') ? cur.split('-EMP')[0].trim() : cur;
    }
    try {
      const stored = JSON.parse(localStorage.getItem('user') || '{}');
      const id = stored.retailerId || stored.userId || stored.userUid;
      if (id && String(id).trim() && String(id).trim().toLowerCase() !== 'user') {
        const rid = String(id).trim();
        return rid.includes('-EMP') ? rid.split('-EMP')[0].trim() : rid;
      }
    } catch (_) { }
    return 'MBTAR000010101';
  }, [user]);

  // Primary Permissions
  const canAddTask = useMemo(() => {
    if (!isEmployee) return true;
    return hasUserAccess(effectivePermissions, 'crm.task.add');
  }, [isEmployee, effectivePermissions]);

  // Permission Helpers
  const canUserEditTask = useCallback(
    (task) => {
      if (!task) return false;
      if (isEmployee) {
        if (!hasUserAccess(effectivePermissions, 'crm.task.edit')) return false;
        const isAssigned =
          (task.assignedEmployees && task.assignedEmployees.some((e) => e.employeeUid === currentEmployeeUid)) ||
          task.assignedToUid === currentEmployeeUid;
        const isCreator =
          (task.createdBy && task.createdBy.uid === currentEmployeeUid) || task.createdByUid === currentEmployeeUid;
        return Boolean(isAssigned || isCreator);
      }
      // Retailer: can only edit when involved in the task
      const isCreator =
        task.createdByRole === 'retailer' ||
        task.createdBy?.role === 'retailer' ||
        task.createdByUid === activeRetailerId ||
        task.createdBy?.uid === activeRetailerId;
      const isAssignee =
        task.assignmentType === 'retailer' ||
        task.assignmentType === 'myself' ||
        task.assignedToUid === activeRetailerId;
      return Boolean(isCreator || isAssignee);
    },
    [isEmployee, effectivePermissions, currentEmployeeUid, activeRetailerId]
  );

  const canUserDeleteTask = useCallback(
    (task) => {
      if (isEmployee) return false; // Strictly only retailers can delete tasks
      return canUserEditTask(task);
    },
    [isEmployee, canUserEditTask]
  );

  // Common Request Headers
  const getRequestHeaders = useCallback(() => {
    const headers = {
      'Content-Type': 'application/json',
      'x-retailer-id': activeRetailerId
    };
    if (isEmployee && currentEmployeeUid) {
      headers['x-employee-uid'] = currentEmployeeUid;
      headers['x-employee-name'] = currentEmployeeName;
    }
    return headers;
  }, [activeRetailerId, isEmployee, currentEmployeeUid, currentEmployeeName]);

  // --- Active Tab State (DEFAULT VIEW: Calendar) ---
  const [activeTab, setActiveTab] = useState('calendar');

  // Calendar State
  const [calendarMode, setCalendarMode] = useState('month'); // 'month' | 'week' | 'day'
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [selectedCalendarDay, setSelectedCalendarDay] = useState(getTodayString());

  // List View State
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [tabCounts, setTabCounts] = useState({
    all: 0,
    myTasks: 0,
    assigned: 0,
    completed: 0,
    pending: 0,
    inProgress: 0,
    overdue: 0
  });

  // Table Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterEmployee, setFilterEmployee] = useState('ALL');
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterCategory, setFilterCategory] = useState('ALL');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // Reports State
  const [reportRange, setReportRange] = useState('all'); // 'all' | 'today' | 'week' | 'month' | 'custom'
  const [reportEmployee, setReportEmployee] = useState('ALL');
  const [reportStartDate, setReportStartDate] = useState('');
  const [reportEndDate, setReportEndDate] = useState('');
  const [reportStats, setReportStats] = useState(null);
  const [loadingReports, setLoadingReports] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  // Modals
  const [isAddEditModalOpen, setIsAddEditModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null); // null = Add, object = Edit
  const [viewingTask, setViewingTask] = useState(null);
  const [savingTask, setSavingTask] = useState(false);
  const [showMoreTaskOptions, setShowMoreTaskOptions] = useState(false);

  // Quick Status Updater Form inside Viewing Modal
  const [quickStatus, setQuickStatus] = useState('');
  const [quickRemarks, setQuickRemarks] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Dynamic Task Config (Categories, Custom Statuses & Per-Type Dynamic Fields)
  const [taskCategories, setTaskCategories] = useState(DEFAULT_TASK_CATEGORIES);
  const [taskStatuses, setTaskStatuses] = useState(DEFAULT_WORK_STATUSES);
  const [dynamicFieldsByCategory, setDynamicFieldsByCategory] = useState({});
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [newStatusInput, setNewStatusInput] = useState('');
  const [newStatusColor, setNewStatusColor] = useState('#7c3aed');
  const [configTargetCategory, setConfigTargetCategory] = useState('PAN');
  const [newDynField, setNewDynField] = useState({ label: '', type: 'text', placeholder: '', required: false });
  const [savingConfig, setSavingConfig] = useState(false);

  // Form State for Add / Edit
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'General',
    workStatus: 'Not Started',
    startDate: getTodayString(),
    dueDate: getTodayString(),
    startTime: '',
    dueTime: '',
    priority: 'Medium',
    assignmentType: 'myself',
    assignedEmployeeUids: [],
    operatedByUid: '',
    operatedByName: '',
    dynamicFields: {},
    notes: '',
    reminderDateTime: ''
  });
  const [formErrors, setFormErrors] = useState({});

  // Fetch dynamic task config (gracefully falls back to defaults)
  const fetchTaskConfig = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/crm/tasks/config?retailerId=${activeRetailerId}`, {
        headers: getRequestHeaders()
      });
      const data = await res.json();
      if (data.success && data.config) {
        if (Array.isArray(data.config.categories) && data.config.categories.length > 0) {
          setTaskCategories(data.config.categories);
        }
        if (Array.isArray(data.config.statuses) && data.config.statuses.length > 0) {
          setTaskStatuses(data.config.statuses);
        }
        if (data.config.dynamicFieldsByCategory && typeof data.config.dynamicFieldsByCategory === 'object') {
          setDynamicFieldsByCategory(data.config.dynamicFieldsByCategory);
        }
      }
    } catch (err) {
      console.warn('Using default task config:', err);
    }
  }, [activeRetailerId, getRequestHeaders]);

  // Fetch active employees (relocated to Profile module staff source)
  const fetchEmployees = useCallback(async () => {
    try {
      const res = await apiFetch(`/api/crm/tasks/employees?source=profile&retailerId=${activeRetailerId}`, {
        headers: getRequestHeaders()
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.employees)) {
        setEmployees(data.employees);
      }
    } catch (err) {
      console.warn('Failed to fetch employees for tasks:', err);
    }
  }, [activeRetailerId, getRequestHeaders]);

  useEffect(() => {
    fetchEmployees();
    fetchTaskConfig();
  }, [fetchEmployees, fetchTaskConfig]);

  // Inline quick Priority & Work Status update directly from table row
  const handleInlineStatusChange = async (task, nextStatus) => {
    const prevStatus = task.workStatus;
    setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, workStatus: nextStatus } : t)));
    try {
      const res = await apiFetch(`/api/crm/tasks/${task.taskId || task._id}/status`, {
        method: 'PATCH',
        headers: getRequestHeaders(),
        body: JSON.stringify({ workStatus: nextStatus, remarks: 'Updated inline from table' })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Status update failed');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Status → ${nextStatus}`, showConfirmButton: false, timer: 1100 });
      fetchTasks(page);
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, workStatus: prevStatus } : t)));
      Swal.fire({ icon: 'error', title: 'Update Failed', text: err.message });
    }
  };

  const handleInlinePriorityChange = async (task, nextPriority) => {
    const prevPriority = task.priority;
    setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, priority: nextPriority } : t)));
    try {
      const res = await apiFetch(`/api/crm/tasks/${task.taskId || task._id}`, {
        method: 'PUT',
        headers: getRequestHeaders(),
        body: JSON.stringify({ priority: nextPriority })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Priority update failed');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Priority → ${nextPriority}`, showConfirmButton: false, timer: 1100 });
    } catch (err) {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? { ...t, priority: prevPriority } : t)));
      Swal.fire({ icon: 'error', title: 'Update Failed', text: err.message });
    }
  };

  // Persist Task Config changes
  const saveTaskConfig = async (nextCategories, nextStatuses, nextDynFields) => {
    setSavingConfig(true);
    try {
      const res = await apiFetch('/api/crm/tasks/config', {
        method: 'PUT',
        headers: getRequestHeaders(),
        body: JSON.stringify({
          retailerId: activeRetailerId,
          categories: nextCategories,
          statuses: nextStatuses,
          dynamicFieldsByCategory: nextDynFields
        })
      });
      const data = await res.json();
      if (data.success && data.config) {
        setTaskCategories(data.config.categories || nextCategories);
        setTaskStatuses(data.config.statuses || nextStatuses);
        setDynamicFieldsByCategory(data.config.dynamicFieldsByCategory || nextDynFields);
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Task settings saved!', showConfirmButton: false, timer: 1200 });
      }
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message });
    } finally {
      setSavingConfig(false);
    }
  };

  // Fetch Calendar Events
  const fetchCalendarEvents = useCallback(async () => {
    setLoadingCalendar(true);
    try {
      const year = calendarDate.getFullYear();
      const monthStr = `${year}-${String(calendarDate.getMonth() + 1).padStart(2, '0')}`;
      let url = `/api/crm/tasks/calendar?month=${monthStr}&retailerId=${activeRetailerId}`;
      if (isEmployee && currentEmployeeUid) {
        url += `&employeeUid=${encodeURIComponent(currentEmployeeUid)}`;
      } else if (filterEmployee && filterEmployee !== 'ALL') {
        url += `&employeeUid=${encodeURIComponent(filterEmployee)}`;
      }

      const res = await apiFetch(url, { headers: getRequestHeaders() });
      const data = await res.json();
      if (data.success && Array.isArray(data.events || data.tasks)) {
        setCalendarEvents(data.events || data.tasks);
      }
    } catch (err) {
      console.error('Error fetching calendar events:', err);
    } finally {
      setLoadingCalendar(false);
    }
  }, [calendarDate, activeRetailerId, isEmployee, currentEmployeeUid, filterEmployee, getRequestHeaders]);

  useEffect(() => {
    if (activeTab === 'calendar') {
      fetchCalendarEvents();
    }
  }, [activeTab, fetchCalendarEvents]);

  // Fetch Tasks List
  const fetchTasks = useCallback(async (targetPage = 1) => {
    setLoadingTasks(true);
    try {
      const params = new URLSearchParams();
      params.append('retailerId', activeRetailerId);
      params.append('page', String(targetPage));
      params.append('limit', '15');

      if (activeTab === 'my_tasks') params.append('view', 'my_tasks');
      else if (activeTab === 'assigned') params.append('view', 'assigned');
      else if (activeTab === 'completed') params.append('view', 'completed');
      else if (activeTab === 'pending') params.append('view', 'pending');
      else if (activeTab === 'in_progress') params.append('view', 'in_progress');
      else if (activeTab === 'overdue') params.append('view', 'overdue');
      else params.append('view', 'all');

      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (filterStatus && filterStatus !== 'ALL') params.append('status', filterStatus);
      if (filterPriority && filterPriority !== 'ALL') params.append('priority', filterPriority);
      if (filterCategory && filterCategory !== 'ALL') params.append('category', filterCategory);
      if (filterStartDate) params.append('startDate', filterStartDate);
      if (filterEndDate) params.append('endDate', filterEndDate);

      if (isEmployee && currentEmployeeUid) {
        params.append('employeeUid', currentEmployeeUid);
      } else if (filterEmployee && filterEmployee !== 'ALL') {
        params.append('employeeUid', filterEmployee);
      }

      const res = await apiFetch(`/api/crm/tasks?${params.toString()}`, {
        headers: getRequestHeaders()
      });
      const data = await res.json();
      if (data.success) {
        setTasks(data.tasks || []);
        setPage(data.page || 1);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.total || 0);
        if (data.counts) {
          setTabCounts(data.counts);
        }
      }
    } catch (err) {
      console.error('Error fetching tasks:', err);
    } finally {
      setLoadingTasks(false);
    }
  }, [
    activeRetailerId,
    activeTab,
    searchQuery,
    filterStatus,
    filterPriority,
    filterCategory,
    filterStartDate,
    filterEndDate,
    isEmployee,
    currentEmployeeUid,
    filterEmployee,
    getRequestHeaders
  ]);

  useEffect(() => {
    if (activeTab !== 'calendar' && activeTab !== 'reports') {
      fetchTasks(1);
    }
  }, [activeTab, fetchTasks]);

  // Fetch Reports Stats
  const fetchReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const params = new URLSearchParams();
      params.append('retailerId', activeRetailerId);
      params.append('range', reportRange);

      if (reportRange === 'custom') {
        if (reportStartDate) params.append('startDate', reportStartDate);
        if (reportEndDate) params.append('endDate', reportEndDate);
      }

      if (isEmployee && currentEmployeeUid) {
        params.append('employeeUid', currentEmployeeUid);
      } else if (reportEmployee && reportEmployee !== 'ALL') {
        params.append('employeeUid', reportEmployee);
      }

      const res = await apiFetch(`/api/crm/tasks/stats?${params.toString()}`, {
        headers: getRequestHeaders()
      });
      const data = await res.json();
      if (data.success && (data.stats || data.summary)) {
        setReportStats(data.stats || data.summary);
      }
    } catch (err) {
      console.error('Error fetching task reports:', err);
    } finally {
      setLoadingReports(false);
    }
  }, [activeRetailerId, reportRange, reportStartDate, reportEndDate, isEmployee, currentEmployeeUid, reportEmployee, getRequestHeaders]);

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchReports();
    }
  }, [activeTab, fetchReports]);

  // Open Add Modal
  const handleOpenAddModal = (presetDate = null) => {
    setEditingTask(null);
    setFormData({
      title: '',
      description: '',
      category: taskCategories[0] || 'General',
      workStatus: 'Not Started',
      startDate: presetDate || getTodayString(),
      dueDate: presetDate || getTodayString(),
      startTime: '',
      dueTime: '',
      priority: 'Medium',
      assignmentType: isEmployee ? 'myself' : 'myself',
      assignedEmployeeUids: isEmployee && currentEmployeeUid ? [currentEmployeeUid] : [],
      operatedByUid: isEmployee ? (currentEmployeeUid || '') : '',
      operatedByName: isEmployee ? (currentEmployeeName || '') : 'Retailer',
      dynamicFields: {},
      notes: '',
      reminderDateTime: ''
    });
    setFormErrors({});
    setShowMoreTaskOptions(false);
    setIsAddEditModalOpen(true);
  };

  // Directly open the Create New Task modal when launched from CRM Quick Shortcut tab (preserves open draft)
  useEffect(() => {
    if (quickOpenTrigger > 0 && canAddTask && !isAddEditModalOpen) {
      setEditingTask(null);
      setFormData({
        title: '',
        description: '',
        category: taskCategories[0] || 'General',
        workStatus: 'Not Started',
        startDate: getTodayString(),
        dueDate: getTodayString(),
        startTime: '',
        dueTime: '',
        priority: 'Medium',
        assignmentType: 'myself',
        assignedEmployeeUids: isEmployee && currentEmployeeUid ? [currentEmployeeUid] : [],
        operatedByUid: isEmployee ? (currentEmployeeUid || '') : '',
        operatedByName: isEmployee ? (currentEmployeeName || '') : 'Retailer',
        dynamicFields: {},
        notes: '',
        reminderDateTime: ''
      });
      setFormErrors({});
      setShowMoreTaskOptions(false);
      setIsAddEditModalOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickOpenTrigger]);

  // Open Edit Modal
  const handleOpenEditModal = (task) => {
    setEditingTask(task);
    let aType = task.assignmentType || 'myself';
    if (!isEmployee && aType === 'retailer') {
      aType = 'myself';
    }
    let empUids = Array.isArray(task.assignedEmployees)
      ? task.assignedEmployees.map((e) => e.employeeUid).filter(Boolean)
      : [];
    if (task.assignedToUid && !empUids.includes(task.assignedToUid) && task.assignedToUid.includes('-EMP')) {
      empUids.push(task.assignedToUid);
    }
    setFormData({
      title: task.title || '',
      description: task.description || '',
      category: task.category || 'General',
      workStatus: normalizeStatusLabel(task.workStatus),
      startDate: task.startDate || getTodayString(),
      dueDate: task.dueDate || getTodayString(),
      startTime: task.startTime || '',
      dueTime: task.dueTime || '',
      priority: task.priority || 'Medium',
      assignmentType: aType,
      assignedEmployeeUids: empUids,
      operatedByUid: task.operatedByUid || '',
      operatedByName: task.operatedByName || '',
      dynamicFields: (task.dynamicFields && typeof task.dynamicFields === 'object') ? { ...task.dynamicFields } : {},
      notes: task.notes || '',
      reminderDateTime: task.reminderDateTime ? task.reminderDateTime.slice(0, 16) : ''
    });
    setFormErrors({});
    setShowMoreTaskOptions(Boolean(task.startTime || task.dueTime || task.reminderDateTime || (task.notes && task.notes.trim())));
    setIsAddEditModalOpen(true);
  };

  // Open View Details Modal
  const handleOpenViewModal = (task) => {
    setViewingTask(task);
    setQuickStatus(task.workStatus || 'Not Started');
    setQuickRemarks('');
    // Asynchronously fetch complete single task details to ensure freshest status, remarks, and creator info
    if (task && (task.taskId || task._id)) {
      apiFetch(`/api/crm/tasks/${task.taskId || task._id}`, {
        headers: getRequestHeaders()
      })
        .then((res) => res.json())
        .then((data) => {
          if (data && data.success && data.task) {
            setViewingTask(data.task);
            setQuickStatus(data.task.workStatus || 'Not Started');
          }
        })
        .catch((err) => console.warn('Could not fetch full task details:', err));
    }
  };

  // Save Task (Create or Update)
  const handleSaveTask = async (e) => {
    if (e) e.preventDefault();
    const errors = {};
    if (!formData.title || !formData.title.trim()) {
      errors.title = 'Task title is required';
    }
    if (!formData.startDate) {
      errors.startDate = 'Start date is required';
    }
    if (!formData.dueDate) {
      errors.dueDate = 'Due date is required';
    }
    if (formData.startDate && formData.dueDate && formData.dueDate < formData.startDate) {
      errors.dueDate = 'Due date cannot be earlier than start date';
    }
    if (formData.assignmentType === 'employee') {
      const isSelfAssignment = isEmployee && formData.assignedEmployeeUids.length === 1 && formData.assignedEmployeeUids[0] === currentEmployeeUid;
      if (!isSelfAssignment && (!formData.assignedEmployeeUids || formData.assignedEmployeeUids.length === 0)) {
        errors.assignedEmployeeUids = 'Please select at least one employee';
      }
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setSavingTask(true);
    try {
      let finalAssignmentType = formData.assignmentType;
      let finalEmployeeUids = [...(formData.assignedEmployeeUids || [])];

      if (isEmployee) {
        if (formData.assignmentType === 'myself') {
          finalAssignmentType = 'myself';
          if (currentEmployeeUid && !finalEmployeeUids.includes(currentEmployeeUid)) {
            finalEmployeeUids = [currentEmployeeUid];
          }
        } else if (formData.assignmentType === 'retailer') {
          finalAssignmentType = 'retailer';
          finalEmployeeUids = [];
        }
      }

      const payload = {
        retailerId: activeRetailerId,
        ...formData,
        assignmentType: finalAssignmentType,
        assignedEmployeeUids: finalEmployeeUids
      };

      let url = '/api/crm/tasks';
      let method = 'POST';
      if (editingTask) {
        url = `/api/crm/tasks/${editingTask.taskId || editingTask._id}`;
        method = 'PUT';
      }

      const res = await apiFetch(url, {
        method,
        headers: getRequestHeaders(),
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        Swal.fire({
          icon: 'success',
          title: editingTask ? 'Task Updated!' : 'Task Created!',
          text: data.message || `Task ${data.task?.taskId || ''} saved successfully.`,
          timer: 2000,
          showConfirmButton: false,
          toast: true,
          position: 'top-end'
        });
        setIsAddEditModalOpen(false);
        // Refresh views
        if (activeTab === 'calendar') fetchCalendarEvents();
        else if (activeTab === 'reports') fetchReports();
        else fetchTasks(page);
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Operation Failed',
          text: data.message || 'Unable to save task. Please try again.'
        });
      }
    } catch (err) {
      console.error('Error saving task:', err);
      Swal.fire({
        icon: 'error',
        title: 'Network Error',
        text: 'Failed to communicate with the server. Please check your connection.'
      });
    } finally {
      setSavingTask(false);
    }
  };

  // Quick Status Update
  const handleUpdateStatus = async () => {
    if (!viewingTask || !quickStatus) return;
    if (!canUserEditTask(viewingTask)) {
      Swal.fire({
        icon: 'warning',
        title: 'View Only',
        text: 'You cannot update this task because you are not directly involved.'
      });
      return;
    }
    setUpdatingStatus(true);
    try {
      const res = await apiFetch(`/api/crm/tasks/${viewingTask.taskId || viewingTask._id}/status`, {
        method: 'PATCH',
        headers: getRequestHeaders(),
        body: JSON.stringify({
          workStatus: quickStatus,
          remarks: quickRemarks
        })
      });
      const data = await res.json();
      if (data.success && data.task) {
        setViewingTask(data.task);
        Swal.fire({
          icon: 'success',
          title: 'Status Updated',
          text: `Task marked as "${quickStatus}"`,
          timer: 1800,
          showConfirmButton: false,
          toast: true,
          position: 'top-end'
        });
        // Refresh background views
        if (activeTab === 'calendar') fetchCalendarEvents();
        else if (activeTab === 'reports') fetchReports();
        else fetchTasks(page);
      } else {
        Swal.fire({
          icon: 'error',
          title: 'Update Failed',
          text: data.message || 'Could not update status'
        });
      }
    } catch (err) {
      console.error('Error updating status:', err);
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Delete Task
  const handleDeleteTask = async (task) => {
    if (!canUserDeleteTask(task)) {
      Swal.fire({
        icon: 'warning',
        title: 'Restricted',
        text: 'You cannot delete this task because you are not directly involved.'
      });
      return;
    }

    const result = await Swal.fire({
      title: 'Delete Task?',
      html: `<p>Are you sure you want to permanently delete task <strong>"${task.title}"</strong> (${task.taskId})?</p>`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel'
    });

    if (result.isConfirmed) {
      try {
        const res = await apiFetch(`/api/crm/tasks/${task.taskId || task._id}?retailerId=${activeRetailerId}`, {
          method: 'DELETE',
          headers: getRequestHeaders()
        });
        const data = await res.json();
        if (data.success) {
          Swal.fire({
            icon: 'success',
            title: 'Task Deleted',
            text: 'The task has been permanently removed.',
            timer: 1800,
            showConfirmButton: false,
            toast: true,
            position: 'top-end'
          });
          if (viewingTask && (viewingTask.taskId === task.taskId || viewingTask._id === task._id)) {
            setViewingTask(null);
          }
          if (activeTab === 'calendar') fetchCalendarEvents();
          else if (activeTab === 'reports') fetchReports();
          else fetchTasks(page);
        } else {
          Swal.fire({
            icon: 'error',
            title: 'Delete Failed',
            text: data.message || 'Unable to delete task'
          });
        }
      } catch (err) {
        console.error('Error deleting task:', err);
      }
    }
  };

  // Generate Excel (.xlsx) Export
  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      const params = new URLSearchParams();
      params.append('retailerId', activeRetailerId);
      params.append('limit', '1000');
      params.append('page', '1');
      if (reportRange !== 'all') params.append('range', reportRange);
      if (reportRange === 'custom') {
        if (reportStartDate) params.append('startDate', reportStartDate);
        if (reportEndDate) params.append('endDate', reportEndDate);
      }
      if (reportEmployee && reportEmployee !== 'ALL') {
        params.append('employeeUid', reportEmployee);
      }

      const res = await apiFetch(`/api/crm/tasks?${params.toString()}`, {
        headers: getRequestHeaders()
      });
      const data = await res.json();
      const exportTasks = data.tasks || tasks;

      const statsRes = await apiFetch(`/api/crm/tasks/stats?${params.toString()}`, {
        headers: getRequestHeaders()
      });
      const statsData = await statsRes.json();
      const stats = statsData.stats || reportStats || {};

      const wb = XLSX.utils.book_new();

      // --- SHEET 1: Task Summary ---
      const summaryRows = [
        ['MB MITRA CRM — TASK MANAGEMENT EXECUTIVE SUMMARY'],
        [`Generated On: ${new Date().toLocaleString('en-GB')}`, `Retailer ID: ${activeRetailerId}`],
        [],
        ['Metric', 'Count / Value'],
        ['Total Tasks', stats.total || exportTasks.length],
        ['Completed Tasks', stats.completed || 0],
        ['In Progress Tasks', stats.inProgress || 0],
        ['Not Started Tasks', stats.notStarted || 0],
        ['Pending Tasks', stats.onHold || 0],
        ['Overdue Tasks', stats.overdue || 0],
        ['Cancelled Tasks', stats.cancelled || 0],
        ['Overall Completion Rate', `${stats.completionRate || 0}%`],
        [],
        ['PRIORITY BREAKDOWN', 'Count'],
        ['Urgent', stats.priorityBreakdown?.Urgent || 0],
        ['High', stats.priorityBreakdown?.High || 0],
        ['Medium', stats.priorityBreakdown?.Medium || 0],
        ['Low', stats.priorityBreakdown?.Low || 0]
      ];
      const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
      wsSummary['!cols'] = [{ wch: 30 }, { wch: 25 }];
      XLSX.utils.book_append_sheet(wb, wsSummary, 'Task Summary');

      // --- SHEET 2: All Tasks ---
      const taskHeaders = [
        'Task ID',
        'Task Title',
        'Category',
        'Priority',
        'Work Status',
        'Is Overdue',
        'Assignment Type',
        'Assigned To',
        'Start Date',
        'Start Time',
        'Due Date',
        'Due Time',
        'Created Date',
        'Created By',
        'Completed Date',
        'Completed By',
        'Completion Remarks',
        'Notes'
      ];

      const taskRows = [taskHeaders];
      exportTasks.forEach((t) => {
        let assignedTo = 'Myself';
        if (t.assignmentType === 'employee') {
          if (Array.isArray(t.assignedEmployees) && t.assignedEmployees.length > 0) {
            assignedTo = t.assignedEmployees.map((e) => `${e.employeeName} (${e.employeeUid})`).join(', ');
          } else if (t.assignedToName) {
            assignedTo = `${t.assignedToName} (${t.assignedToUid || ''})`;
          }
        }
        taskRows.push([
          t.taskId || '',
          t.title || '',
          t.category || '',
          t.priority || '',
          t.workStatus || '',
          t.isOverdue ? 'YES' : 'NO',
          t.assignmentType === 'employee' ? 'Employee' : 'Myself',
          assignedTo,
          t.startDate || '',
          t.startTime || '',
          t.dueDate || '',
          t.dueTime || '',
          t.createdAt ? new Date(t.createdAt).toLocaleDateString('en-GB') : '',
          t.createdByName || t.createdBy?.name || (t.createdByRole === 'employee' ? (t.createdByUid || 'Employee') : 'Retailer'),
          t.completedAt ? new Date(t.completedAt).toLocaleDateString('en-GB') : '',
          t.completedByName || '',
          t.completionRemarks || '',
          t.notes || ''
        ]);
      });

      const wsTasks = XLSX.utils.aoa_to_sheet(taskRows);
      wsTasks['!cols'] = [
        { wch: 18 }, { wch: 30 }, { wch: 20 }, { wch: 12 }, { wch: 15 },
        { wch: 12 }, { wch: 16 }, { wch: 35 }, { wch: 14 }, { wch: 12 },
        { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 20 }, { wch: 16 },
        { wch: 20 }, { wch: 30 }, { wch: 30 }
      ];
      XLSX.utils.book_append_sheet(wb, wsTasks, 'All Tasks');

      // --- SHEET 3: Employee Performance ---
      const empHeaders = [
        'Employee UID',
        'Employee Name',
        'Department',
        'Total Assigned',
        'Completed',
        'In Progress',
        'Pending',
        'Overdue',
        'Cancelled',
        'Completion Rate (%)'
      ];
      const empRows = [empHeaders];
      const empPerf = stats.employeePerformance || [];
      empPerf.forEach((ep) => {
        empRows.push([
          ep.employeeUid || '',
          ep.employeeName || '',
          ep.department || 'Operations',
          ep.totalAssigned || 0,
          ep.completed || 0,
          ep.inProgress || 0,
          ep.onHold || 0,
          ep.overdue || 0,
          ep.cancelled || 0,
          `${ep.completionRate || 0}%`
        ]);
      });

      const wsEmp = XLSX.utils.aoa_to_sheet(empRows);
      wsEmp['!cols'] = [
        { wch: 22 }, { wch: 25 }, { wch: 20 }, { wch: 15 }, { wch: 14 },
        { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 20 }
      ];
      XLSX.utils.book_append_sheet(wb, wsEmp, 'Employee Performance');

      const fileName = `MB_Mitra_Task_Report_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, fileName);

      Swal.fire({
        icon: 'success',
        title: 'Excel Export Ready',
        text: `Downloaded ${fileName} containing 3 detailed sheets.`,
        timer: 2500,
        showConfirmButton: false,
        toast: true,
        position: 'top-end'
      });
    } catch (err) {
      console.error('Error generating Excel report:', err);
      Swal.fire({
        icon: 'error',
        title: 'Export Failed',
        text: 'Unable to build Excel spreadsheet. Please try again.'
      });
    } finally {
      setExportingExcel(false);
    }
  };

  // --- Calendar Navigation Helpers ---
  const handlePrevCalendar = () => {
    setCalendarDate((prev) => {
      const d = new Date(prev);
      if (calendarMode === 'month') d.setMonth(d.getMonth() - 1);
      else if (calendarMode === 'week') d.setDate(d.getDate() - 7);
      else d.setDate(d.getDate() - 1);
      return d;
    });
  };

  const handleNextCalendar = () => {
    setCalendarDate((prev) => {
      const d = new Date(prev);
      if (calendarMode === 'month') d.setMonth(d.getMonth() + 1);
      else if (calendarMode === 'week') d.setDate(d.getDate() + 7);
      else d.setDate(d.getDate() + 1);
      return d;
    });
  };

  const handleTodayCalendar = () => {
    const today = new Date();
    setCalendarDate(today);
    setSelectedCalendarDay(getTodayString());
  };

  // Calendar Month Grid Generator
  const calendarMonthGrid = useMemo(() => {
    const year = calendarDate.getFullYear();
    const month = calendarDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    const cells = [];
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const m = month === 0 ? 12 : month;
      const y = month === 0 ? year - 1 : year;
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      cells.push({
        dateStr,
        dayNum,
        isCurrentMonth: false,
        isToday: dateStr === getTodayString()
      });
    }

    for (let dayNum = 1; dayNum <= daysInMonth; dayNum++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      cells.push({
        dateStr,
        dayNum,
        isCurrentMonth: true,
        isToday: dateStr === getTodayString()
      });
    }

    const remaining = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
      const m = month + 2 > 12 ? 1 : month + 2;
      const y = month + 2 > 12 ? year + 1 : year;
      const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      cells.push({
        dateStr,
        dayNum: i,
        isCurrentMonth: false,
        isToday: dateStr === getTodayString()
      });
    }

    return cells;
  }, [calendarDate]);

  // Tasks mapped by date string for quick calendar lookup
  const tasksByDate = useMemo(() => {
    const map = {};
    calendarEvents.forEach((ev) => {
      const key = ev.dueDate || ev.startDate;
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    });
    return map;
  }, [calendarEvents]);

  // Selected date tasks
  const selectedDateTasks = useMemo(() => {
    return tasksByDate[selectedCalendarDay] || [];
  }, [tasksByDate, selectedCalendarDay]);

  // Calendar Title (e.g. "November 2026")
  const calendarTitle = useMemo(() => {
    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];
    if (calendarMode === 'month') {
      return `${months[calendarDate.getMonth()]} ${calendarDate.getFullYear()}`;
    }
    if (calendarMode === 'week') {
      const startOfWeek = new Date(calendarDate);
      startOfWeek.setDate(calendarDate.getDate() - calendarDate.getDay());
      const endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      return `${startOfWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${endOfWeek.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return calendarDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }, [calendarDate, calendarMode]);

  return (
    <div className="task-view-container">
      {/* Top Breadcrumb & Control Header - Compact Single Line */}
      <div className="task-header-card">
        <div className="task-header-left">
          <button className="task-back-btn" onClick={onBack} title="Return to CRM Dashboard">
            ← Back to CRM Suite
          </button>
          <div className="task-header-titles">
            <h2>
              <span className="task-header-icon">📋</span>
              Task &amp; Pending Work
              <span className="task-badge-total">
                {isEmployee ? `Assigned to ${currentEmployeeName}` : 'CRM Workspace'}
              </span>
            </h2>
          </div>
        </div>

        <div className="task-header-right">
          {canAddTask && (
            <button className="task-add-btn" onClick={() => handleOpenAddModal()}>
              <span className="task-btn-icon">+</span> Add New Task
            </button>
          )}
          {!isEmployee && (
            <button
              type="button"
              className="task-refresh-btn"
              onClick={() => setIsConfigModalOpen(true)}
              title="Manage custom categories, statuses & per-type fields"
            >
              ⚙️ Customize
            </button>
          )}
          <button
            className="task-refresh-btn"
            onClick={() => {
              if (activeTab === 'calendar') fetchCalendarEvents();
              else if (activeTab === 'reports') fetchReports();
              else fetchTasks(page);
            }}
            title="Refresh Tasks"
          >
            🔄 Refresh
          </button>
        </div>
      </div>

      {/* Main Navigation Tabs */}
      <div className="task-tabs-bar">
        {/* 1. Calendar View (Default) */}
        <button
          className={`task-tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          <span className="task-tab-icon">📅</span>
          Calendar
          <span className="task-tab-badge-default">Default</span>
        </button>

        {/* 2. Tasks (Unified: All | Pending | My Tasks | Assigned) */}
        <button
          className={`task-tab-btn ${activeTab !== 'calendar' && activeTab !== 'reports' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('all');
            setFilterStatus('ALL');
            setPage(1);
          }}
        >
          <span className="task-tab-icon">📋</span>
          Tasks &amp; Pending
          {tabCounts.all > 0 && <span className="task-tab-counter">{tabCounts.all}</span>}
        </button>

        {/* 3. Reports */}
        <button
          className={`task-tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          <span className="task-tab-icon">📊</span>
          Reports
        </button>
      </div>

      {/* =================================================================== */}
      {/* 1. CALENDAR VIEW (DEFAULT) */}
      {/* =================================================================== */}
      {activeTab === 'calendar' && (
        <div className="task-calendar-wrapper">
          {/* Calendar Header Controls */}
          <div className="task-calendar-topbar">
            <div className="task-calendar-nav-group">
              <button className="task-cal-btn" onClick={handlePrevCalendar} title="Previous">
                ◀
              </button>
              <button className="task-cal-btn task-cal-today" onClick={handleTodayCalendar}>
                Today
              </button>
              <button className="task-cal-btn" onClick={handleNextCalendar} title="Next">
                ▶
              </button>
              <h3 className="task-cal-title">{calendarTitle}</h3>
            </div>

            <div className="task-calendar-actions-group">
              {!isEmployee && employees.length > 0 && (
                <div className="task-filter-pill">
                  <span className="task-pill-label">Employee:</span>
                  <select
                    value={filterEmployee}
                    onChange={(e) => setFilterEmployee(e.target.value)}
                    className="task-cal-select"
                  >
                    <option value="ALL">All Team Members</option>
                    <option value="myself">Myself (Retailer)</option>
                    {employees.map((emp) => (
                      <option key={emp.employeeUid} value={emp.employeeUid}>
                        {emp.fullName} ({emp.employeeUid})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="task-view-mode-toggle">
                <button
                  className={`task-mode-btn ${calendarMode === 'month' ? 'active' : ''}`}
                  onClick={() => setCalendarMode('month')}
                >
                  Month
                </button>
                <button
                  className={`task-mode-btn ${calendarMode === 'week' ? 'active' : ''}`}
                  onClick={() => setCalendarMode('week')}
                >
                  Week
                </button>
                <button
                  className={`task-mode-btn ${calendarMode === 'day' ? 'active' : ''}`}
                  onClick={() => setCalendarMode('day')}
                >
                  Day
                </button>
              </div>
            </div>
          </div>

          {/* Calendar Legend */}
          <div className="task-calendar-legend">
            <span className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: '#2563eb' }}></span> In Progress
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: '#10b981' }}></span> Completed
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: '#f59e0b' }}></span> Pending
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: '#64748b' }}></span> Not Started
            </span>
            <span className="legend-item">
              <span className="legend-dot" style={{ backgroundColor: '#ef4444' }}></span> Overdue
            </span>
            {loadingCalendar && (
              <span className="task-cal-loading-pill">
                <span className="task-cal-spinner"></span> Updating events...
              </span>
            )}
          </div>

          <div className="task-calendar-layout">
            {/* MONTH VIEW */}
            {calendarMode === 'month' && (
              <div className="task-month-grid">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="task-month-col-header">
                    {d}
                  </div>
                ))}

                {calendarMonthGrid.map((cell) => {
                  const dayEvents = tasksByDate[cell.dateStr] || [];
                  const isSelected = cell.dateStr === selectedCalendarDay;

                  return (
                    <div
                      key={cell.dateStr}
                      className={`task-cal-day-cell task-cal-compact-cell ${cell.isCurrentMonth ? '' : 'outside-month'} ${cell.isToday ? 'is-today' : ''
                        } ${isSelected ? 'is-selected' : ''} ${dayEvents.length > 0 ? 'has-tasks' : ''}`}
                      onClick={() => setSelectedCalendarDay(cell.dateStr)}
                    >
                      <div className="task-cell-header">
                        <span className={`task-cell-number ${cell.isToday ? 'today-pill' : ''}`}>
                          {cell.dayNum}
                        </span>
                      </div>

                      {dayEvents.length > 0 && (() => {
                        const getEventColor = (ev) => {
                          if (ev.isOverdue) return '#ef4444';
                          const st = normalizeStatusLabel(ev.workStatus);
                          if (st === 'Completed') return '#10b981';
                          if (st === 'Pending') return '#f59e0b';
                          if (st === 'Sent to Vendor') return '#7c3aed';
                          if (st === 'Sent to Govt Portal') return '#0284c7';
                          if (st === 'Received') return '#0d9488';
                          if (st === 'Post/Courier') return '#ea580c';
                          if (st === 'In Progress') return '#2563eb';
                          return '#64748b';
                        };

                        let dotColor = '#64748b';
                        if (dayEvents.some((ev) => ev.isOverdue)) dotColor = '#ef4444';
                        else if (dayEvents.some((ev) => normalizeStatusLabel(ev.workStatus) === 'Pending')) dotColor = '#f59e0b';
                        else if (dayEvents.some((ev) => ['In Progress', 'Sent to Vendor', 'Sent to Govt Portal', 'Received', 'Post/Courier'].includes(ev.workStatus))) dotColor = '#2563eb';
                        else if (dayEvents.every((ev) => ev.workStatus === 'Completed')) dotColor = '#10b981';

                        const dayOfWeek = new Date(cell.dateStr + 'T00:00:00').getDay();
                        const alignRight = dayOfWeek >= 4;

                        return (
                          <>
                            <div className="task-cell-dot-count">
                              <span className="task-summary-dot" style={{ backgroundColor: dotColor }}></span>
                              <span className="task-summary-count">{dayEvents.length}</span>
                            </div>

                            <div className={`task-cal-hover-popup ${alignRight ? 'popup-align-right' : 'popup-align-left'}`}>
                              <div className="task-hover-head">
                                <span>{cell.dayNum} {calendarDate.toLocaleDateString(undefined, { month: 'short' })}</span>
                                <span className="task-hover-badge">{dayEvents.length} {dayEvents.length === 1 ? 'task' : 'tasks'}</span>
                              </div>
                              <div className="task-hover-list">
                                {dayEvents.map((ev) => {
                                  const evColor = getEventColor(ev);
                                  const stLabel = normalizeStatusLabel(ev.workStatus);
                                  return (
                                    <div
                                      key={ev._id || ev.taskId}
                                      className="task-hover-item"
                                      style={{ borderLeftColor: evColor }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleOpenViewModal(ev);
                                      }}
                                    >
                                      <div className="task-hover-item-title">{ev.title}</div>
                                      <div className="task-hover-item-meta">
                                        <span style={{ color: evColor, fontWeight: 700 }}>{stLabel}</span>
                                        <span>•</span>
                                        <span>{ev.assignedToName || 'Retailer'}</span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}

            {/* WEEK VIEW */}
            {calendarMode === 'week' && (
              <div className="task-week-grid">
                {Array.from({ length: 7 }).map((_, idx) => {
                  const day = new Date(calendarDate);
                  day.setDate(calendarDate.getDate() - calendarDate.getDay() + idx);
                  const dateStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(
                    day.getDate()
                  ).padStart(2, '0')}`;
                  const dayEvents = tasksByDate[dateStr] || [];
                  const isToday = dateStr === getTodayString();
                  const isSelected = dateStr === selectedCalendarDay;

                  return (
                    <div
                      key={dateStr}
                      className={`task-week-col ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => setSelectedCalendarDay(dateStr)}
                    >
                      <div className="task-week-col-head">
                        <span className="week-day-name">{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>
                        <span className={`week-day-num ${isToday ? 'today-pill' : ''}`}>{day.getDate()}</span>
                      </div>
                      <div className="task-week-col-body">
                        {dayEvents.map((ev) => (
                          <div
                            key={ev._id || ev.taskId}
                            className={`task-week-card ${ev.isOverdue ? 'is-overdue' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenViewModal(ev);
                            }}
                          >
                            <div className="task-week-card-top">
                              <span className="task-week-badge" style={{ backgroundColor: ev.isOverdue ? '#fee2e2' : '#eff6ff', color: ev.isOverdue ? '#b91c1c' : '#1d4ed8' }}>
                                {ev.isOverdue ? '🚨 Overdue' : ev.priority}
                              </span>
                              <span className="task-week-status">{ev.workStatus}</span>
                            </div>
                            <h4 className="task-week-card-title">{ev.title}</h4>
                            <p className="task-week-card-assignee">
                              👤 {ev.assignmentType === 'employee' ? ev.assignedToName || 'Employee' : 'Retailer'}
                            </p>
                          </div>
                        ))}
                        {dayEvents.length === 0 && (
                          <div className="task-week-empty">No tasks</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* DAY VIEW */}
            {calendarMode === 'day' && (
              <div className="task-day-view">
                <div className="task-day-header">
                  <h4>Schedule for {new Date(selectedCalendarDay + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h4>
                  {canAddTask && (
                    <button
                      className="task-add-day-btn"
                      onClick={() => handleOpenAddModal(selectedCalendarDay)}
                    >
                      + Add Task for this Day
                    </button>
                  )}
                </div>
                <div className="task-day-list">
                  {selectedDateTasks.length === 0 ? (
                    <div className="task-day-no-tasks">
                      <span className="empty-icon">☕</span>
                      <p>No tasks scheduled for this day.</p>
                      {canAddTask && (
                        <button
                          className="task-btn-secondary"
                          onClick={() => handleOpenAddModal(selectedCalendarDay)}
                        >
                          Create a task for {selectedCalendarDay}
                        </button>
                      )}
                    </div>
                  ) : (
                    selectedDateTasks.map((ev) => (
                      <div
                        key={ev._id || ev.taskId}
                        className={`task-day-card ${ev.isOverdue ? 'day-card-overdue' : ''}`}
                        onClick={() => handleOpenViewModal(ev)}
                      >
                        <div className="task-day-card-left">
                          <span className="task-day-tid">{ev.taskId}</span>
                          <h4 className="task-day-title">{ev.title}</h4>
                          <div className="task-day-meta">
                            <span className="task-meta-tag category">{ev.category}</span>
                            <span className={`task-meta-tag priority-${(ev.priority || '').toLowerCase()}`}>
                              {ev.priority}
                            </span>
                            <span className="task-meta-tag assignee">
                              {ev.assignmentType === 'employee'
                                ? `👔 ${ev.assignedToName || 'Employee'}`
                                : ev.assignmentType === 'retailer'
                                  ? `🏬 Retailer (${ev.assignedToUid || ev.retailerId || ''})`
                                  : '👤 Retailer (Myself)'}
                            </span>
                          </div>
                        </div>
                        <div className="task-day-card-right">
                          <span className={`task-status-pill status-${(ev.workStatus || '').replace(/\s+/g, '-').toLowerCase()}`}>
                            {ev.workStatus}
                          </span>
                          {ev.isOverdue && <span className="task-overdue-pill">🚨 OVERDUE</span>}
                          <button className="task-card-view-btn">View Details →</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* Selected Date Inspector Sidebar (Month View) */}
            {calendarMode === 'month' && (
              <div className="task-day-sidebar">
                <div className="task-sidebar-header">
                  <div>
                    <h4>{new Date(selectedCalendarDay + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', weekday: 'short' })}</h4>
                    <span className="task-sidebar-sub">
                      {selectedDateTasks.length} {selectedDateTasks.length === 1 ? 'task' : 'tasks'} scheduled
                    </span>
                  </div>
                  {canAddTask && (
                    <button
                      className="task-sidebar-add-btn"
                      onClick={() => handleOpenAddModal(selectedCalendarDay)}
                      title="Add task on this date"
                    >
                      + Add
                    </button>
                  )}
                </div>

                <div className="task-sidebar-body">
                  {selectedDateTasks.length === 0 ? (
                    <div className="task-sidebar-empty">
                      <p>No tasks scheduled on this day.</p>
                      {canAddTask && (
                        <button
                          className="task-inline-add-link"
                          onClick={() => handleOpenAddModal(selectedCalendarDay)}
                        >
                          + Schedule a Task
                        </button>
                      )}
                    </div>
                  ) : (
                    selectedDateTasks.map((task) => (
                      <div
                        key={task._id || task.taskId}
                        className={`task-sidebar-card ${task.isOverdue ? 'sidebar-overdue' : ''}`}
                        onClick={() => handleOpenViewModal(task)}
                      >
                        <div className="sidebar-card-top">
                          <span className="sidebar-task-id">{task.taskId}</span>
                          <span className={`sidebar-task-status status-${(task.workStatus || '').replace(/\s+/g, '-').toLowerCase()}`}>
                            {task.workStatus}
                          </span>
                        </div>
                        <h5 className="sidebar-task-title">{task.title}</h5>
                        <div className="sidebar-card-bottom">
                          <span className="sidebar-assignee">
                            {task.assignmentType === 'employee'
                              ? `👔 ${task.assignedToName || 'Employee'}`
                              : task.assignmentType === 'retailer'
                                ? `🏬 Retailer (${task.assignedToUid || task.retailerId || ''})`
                                : '👤 Retailer (Myself)'}
                          </span>
                          {task.isOverdue && <span className="sidebar-overdue-tag">Overdue</span>}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 2. TASK LIST / TABLE VIEWS (Tasks, My Tasks, Assigned, etc.) */}
      {/* =================================================================== */}
      {activeTab !== 'calendar' && activeTab !== 'reports' && (
        <div className="task-list-view-wrapper">
          {/* Filters Bar */}
          <div className="task-filters-card">
            {/* Unified View Pills inside Tasks: All | Pending Work | My Tasks | Assigned */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px', paddingBottom: '10px', borderBottom: '1px solid #f1f5f9' }}>
              {[
                { key: 'all', label: 'All Tasks', count: tabCounts.all || 0 },
                { key: 'pending', label: 'Pending Work', count: tabCounts.pending || 0 },
                { key: 'my_tasks', label: 'My Tasks', count: tabCounts.myTasks || 0 },
                { key: 'assigned', label: 'Assigned to Staff', count: tabCounts.assigned || 0 }
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => {
                    setActiveTab(pill.key);
                    setFilterStatus('ALL');
                    setPage(1);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '6px 12px',
                    borderRadius: '999px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: activeTab === pill.key ? '1px solid #ea580c' : '1px solid #cbd5e1',
                    background: activeTab === pill.key ? '#ea580c' : '#ffffff',
                    color: activeTab === pill.key ? '#ffffff' : '#334155'
                  }}
                >
                  <span>{pill.label}</span>
                  <span
                    style={{
                      fontSize: '11px',
                      padding: '1px 6px',
                      borderRadius: '999px',
                      background: activeTab === pill.key ? 'rgba(255,255,255,0.22)' : '#f1f5f9',
                      color: activeTab === pill.key ? '#ffffff' : '#475569'
                    }}
                  >
                    {pill.count}
                  </span>
                </button>
              ))}
            </div>
            <div className="task-filter-row">
              <div className="task-search-box">
                <span className="task-search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search by Title, Task ID, Description..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="task-search-input"
                />
                {searchQuery && (
                  <button className="task-clear-search" onClick={() => setSearchQuery('')}>
                    ✕
                  </button>
                )}
              </div>

              {!isEmployee && (
                <div className="task-filter-group">
                  <label>Assignee:</label>
                  <select
                    value={filterEmployee}
                    onChange={(e) => setFilterEmployee(e.target.value)}
                    className="task-filter-select"
                  >
                    <option value="ALL">All Assignees</option>
                    <option value="myself">Myself (Retailer)</option>
                    {employees.map((emp) => (
                      <option key={emp.employeeUid} value={emp.employeeUid}>
                        {emp.fullName} ({emp.employeeUid})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="task-filter-group">
                <label>Priority:</label>
                <select
                  value={filterPriority}
                  onChange={(e) => setFilterPriority(e.target.value)}
                  className="task-filter-select"
                >
                  <option value="ALL">All Priorities</option>
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="task-filter-group">
                <label>Status:</label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="task-filter-select"
                >
                  <option value="ALL">All Statuses</option>
                  {taskStatuses.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="task-filter-group">
                <label>Category:</label>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="task-filter-select"
                >
                  <option value="ALL">All Categories</option>
                  {taskCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {(searchQuery || filterEmployee !== 'ALL' || filterPriority !== 'ALL' || filterStatus !== 'ALL' || filterCategory !== 'ALL' || filterStartDate || filterEndDate) && (
                <button
                  className="task-reset-filter-btn"
                  onClick={() => {
                    setSearchQuery('');
                    setFilterEmployee('ALL');
                    setFilterPriority('ALL');
                    setFilterStatus('ALL');
                    setFilterCategory('ALL');
                    setFilterStartDate('');
                    setFilterEndDate('');
                  }}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Table Container */}
          <div className="task-table-card">
            {loadingTasks ? (
              <div className="task-loading-state">
                <div className="task-spinner"></div>
                <p>Loading tasks...</p>
              </div>
            ) : tasks.length === 0 ? (
              <div className="task-empty-state">
                <div className="task-empty-icon">
                  {activeTab === 'pending' ? '✅' : activeTab === 'assigned' ? '👥' : '📂'}
                </div>
                <h3>
                  {activeTab === 'pending'
                    ? 'No Pending Work'
                    : activeTab === 'assigned'
                      ? 'No Assigned Tasks'
                      : 'No Tasks Found'}
                </h3>
                <p>
                  {searchQuery || filterEmployee !== 'ALL' || filterStatus !== 'ALL' || filterCategory !== 'ALL' || filterPriority !== 'ALL'
                    ? 'No tasks match your current filters.'
                    : activeTab === 'pending'
                      ? 'All customer work is completed or none added yet.'
                      : activeTab === 'assigned'
                        ? 'Tasks assigned to staff members will appear here.'
                        : 'Create a task to start tracking work.'}
                </p>
                {canAddTask && activeTab !== 'pending' && (
                  <button className="task-add-btn" onClick={() => handleOpenAddModal()}>
                    + Add New Task
                  </button>
                )}
              </div>
            ) : (
              <div className="task-table-responsive">
                <table className="task-table">
                  <thead>
                    <tr>
                      <th>Task ID</th>
                      <th>Title & Category</th>
                      <th>Assigned To</th>
                      <th>Start Date</th>
                      <th>Due Date</th>
                      <th>Priority</th>
                      <th>Work Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => {
                      const isOverdue = task.isOverdue;
                      let assignedLabel = task.assignedToName || 'Retailer';
                      if (task.assignmentType === 'employee') {
                        if (Array.isArray(task.assignedEmployees) && task.assignedEmployees.length > 0) {
                          assignedLabel = task.assignedEmployees.map((e) => e.employeeName).join(', ');
                        } else if (task.assignedToName) {
                          assignedLabel = task.assignedToName;
                        }
                      } else if (task.assignmentType === 'retailer') {
                        assignedLabel = 'Retailer';
                      }

                      return (
                        <tr
                          key={task._id || task.taskId}
                          className={isOverdue ? 'row-overdue' : ''}
                          onClick={() => handleOpenViewModal(task)}
                          style={{ cursor: 'pointer' }}
                        >
                          <td>
                            <span className="task-id-badge">{task.taskId}</span>
                          </td>

                          <td>
                            <div className="task-title-cell">
                              <span className="task-title-text">{task.title}</span>
                              <span className="task-cat-tag">{task.category || 'General'}</span>
                            </div>
                          </td>

                          <td>
                            <div className="task-assignee-cell">
                              <span className="assignee-avatar">
                                {task.assignmentType === 'employee' ? '👔' : '👤'}
                              </span>
                              <span className="assignee-name" title={assignedLabel}>
                                {assignedLabel}
                              </span>
                            </div>
                          </td>

                          <td>
                            <span className="task-date-text">{task.startDate || '—'}</span>
                          </td>

                          <td>
                            <div className="task-due-cell">
                              <span className={`task-date-text ${isOverdue ? 'text-overdue' : ''}`}>
                                {task.dueDate || '—'}
                              </span>
                              {isOverdue && <span className="task-overdue-tag">Overdue</span>}
                            </div>
                          </td>

                          <td onClick={(e) => e.stopPropagation()}>
                            {canUserEditTask(task) ? (
                              <select
                                className={`task-inline-select prio-${(task.priority || 'medium').toLowerCase()}`}
                                value={task.priority || 'Medium'}
                                onChange={(e) => handleInlinePriorityChange(task, e.target.value)}
                                title="Change Priority"
                              >
                                {PRIORITIES.map((p) => (
                                  <option key={p.value} value={p.value}>{p.label}</option>
                                ))}
                              </select>
                            ) : (
                              <span className={`task-prio-badge prio-${(task.priority || 'medium').toLowerCase()}`}>
                                {task.priority || 'Medium'}
                              </span>
                            )}
                          </td>

                          <td onClick={(e) => e.stopPropagation()}>
                            {canUserEditTask(task) ? (
                              <select
                                className={`task-inline-select status-${(task.workStatus || 'not-started').replace(/[\s/]+/g, '-').toLowerCase()}`}
                                value={normalizeStatusLabel(task.workStatus)}
                                onChange={(e) => handleInlineStatusChange(task, e.target.value)}
                                title="Change Work Status"
                              >
                                {taskStatuses.map((st) => (
                                  <option key={st.value} value={st.value}>
                                    {st.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span className={`task-status-badge status-${(task.workStatus || 'not-started').replace(/\s+/g, '-').toLowerCase()}`}>
                                {task.workStatus}
                              </span>
                            )}
                          </td>

                          <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                            <div className="task-row-actions">
                              <button
                                className="task-act-btn view"
                                onClick={() => handleOpenViewModal(task)}
                                title="View Details"
                              >
                                👁️
                              </button>
                              {canUserEditTask(task) && (
                                <button
                                  className="task-act-btn edit"
                                  onClick={() => handleOpenEditModal(task)}
                                  title="Edit Task"
                                >
                                  ✏️
                                </button>
                              )}
                              {canUserDeleteTask(task) && (
                                <button
                                  className="task-act-btn delete"
                                  onClick={() => handleDeleteTask(task)}
                                  title="Delete Task"
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="task-pagination-bar">
                <span className="task-pagination-info">
                  Showing page {page} of {totalPages} ({totalCount} total tasks)
                </span>
                <div className="task-pagination-buttons">
                  <button
                    className="task-page-btn"
                    disabled={page <= 1}
                    onClick={() => fetchTasks(page - 1)}
                  >
                    ◀ Prev
                  </button>
                  <span className="task-page-current">{page}</span>
                  <button
                    className="task-page-btn"
                    disabled={page >= totalPages}
                    onClick={() => fetchTasks(page + 1)}
                  >
                    Next ▶
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. REPORTS & EXCEL EXPORT SECTION */}
      {/* =================================================================== */}
      {activeTab === 'reports' && (
        <div className="task-reports-wrapper">
          <div className="task-reports-filter-card">
            <div className="reports-filter-left">
              <span className="reports-icon">📊</span>
              <div>
                <h3>Task Performance & Summary Reports</h3>
                <p>Task status analytics and multi-sheet Excel (.xlsx) export.</p>
              </div>
            </div>

            <div className="reports-filter-controls">
              <div className="report-control-item">
                <label>Time Range:</label>
                <select
                  value={reportRange}
                  onChange={(e) => setReportRange(e.target.value)}
                  className="report-select"
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                  <option value="custom">Custom Date Range</option>
                </select>
              </div>

              {reportRange === 'custom' && (
                <>
                  <div className="report-control-item">
                    <label>From:</label>
                    <input
                      type="date"
                      value={reportStartDate}
                      onChange={(e) => setReportStartDate(e.target.value)}
                      className="report-date-input"
                    />
                  </div>
                  <div className="report-control-item">
                    <label>To:</label>
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={(e) => setReportEndDate(e.target.value)}
                      className="report-date-input"
                    />
                  </div>
                </>
              )}

              {!isEmployee && (
                <div className="report-control-item">
                  <label>Employee:</label>
                  <select
                    value={reportEmployee}
                    onChange={(e) => setReportEmployee(e.target.value)}
                    className="report-select"
                  >
                    <option value="ALL">All Team Members</option>
                    <option value="myself">Retailer Only</option>
                    {employees.map((emp) => (
                      <option key={emp.employeeUid} value={emp.employeeUid}>
                        {emp.fullName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                className="task-excel-export-btn"
                onClick={handleExportExcel}
                disabled={exportingExcel || loadingReports}
              >
                <span className="excel-icon">📥</span>
                {exportingExcel ? 'Generating Spreadsheet...' : 'Download Excel (.xlsx)'}
              </button>
            </div>
          </div>

          {loadingReports ? (
            <div className="task-loading-state">
              <div className="task-spinner"></div>
              <p>Aggregating report telemetry...</p>
            </div>
          ) : reportStats ? (
            <div className="task-reports-content">
              {/* Top KPI Cards */}
              <div className="task-kpi-grid">
                <div className="task-kpi-card total">
                  <div className="kpi-icon-box">📋</div>
                  <div className="kpi-body">
                    <span className="kpi-label">Total Tasks</span>
                    <h2 className="kpi-value">{reportStats.total || 0}</h2>
                  </div>
                </div>

                <div className="task-kpi-card completed">
                  <div className="kpi-icon-box">✅</div>
                  <div className="kpi-body">
                    <span className="kpi-label">Completed</span>
                    <h2 className="kpi-value">{reportStats.completed || 0}</h2>
                  </div>
                </div>

                <div className="task-kpi-card in-progress">
                  <div className="kpi-icon-box">🔄</div>
                  <div className="kpi-body">
                    <span className="kpi-label">In Progress</span>
                    <h2 className="kpi-value">{reportStats.inProgress || 0}</h2>
                  </div>
                </div>

                <div className="task-kpi-card pending">
                  <div className="kpi-icon-box">⏳</div>
                  <div className="kpi-body">
                    <span className="kpi-label">Pending / Not Started</span>
                    <h2 className="kpi-value">{reportStats.pending || 0}</h2>
                  </div>
                </div>

                <div className="task-kpi-card overdue">
                  <div className="kpi-icon-box">🚨</div>
                  <div className="kpi-body">
                    <span className="kpi-label">Overdue Tasks</span>
                    <h2 className="kpi-value text-danger">{reportStats.overdue || 0}</h2>
                  </div>
                </div>

                <div className="task-kpi-card rate">
                  <div className="kpi-icon-box">📈</div>
                  <div className="kpi-body">
                    <span className="kpi-label">Completion Rate</span>
                    <h2 className="kpi-value">{reportStats.completionRate || 0}%</h2>
                  </div>
                </div>
              </div>

              {/* Visual SVG Donut Charts (Clean, Easy to Understand) */}
              <div className="task-charts-grid">
                <div className="task-chart-card">
                  <div className="chart-card-header" style={{ textAlign: 'left' }}>
                    <h4>Work Status</h4>
                    <span className="chart-sub">Active &amp; completed tasks</span>
                  </div>
                  {(() => {
                    const slices = taskStatuses
                      .map((st) => ({
                        label: st.label,
                        value: reportStats.statusBreakdown ? reportStats.statusBreakdown[st.value] || 0 : 0,
                        color: st.color || '#64748b'
                      }))
                      .filter((s) => s.value > 0);
                    const total = slices.reduce((sum, s) => sum + s.value, 0);
                    const r = 56;
                    const c = 2 * Math.PI * r;
                    let offset = 0;

                    if (total === 0) {
                      return <div className="task-donut-empty">No task data for this period.</div>;
                    }
                    return (
                      <div className="task-donut-layout">
                        <svg viewBox="0 0 150 150" className="task-donut-svg">
                          <circle cx="75" cy="75" r={r} fill="none" stroke="#f1f5f9" strokeWidth="22" />
                          {slices.map((s) => {
                            const frac = s.value / total;
                            const dash = frac * c;
                            const el = (
                              <circle
                                key={s.label}
                                cx="75"
                                cy="75"
                                r={r}
                                fill="none"
                                stroke={s.color}
                                strokeWidth="22"
                                strokeDasharray={`${dash} ${c - dash}`}
                                strokeDashoffset={-offset}
                                transform="rotate(-90 75 75)"
                              >
                                <title>{`${s.label}: ${s.value} (${Math.round(frac * 100)}%)`}</title>
                              </circle>
                            );
                            offset += dash;
                            return el;
                          })}
                          <text x="75" y="71" textAnchor="middle" className="task-donut-big">{reportStats.completionRate || 0}%</text>
                          <text x="75" y="88" textAnchor="middle" className="task-donut-small">Done</text>
                        </svg>
                        <div className="task-donut-legend">
                          {slices.map((s) => (
                            <div key={s.label} className="task-donut-legend-row">
                              <span className="task-donut-dot" style={{ backgroundColor: s.color }} />
                              <span className="task-donut-lbl">{s.label}</span>
                              <strong className="task-donut-val">{s.value} <small>({Math.round((s.value / total) * 100)}%)</small></strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="task-chart-card">
                  <div className="chart-card-header" style={{ textAlign: 'left' }}>
                    <h4>Priority Breakdown</h4>
                    <span className="chart-sub">Urgency of workload</span>
                  </div>
                  {(() => {
                    const slices = PRIORITIES
                      .map((pr) => ({
                        label: pr.label,
                        value: reportStats.priorityBreakdown ? reportStats.priorityBreakdown[pr.value] || 0 : 0,
                        color: pr.color || '#64748b'
                      }))
                      .filter((s) => s.value > 0);
                    const total = slices.reduce((sum, s) => sum + s.value, 0);
                    const r = 56;
                    const c = 2 * Math.PI * r;
                    let offset = 0;

                    if (total === 0) {
                      return <div className="task-donut-empty">No task data for this period.</div>;
                    }
                    return (
                      <div className="task-donut-layout">
                        <svg viewBox="0 0 150 150" className="task-donut-svg">
                          <circle cx="75" cy="75" r={r} fill="none" stroke="#f1f5f9" strokeWidth="22" />
                          {slices.map((s) => {
                            const frac = s.value / total;
                            const dash = frac * c;
                            const el = (
                              <circle
                                key={s.label}
                                cx="75"
                                cy="75"
                                r={r}
                                fill="none"
                                stroke={s.color}
                                strokeWidth="22"
                                strokeDasharray={`${dash} ${c - dash}`}
                                strokeDashoffset={-offset}
                                transform="rotate(-90 75 75)"
                              >
                                <title>{`${s.label}: ${s.value} (${Math.round(frac * 100)}%)`}</title>
                              </circle>
                            );
                            offset += dash;
                            return el;
                          })}
                          <text x="75" y="71" textAnchor="middle" className="task-donut-big">{total}</text>
                          <text x="75" y="88" textAnchor="middle" className="task-donut-small">Tasks</text>
                        </svg>
                        <div className="task-donut-legend">
                          {slices.map((s) => (
                            <div key={s.label} className="task-donut-legend-row">
                              <span className="task-donut-dot" style={{ backgroundColor: s.color }} />
                              <span className="task-donut-lbl">{s.label}</span>
                              <strong className="task-donut-val">{s.value} <small>({Math.round((s.value / total) * 100)}%)</small></strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="task-chart-card full-width">
                  <div className="chart-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <div>
                      <h4>Category Performance</h4>
                      <span className="chart-sub">Active categories ranked by task volume</span>
                    </div>
                    <span className="cat-active-badge">
                      {taskCategories.filter((c) => (reportStats.categoryBreakdown?.[c] || 0) > 0).length} active of {taskCategories.length}
                    </span>
                  </div>

                  {(() => {
                    const palette = ['#2563eb', '#ea580c', '#10b981', '#7c3aed', '#0d9488', '#f59e0b', '#ec4899', '#0284c7'];
                    const items = taskCategories.map((cat) => ({
                      cat,
                      count: reportStats.categoryBreakdown ? reportStats.categoryBreakdown[cat] || 0 : 0
                    }));
                    const active = items.filter((i) => i.count > 0).sort((a, b) => b.count - a.count);
                    const empty = items.filter((i) => i.count === 0);
                    const maxCount = active.length > 0 ? Math.max(...active.map((i) => i.count), 1) : 1;

                    if (active.length === 0) {
                      return <div className="task-donut-empty">No category activity yet for this period.</div>;
                    }

                    return (
                      <div>
                        <div className="cat-visual-bars">
                          {active.map((item, idx) => {
                            const pct = reportStats.total > 0 ? Math.round((item.count / reportStats.total) * 100) : 0;
                            const heightPct = Math.max(18, Math.round((item.count / maxCount) * 100));
                            const color = palette[idx % palette.length];
                            return (
                              <div key={item.cat} className="cat-vbar-col" title={`${item.cat}: ${item.count} task(s) (${pct}%)`}>
                                <div className="cat-vbar-count" style={{ color }}>{item.count}</div>
                                <div className="cat-vbar-track">
                                  <div
                                    className="cat-vbar-fill"
                                    style={{
                                      height: `${heightPct}%`,
                                      background: `linear-gradient(180deg, ${color} 0%, ${color}cc 100%)`
                                    }}
                                  >
                                    <span className="cat-vbar-pct">{pct}%</span>
                                  </div>
                                </div>
                                <div className="cat-vbar-label">{item.cat}</div>
                              </div>
                            );
                          })}
                        </div>

                        {empty.length > 0 && (
                          <div className="cat-idle-strip">
                            <span className="cat-idle-title">No tasks yet:</span>
                            {empty.map((item) => (
                              <span key={item.cat} className="cat-idle-pill">{item.cat}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Employee Performance Breakdown Table */}
              {!isEmployee && (
                <div className="task-emp-perf-card">
                  <div className="emp-perf-header">
                    <div>
                      <h4>Employee-Wise Task Completion & Performance</h4>
                      <p>Real-time completion metrics and efficiency monitoring for staff assigned to this shop.</p>
                    </div>
                  </div>

                  {reportStats.employeePerformance && reportStats.employeePerformance.length > 0 ? (
                    <div className="task-table-responsive">
                      <table className="task-table">
                        <thead>
                          <tr>
                            <th>Employee</th>
                            <th>Department</th>
                            <th>Total Assigned</th>
                            <th>Completed</th>
                            <th>In Progress</th>
                            <th>Overdue</th>
                            <th>Completion Rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {reportStats.employeePerformance.map((emp) => (
                            <tr key={emp.employeeUid}>
                              <td>
                                <div className="task-assignee-cell">
                                  <span className="assignee-avatar">👔</span>
                                  <div>
                                    <strong>{emp.employeeName}</strong>
                                    <div className="emp-uid-sub">{emp.employeeUid}</div>
                                  </div>
                                </div>
                              </td>
                              <td>{emp.department || 'Operations'}</td>
                              <td><strong>{emp.totalAssigned}</strong></td>
                              <td>
                                <span className="text-success font-semibold">{emp.completed}</span>
                              </td>
                              <td>{emp.inProgress}</td>
                              <td>
                                <span className={emp.overdue > 0 ? 'text-danger font-semibold' : ''}>
                                  {emp.overdue}
                                </span>
                              </td>
                              <td>
                                <div className="perf-rate-box">
                                  <div className="perf-rate-track">
                                    <div
                                      className="perf-rate-fill"
                                      style={{
                                        width: `${emp.completionRate}%`,
                                        backgroundColor:
                                          emp.completionRate >= 75
                                            ? '#10b981'
                                            : emp.completionRate >= 40
                                              ? '#f59e0b'
                                              : '#ef4444'
                                      }}
                                    ></div>
                                  </div>
                                  <span className="perf-rate-text">{emp.completionRate}%</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="task-empty-state">
                      <p>No employee task assignments found in this date range.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. ADD / EDIT TASK MODAL */}
      {/* =================================================================== */}
      {isAddEditModalOpen && isActiveTab && typeof document !== 'undefined' && createPortal(
        <div className="task-modal-backdrop" onClick={() => setIsAddEditModalOpen(false)}>
          <div className="task-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="task-modal-header">
              <div className="modal-title-box">
                <span className="modal-icon">{editingTask ? '✏️' : '➕'}</span>
                <div>
                  <h3>{editingTask ? `Edit Task (${editingTask.taskId})` : 'Create New Task'}</h3>
                  <p>Organize assignments, deadlines, priority, and assignees.</p>
                </div>
              </div>
              <button
                className="task-modal-close-btn"
                onClick={() => setIsAddEditModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="tm-form-wrap">
              <div className="tm-scroll-body">
                {/* Section 1: Task Info */}
                <div className="tm-section">
                  <div className="tm-field">
                    <label className="tm-label required-label">Task Title</label>
                    <input
                      type="text"
                      placeholder="e.g. Verify Customer Aadhaar Documents"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className={`task-input tm-input tm-title-input ${formErrors.title ? 'is-invalid' : ''}`}
                    />
                    {formErrors.title && <span className="field-err">{formErrors.title}</span>}
                  </div>

                  <div className="tm-field">
                    <label className="tm-label">Description</label>
                    <textarea
                      rows={2}
                      placeholder="Short instructions or context (optional)..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="task-textarea tm-textarea"
                    ></textarea>
                  </div>

                  <div className="tm-grid-2">
                    <div className="tm-field">
                      <label className="tm-label">Category / Work Type</label>
                      <select
                        value={formData.category}
                        onChange={async (e) => {
                          const val = e.target.value;
                          if (val === '__CREATE_NEW_CAT__') {
                            const { value: newCat } = await Swal.fire({
                              title: 'Create New Category',
                              input: 'text',
                              inputPlaceholder: 'e.g. Driving License',
                              showCancelButton: true,
                              confirmButtonColor: '#ea580c',
                              confirmButtonText: 'Add Category',
                              inputValidator: (v) => (!v || !v.trim() ? 'Enter a category name' : null)
                            });
                            if (newCat && newCat.trim()) {
                              const clean = newCat.trim();
                              const nextCats = taskCategories.includes(clean) ? taskCategories : [...taskCategories, clean];
                              await saveTaskConfig(nextCats, taskStatuses, dynamicFieldsByCategory);
                              setFormData((prev) => ({ ...prev, category: clean, dynamicFields: {} }));
                            }
                            return;
                          }
                          setFormData({ ...formData, category: val, dynamicFields: {} });
                        }}
                        className="task-select tm-input"
                      >
                        {taskCategories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                        <option value="__CREATE_NEW_CAT__">＋ Create New Category...</option>
                      </select>
                    </div>

                    <div className="tm-field">
                      <label className="tm-label">Work Status</label>
                      <select
                        value={formData.workStatus || 'Not Started'}
                        onChange={async (e) => {
                          const val = e.target.value;
                          if (val === '__CREATE_NEW_STATUS__') {
                            const { value: newSt } = await Swal.fire({
                              title: 'Create New Status',
                              input: 'text',
                              inputPlaceholder: 'e.g. Sent to Courier',
                              showCancelButton: true,
                              confirmButtonColor: '#ea580c',
                              confirmButtonText: 'Add Status',
                              inputValidator: (v) => (!v || !v.trim() ? 'Enter a status name' : null)
                            });
                            if (newSt && newSt.trim()) {
                              const clean = newSt.trim();
                              const exists = taskStatuses.some((s) => s.value.toLowerCase() === clean.toLowerCase());
                              const nextStatuses = exists
                                ? taskStatuses
                                : [...taskStatuses, { value: clean, label: clean, color: '#7c3aed', bg: '#f5f3ff', icon: '📌' }];
                              await saveTaskConfig(taskCategories, nextStatuses, dynamicFieldsByCategory);
                              setFormData((prev) => ({ ...prev, workStatus: clean }));
                            }
                            return;
                          }
                          setFormData({ ...formData, workStatus: val });
                        }}
                        className="task-select tm-input"
                      >
                        {taskStatuses.map((st) => (
                          <option key={st.value} value={st.value}>
                            {st.icon} {st.label}
                          </option>
                        ))}
                        <option value="__CREATE_NEW_STATUS__">＋ Create New Status...</option>
                      </select>
                    </div>
                  </div>

                  <div className="tm-grid-2">
                    <div className="tm-field">
                      <label className="tm-label">Priority</label>
                      <select
                        value={formData.priority}
                        onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                        className="task-select tm-input"
                      >
                        {PRIORITIES.map((p) => (
                          <option key={p.value} value={p.value}>
                            {p.value === 'Urgent' ? '🔴 ' : p.value === 'High' ? '🟠 ' : p.value === 'Medium' ? '🔵 ' : '⚪ '}
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="tm-field">
                      <label className="tm-label">Operated By</label>
                      <select
                        value={formData.operatedByUid || ''}
                        onChange={async (e) => {
                          const val = e.target.value;
                          if (val === '__CREATE_OPERATOR__') {
                            const { value: formVals } = await Swal.fire({
                              title: 'Add New Staff / Operator',
                              html: `
                                <div style="text-align:left; font-size:13px;">
                                  <label style="display:block; margin-bottom:4px; font-weight:700;">Full Name *</label>
                                  <input id="q-emp-name" type="text" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="Staff full name" />
                                  <label style="display:block; margin-bottom:4px; font-weight:700;">Mobile Number (10 digits) *</label>
                                  <input id="q-emp-mob" type="tel" maxlength="10" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="10-digit mobile" />
                                  <label style="display:block; margin-bottom:4px; font-weight:700;">Designation (optional)</label>
                                  <input id="q-emp-role" type="text" class="swal2-input" style="margin:0; width:100%;" placeholder="e.g. Operator" />
                                </div>
                              `,
                              showCancelButton: true,
                              confirmButtonColor: '#ea580c',
                              confirmButtonText: 'Add Staff',
                              preConfirm: () => {
                                const name = document.getElementById('q-emp-name').value.trim();
                                const mob = document.getElementById('q-emp-mob').value.replace(/\D/g, '');
                                if (!name) {
                                  Swal.showValidationMessage('Enter staff name');
                                  return false;
                                }
                                if (mob.length !== 10) {
                                  Swal.showValidationMessage('Enter a valid 10-digit mobile number');
                                  return false;
                                }
                                return {
                                  fullName: name,
                                  mobileNumber: mob,
                                  designation: document.getElementById('q-emp-role').value.trim() || 'Operator'
                                };
                              }
                            });
                            if (formVals) {
                              try {
                                const empRes = await apiFetch('/api/crm/employees', {
                                  method: 'POST',
                                  headers: getRequestHeaders(),
                                  body: JSON.stringify({
                                    retailerId: activeRetailerId,
                                    fullName: formVals.fullName,
                                    mobileNumber: formVals.mobileNumber || '9999999999',
                                    designation: formVals.designation,
                                    status: 'Active'
                                  })
                                });
                                const empData = await empRes.json();
                                if (empRes.ok && empData.success && empData.employee) {
                                  const newEmp = empData.employee;
                                  setEmployees((prev) => [...prev, newEmp]);
                                  setFormData((prev) => ({
                                    ...prev,
                                    operatedByUid: newEmp.employeeUid,
                                    operatedByName: newEmp.fullName
                                  }));
                                  Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Added "${newEmp.fullName}"`, showConfirmButton: false, timer: 1200 });
                                } else {
                                  Swal.fire({ icon: 'error', title: 'Could not add staff', text: empData.message || 'Please check details.' });
                                }
                              } catch (err) {
                                Swal.fire({ icon: 'error', title: 'Error', text: err.message });
                              }
                            }
                            return;
                          }
                          if (!val) {
                            setFormData({ ...formData, operatedByUid: '', operatedByName: '' });
                          } else if (val === activeRetailerId) {
                            setFormData({ ...formData, operatedByUid: activeRetailerId, operatedByName: 'Retailer' });
                          } else {
                            const emp = employees.find(em => em.employeeUid === val);
                            setFormData({ ...formData, operatedByUid: val, operatedByName: emp ? emp.fullName : val });
                          }
                        }}
                        className="task-select tm-input"
                      >
                        <option value="">Select Operator...</option>
                        <option value={activeRetailerId}>👑 Retailer (Owner)</option>
                        {employees.map((emp) => (
                          <option key={emp.employeeUid} value={emp.employeeUid}>
                            👔 {emp.fullName} ({emp.employeeUid})
                          </option>
                        ))}
                        {formData.operatedByUid &&
                          formData.operatedByUid !== activeRetailerId &&
                          !employees.some((emp) => emp.employeeUid === formData.operatedByUid) && (
                            <option value={formData.operatedByUid}>
                              👤 {formData.operatedByName || formData.operatedByUid} ({formData.operatedByUid} — inactive)
                            </option>
                          )}
                        {!isEmployee && <option value="__CREATE_OPERATOR__">＋ Add New Staff / Operator...</option>}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Category-specific details (soft inline band) */}
                {Array.isArray(dynamicFieldsByCategory[formData.category]) &&
                  dynamicFieldsByCategory[formData.category].length > 0 && (() => {
                    const catFields = dynamicFieldsByCategory[formData.category];
                    const gridCls = catFields.length === 2 ? 'tm-grid-2' : 'tm-grid-3';
                    return (
                      <div className="tm-tinted-band">
                        <div className="tm-section-title">{formData.category} Details</div>
                        <div className={gridCls}>
                          {catFields.map((df) => (
                            <div key={df.key} className="tm-field">
                              <label className="tm-label">{df.label} {df.required ? '*' : ''}</label>
                              <input
                                type={df.type === 'date' ? 'date' : df.type === 'number' ? 'number' : 'text'}
                                className="task-input tm-input"
                                placeholder={df.placeholder || ''}
                                required={Boolean(df.required)}
                                value={(formData.dynamicFields && formData.dynamicFields[df.key]) || ''}
                                onChange={(e) =>
                                  setFormData({
                                    ...formData,
                                    dynamicFields: {
                                      ...(formData.dynamicFields || {}),
                                      [df.key]: e.target.value
                                    }
                                  })
                                }
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                <div className="tm-divider" />

                {/* Section 2: Schedule & Assignment */}
                <div className="tm-section">
                  <div className="tm-section-title">Schedule &amp; Assignment</div>

                  <div className="tm-grid-3">
                    <div className="tm-field">
                      <label className="tm-label required-label">Start Date</label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                        className={`task-input tm-input ${formErrors.startDate ? 'is-invalid' : ''}`}
                      />
                      {formErrors.startDate && <span className="field-err">{formErrors.startDate}</span>}
                    </div>

                    <div className="tm-field">
                      <label className="tm-label required-label">Due Date</label>
                      <input
                        type="date"
                        value={formData.dueDate}
                        onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                        className={`task-input tm-input ${formErrors.dueDate ? 'is-invalid' : ''}`}
                      />
                      {formErrors.dueDate && <span className="field-err">{formErrors.dueDate}</span>}
                    </div>

                    <div className="tm-field">
                      <label className="tm-label required-label">Assigned To</label>
                      <select
                        className={`task-select tm-input ${formErrors.assignedEmployeeUids ? 'is-invalid' : ''}`}
                        value={
                          formData.assignmentType === 'retailer'
                            ? '__RETAILER__'
                            : formData.assignmentType === 'myself'
                              ? '__MYSELF__'
                              : formData.assignedEmployeeUids.length === 1
                                ? formData.assignedEmployeeUids[0]
                                : '__MULTI__'
                        }
                        onChange={async (e) => {
                          const val = e.target.value;
                          if (val === '__CREATE_ASSIGNEE__') {
                            const { value: formVals } = await Swal.fire({
                              title: 'Add New Staff / Employee',
                              html: `
                                <div style="text-align:left; font-size:13px;">
                                  <label style="display:block; margin-bottom:4px; font-weight:700;">Full Name *</label>
                                  <input id="q-assign-name" type="text" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="Staff full name" />
                                  <label style="display:block; margin-bottom:4px; font-weight:700;">Mobile Number (10 digits) *</label>
                                  <input id="q-assign-mob" type="tel" maxlength="10" class="swal2-input" style="margin:0 0 10px 0; width:100%;" placeholder="10-digit mobile" />
                                  <label style="display:block; margin-bottom:4px; font-weight:700;">Designation (optional)</label>
                                  <input id="q-assign-role" type="text" class="swal2-input" style="margin:0; width:100%;" placeholder="e.g. Operator" />
                                </div>
                              `,
                              showCancelButton: true,
                              confirmButtonColor: '#ea580c',
                              confirmButtonText: 'Add Staff',
                              preConfirm: () => {
                                const name = document.getElementById('q-assign-name').value.trim();
                                const mob = document.getElementById('q-assign-mob').value.replace(/\D/g, '');
                                if (!name) {
                                  Swal.showValidationMessage('Enter staff name');
                                  return false;
                                }
                                if (mob.length !== 10) {
                                  Swal.showValidationMessage('Enter a valid 10-digit mobile number');
                                  return false;
                                }
                                return {
                                  fullName: name,
                                  mobileNumber: mob,
                                  designation: document.getElementById('q-assign-role').value.trim() || 'Operator'
                                };
                              }
                            });
                            if (formVals) {
                              try {
                                const empRes = await apiFetch('/api/crm/employees', {
                                  method: 'POST',
                                  headers: getRequestHeaders(),
                                  body: JSON.stringify({
                                    retailerId: activeRetailerId,
                                    fullName: formVals.fullName,
                                    mobileNumber: formVals.mobileNumber || '9999999999',
                                    designation: formVals.designation,
                                    status: 'Active'
                                  })
                                });
                                const empData = await empRes.json();
                                if (empRes.ok && empData.success && empData.employee) {
                                  const newEmp = empData.employee;
                                  setEmployees((prev) => [...prev, newEmp]);
                                  setFormData((prev) => ({
                                    ...prev,
                                    assignmentType: 'employee',
                                    assignedEmployeeUids: [newEmp.employeeUid]
                                  }));
                                  Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Added & assigned "${newEmp.fullName}"`, showConfirmButton: false, timer: 1200 });
                                } else {
                                  Swal.fire({ icon: 'error', title: 'Could not add staff', text: empData.message || 'Please check details.' });
                                }
                              } catch (err) {
                                Swal.fire({ icon: 'error', title: 'Error', text: err.message });
                              }
                            }
                            return;
                          }
                          if (val === '__RETAILER__') {
                            setFormData({ ...formData, assignmentType: 'retailer', assignedEmployeeUids: [] });
                          } else if (val === '__MYSELF__') {
                            setFormData({
                              ...formData,
                              assignmentType: 'myself',
                              assignedEmployeeUids: isEmployee && currentEmployeeUid ? [currentEmployeeUid] : []
                            });
                          } else if (val === '__MULTI__') {
                            setFormData({ ...formData, assignmentType: 'employee' });
                          } else {
                            setFormData({ ...formData, assignmentType: 'employee', assignedEmployeeUids: [val] });
                          }
                        }}
                      >
                        {isEmployee ? (
                          <>
                            <option value="__RETAILER__">🏬 Retailer ({activeRetailerId})</option>
                            <option value="__MYSELF__">👤 Myself ({currentEmployeeName})</option>
                            {employees
                              .filter((emp) => emp.employeeUid !== currentEmployeeUid)
                              .map((emp) => (
                                <option key={emp.employeeUid} value={emp.employeeUid}>
                                  👔 {emp.fullName} ({emp.employeeUid})
                                </option>
                              ))}
                            <option value="__MULTI__">👥 Multiple Staff Members...</option>
                          </>
                        ) : (
                          <>
                            <option value="__MYSELF__">👤 Myself (Retailer)</option>
                            {employees.map((emp) => (
                              <option key={emp.employeeUid} value={emp.employeeUid}>
                                👔 {emp.fullName} ({emp.employeeUid})
                              </option>
                            ))}
                            {employees.length > 1 && <option value="__MULTI__">👥 Multiple Staff Members...</option>}
                            <option value="__CREATE_ASSIGNEE__">＋ Add New Staff / Employee...</option>
                          </>
                        )}
                      </select>
                      {formErrors.assignedEmployeeUids && (
                        <span className="field-err">{formErrors.assignedEmployeeUids}</span>
                      )}
                    </div>
                  </div>

                  {formData.assignmentType === 'employee' && formData.assignedEmployeeUids.length !== 1 && employees.length > 0 && (
                    <div className="employee-select-section" style={{ marginTop: '4px' }}>
                      <label className="tm-label required-label">Select Staff Member(s)</label>
                      {employees.length === 0 ? (
                        <p className="no-emp-msg">
                          No active employees found. Select &ldquo;＋ Add New Staff / Employee...&rdquo; from the dropdown above.
                        </p>
                      ) : (
                        <div className="employee-checkbox-list">
                          {employees.map((emp) => {
                            const isChecked = formData.assignedEmployeeUids.includes(emp.employeeUid);
                            const isCurrent = isEmployee && emp.employeeUid === currentEmployeeUid;
                            return (
                              <label
                                key={emp.employeeUid}
                                className={`emp-check-item ${isChecked ? 'checked' : ''}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      setFormData({
                                        ...formData,
                                        assignedEmployeeUids: [...formData.assignedEmployeeUids, emp.employeeUid]
                                      });
                                    } else {
                                      setFormData({
                                        ...formData,
                                        assignedEmployeeUids: formData.assignedEmployeeUids.filter((id) => id !== emp.employeeUid)
                                      });
                                    }
                                  }}
                                />
                                <div className="emp-check-info">
                                  <span className="emp-check-name">
                                    {emp.fullName} {isCurrent ? '(You)' : ''}
                                  </span>
                                  <span className="emp-check-uid">
                                    {emp.employeeUid} ({emp.designation || 'Staff'})
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Expandable Optional Fields */}
                <button
                  type="button"
                  className="tm-more-link"
                  onClick={() => setShowMoreTaskOptions((prev) => !prev)}
                >
                  <span>{showMoreTaskOptions ? '▾ Hide time, reminder & notes' : '＋ Add time, reminder & notes (optional)'}</span>
                  {(formData.startTime || formData.dueTime || formData.reminderDateTime || formData.notes) && (
                    <span className="tm-more-dot">Filled</span>
                  )}
                </button>

                {showMoreTaskOptions && (
                  <div className="tm-tinted-band">
                    <div className="tm-grid-3">
                      <div className="tm-field">
                        <label className="tm-label">Start Time</label>
                        <input
                          type="time"
                          value={formData.startTime}
                          onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                          className="task-input tm-input"
                        />
                      </div>

                      <div className="tm-field">
                        <label className="tm-label">Due Time</label>
                        <input
                          type="time"
                          value={formData.dueTime}
                          onChange={(e) => setFormData({ ...formData, dueTime: e.target.value })}
                          className="task-input tm-input"
                        />
                      </div>

                      <div className="tm-field">
                        <label className="tm-label">Reminder Alert</label>
                        <input
                          type="datetime-local"
                          value={formData.reminderDateTime}
                          onChange={(e) => setFormData({ ...formData, reminderDateTime: e.target.value })}
                          className="task-input tm-input"
                        />
                      </div>
                    </div>

                    <div className="tm-field" style={{ marginTop: '10px' }}>
                      <label className="tm-label">Additional Notes / Checklist</label>
                      <textarea
                        rows={2}
                        placeholder="Reference links, phone numbers, notes or document numbers..."
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                        className="task-textarea tm-textarea"
                      ></textarea>
                    </div>
                  </div>
                )}
              </div>

              <div className="task-modal-footer tm-footer">
                <button
                  type="button"
                  className="task-btn-secondary"
                  onClick={() => setIsAddEditModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="task-btn-primary tm-save-btn"
                  disabled={savingTask}
                >
                  {savingTask ? 'Saving Task...' : editingTask ? 'Update Task' : 'Save Task'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* =================================================================== */}
      {/* 5. TASK DETAILS & STATUS UPDATER MODAL */}
      {/* =================================================================== */}
      {viewingTask && typeof document !== 'undefined' && createPortal(
        <div className="task-modal-backdrop" onClick={() => setViewingTask(null)}>
          <div className="task-modal-card detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="task-modal-header">
              <div className="modal-title-box">
                <span className="modal-icon">📋</span>
                <div>
                  <div className="detail-id-row">
                    <span className="detail-task-id">{viewingTask.taskId}</span>
                    <span className={`task-status-badge status-${(viewingTask.workStatus || '').replace(/\s+/g, '-').toLowerCase()}`}>
                      {viewingTask.workStatus}
                    </span>
                    {viewingTask.isOverdue && <span className="task-overdue-tag">🚨 OVERDUE</span>}
                  </div>
                  <h3>{viewingTask.title}</h3>
                </div>
              </div>
              <button className="task-modal-close-btn" onClick={() => setViewingTask(null)}>
                ✕
              </button>
            </div>

            <div className="task-detail-content">
              <div className="detail-meta-grid">
                <div className="meta-box">
                  <span className="meta-label">Category</span>
                  <span className="meta-val">{viewingTask.category || 'General'}</span>
                </div>
                <div className="meta-box">
                  <span className="meta-label">Priority</span>
                  <span className={`meta-val prio-${(viewingTask.priority || 'medium').toLowerCase()}`}>
                    {viewingTask.priority}
                  </span>
                </div>
                <div className="meta-box">
                  <span className="meta-label">Assigned To</span>
                  <span className="meta-val">
                    {viewingTask.assignmentType === 'employee'
                      ? Array.isArray(viewingTask.assignedEmployees) && viewingTask.assignedEmployees.length > 0
                        ? viewingTask.assignedEmployees.map((e) => `${e.employeeName} (${e.employeeUid})`).join(', ')
                        : viewingTask.assignedToName || 'Employee'
                      : viewingTask.assignmentType === 'retailer'
                        ? `Retailer (${viewingTask.assignedToUid || viewingTask.retailerId})`
                        : 'Retailer (Myself)'}
                  </span>
                </div>
                <div className="meta-box">
                  <span className="meta-label">Start Date</span>
                  <span className="meta-val">{viewingTask.startDate} {viewingTask.startTime ? `(${viewingTask.startTime})` : ''}</span>
                </div>
                <div className="meta-box">
                  <span className="meta-label">Due Date</span>
                  <span className={`meta-val ${viewingTask.isOverdue ? 'text-danger font-bold' : ''}`}>
                    {viewingTask.dueDate} {viewingTask.dueTime ? `(${viewingTask.dueTime})` : ''}
                  </span>
                </div>
                <div className="meta-box">
                  <span className="meta-label">Created By</span>
                  <span className="meta-val">
                    {(() => {
                      const creatorName = viewingTask.createdByName || viewingTask.createdBy?.name;
                      const creatorUid = viewingTask.createdByUid || viewingTask.createdBy?.uid;
                      const creatorRole = viewingTask.createdByRole || viewingTask.createdBy?.role;

                      if (creatorRole === 'employee' || (creatorUid && creatorUid.includes('-EMP'))) {
                        if (creatorName && creatorUid && creatorName !== creatorUid) {
                          return `${creatorName} (${creatorUid})`;
                        }
                        return creatorName || creatorUid || 'Employee';
                      }

                      if (creatorName && creatorName.toLowerCase() !== 'retailer') {
                        return creatorUid ? `${creatorName} (${creatorUid})` : creatorName;
                      }

                      return `Retailer (${creatorUid || viewingTask.retailerId || 'Owner'})`;
                    })()}
                  </span>
                </div>
                {viewingTask.reminderDateTime && (
                  <div className="meta-box">
                    <span className="meta-label">Reminder Alert</span>
                    <span className="meta-val">🔔 {viewingTask.reminderDateTime.replace('T', ' ')}</span>
                  </div>
                )}
              </div>

              {(viewingTask.operatedByName || viewingTask.operatedByUid || (viewingTask.dynamicFields && Object.keys(viewingTask.dynamicFields).length > 0)) && (
                <div className="detail-section" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                  { (viewingTask.operatedByName || viewingTask.operatedByUid) && (
                    <div style={{ marginBottom: '8px', fontSize: '13px' }}>
                      <strong>Operated By:</strong>{' '}
                      <span style={{ color: '#0f172a', fontWeight: 700 }}>
                        {viewingTask.operatedByName || viewingTask.operatedByUid}
                      </span>
                    </div>
                  )}
                  {viewingTask.dynamicFields && Object.keys(viewingTask.dynamicFields).length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
                      {Object.entries(viewingTask.dynamicFields)
                        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
                        .map(([k, v]) => {
                          const def = (dynamicFieldsByCategory[viewingTask.category] || []).find(f => f.key === k);
                          return (
                            <div key={k} style={{ fontSize: '12.5px', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '6px', padding: '6px 10px' }}>
                              <div style={{ color: '#64748b', fontSize: '11px', fontWeight: 700 }}>{def ? def.label : k}</div>
                              <div style={{ color: '#0f172a', fontWeight: 700 }}>{String(v)}</div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}

              <div className="detail-section">
                <h4 className="detail-section-title">Description</h4>
                <div className="detail-text-box">
                  {viewingTask.description && viewingTask.description.trim() ? (
                    viewingTask.description
                  ) : (
                    <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No detailed description provided.</span>
                  )}
                </div>
              </div>

              <div className="detail-section">
                <h4 className="detail-section-title">Notes / Checklist</h4>
                <div className="detail-text-box">
                  {viewingTask.notes && viewingTask.notes.trim() ? (
                    viewingTask.notes
                  ) : (
                    <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>No additional notes or checklist.</span>
                  )}
                </div>
              </div>

              {viewingTask.workStatus === 'Completed' && (
                <div className="detail-section completion-banner">
                  <h4 className="detail-section-title text-success">✅ Task Completion Record</h4>
                  <p>
                    <strong>Completed At:</strong> {viewingTask.completedAt ? new Date(viewingTask.completedAt).toLocaleString('en-GB') : 'N/A'}
                  </p>
                  <p>
                    <strong>Completed By:</strong> {viewingTask.completedByName || viewingTask.completedByUid || 'User'}
                  </p>
                  {viewingTask.completionRemarks && (
                    <p>
                      <strong>Completion Remarks:</strong> {viewingTask.completionRemarks}
                    </p>
                  )}
                </div>
              )}

              {/* Status Updater Section */}
              {canUserEditTask(viewingTask) ? (
                <div className="detail-section status-updater-card">
                  <h4 className="detail-section-title">Update Work Status</h4>
                  <div className="updater-row">
                    <div className="updater-select-box">
                      <label>Change Status:</label>
                      <select
                        value={quickStatus}
                        onChange={(e) => setQuickStatus(e.target.value)}
                        className="task-select"
                      >
                        {taskStatuses.map((st) => (
                          <option key={st.value} value={st.value}>
                            {st.icon} {st.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="updater-input-box">
                      <label>Progress Remarks / Completion Notes:</label>
                      <input
                        type="text"
                        placeholder="e.g. Documents verified, awaiting customer signature..."
                        value={quickRemarks}
                        onChange={(e) => setQuickRemarks(e.target.value)}
                        className="task-input"
                      />
                    </div>

                    <button
                      className="task-btn-primary update-btn"
                      onClick={handleUpdateStatus}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? 'Updating...' : 'Save Status'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="detail-section status-updater-card" style={{ background: '#f8fafc', borderColor: '#e2e8f0', padding: '14px 18px', borderRadius: '10px' }}>
                  <h4 className="detail-section-title" style={{ color: '#475569', marginBottom: '4px' }}>
                    Work Status: <span className={`task-status-badge status-${(viewingTask.workStatus || '').replace(/\s+/g, '-').toLowerCase()}`} style={{ verticalAlign: 'middle', marginLeft: '6px' }}>{viewingTask.workStatus}</span>
                  </h4>
                  <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                    👁️ <em>View Only: You can monitor this task, but cannot edit or change status because you are not directly involved.</em>
                  </p>
                </div>
              )}

              {/* Status History / Activity Log */}
              {Array.isArray(viewingTask.statusHistory) && viewingTask.statusHistory.length > 0 && (
                <div className="detail-section">
                  <h4 className="detail-section-title">Status Activity History</h4>
                  <div className="timeline-list">
                    {viewingTask.statusHistory.map((item, idx) => (
                      <div key={idx} className="timeline-item">
                        <div className="timeline-dot"></div>
                        <div className="timeline-content">
                          <div className="timeline-top">
                            <span className="timeline-status">
                              {item.fromStatus ? `${item.fromStatus} ➔ ` : ''}
                              <strong>{item.toStatus}</strong>
                            </span>
                            <span className="timeline-time">
                              {item.changedAt ? new Date(item.changedAt).toLocaleString('en-GB') : ''}
                            </span>
                          </div>
                          <span className="timeline-actor">
                            Changed by: {item.changedByName || item.changedByRole || 'User'}
                          </span>
                          {item.remarks && <p className="timeline-remarks">"{item.remarks}"</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="task-modal-footer">
              <div className="footer-left">
                {canUserDeleteTask(viewingTask) && (
                  <button
                    className="task-btn-danger"
                    onClick={() => handleDeleteTask(viewingTask)}
                  >
                    🗑️ Delete Task
                  </button>
                )}
              </div>
              <div className="footer-right">
                {canUserEditTask(viewingTask) && (
                  <button
                    className="task-btn-secondary"
                    onClick={() => {
                      setViewingTask(null);
                      handleOpenEditModal(viewingTask);
                    }}
                  >
                    ✏️ Edit Details
                  </button>
                )}
                <button
                  className="task-btn-primary"
                  onClick={() => setViewingTask(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* =================================================================== */}
      {/* 5. CUSTOMIZE CATEGORIES, STATUSES & PER-TYPE DYNAMIC FIELDS MODAL */}
      {/* =================================================================== */}
      {isConfigModalOpen && typeof document !== 'undefined' && createPortal(
        <div className="task-modal-backdrop" onClick={() => setIsConfigModalOpen(false)}>
          <div className="task-modal-card" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
            <div className="task-modal-header">
              <div className="modal-title-box">
                <span className="modal-icon">⚙️</span>
                <div>
                  <h3>Customize Task Categories, Statuses &amp; Dynamic Fields</h3>
                  <p>Changes sync automatically to filters, add/edit forms, and reports.</p>
                </div>
              </div>
              <button className="task-modal-close-btn" onClick={() => setIsConfigModalOpen(false)}>✕</button>
            </div>

            <div className="task-modal-form" style={{ maxHeight: '72vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Categories */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>🗂️ Work Categories</h4>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                  <input
                    type="text"
                    className="task-input"
                    placeholder="Add category (e.g. Driving License)"
                    value={newCategoryInput}
                    onChange={(e) => setNewCategoryInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="task-btn-primary"
                    disabled={savingConfig}
                    onClick={() => {
                      const val = newCategoryInput.trim();
                      if (!val) return;
                      if (taskCategories.includes(val)) return;
                      const next = [...taskCategories, val];
                      setNewCategoryInput('');
                      saveTaskConfig(next, taskStatuses, dynamicFieldsByCategory);
                    }}
                  >
                    + Add
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {taskCategories.map((cat) => (
                    <span key={cat} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: '#fff', border: '1px solid #cbd5e1', fontSize: '12px', fontWeight: 600 }}>
                      {cat}
                      <button
                        type="button"
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#ef4444', fontWeight: 800, padding: 0 }}
                        onClick={() => saveTaskConfig(taskCategories.filter(c => c !== cat), taskStatuses, dynamicFieldsByCategory)}
                        title="Remove category"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Custom Statuses */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>🏷️ Custom Statuses</h4>
                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', alignItems: 'center' }}>
                  <input
                    type="text"
                    className="task-input"
                    placeholder="Add status (e.g. Sent to Courier)"
                    value={newStatusInput}
                    onChange={(e) => setNewStatusInput(e.target.value)}
                  />
                  <input
                    type="color"
                    value={newStatusColor}
                    onChange={(e) => setNewStatusColor(e.target.value)}
                    style={{ width: '40px', height: '36px', border: '1px solid #cbd5e1', borderRadius: '6px', cursor: 'pointer' }}
                  />
                  <button
                    type="button"
                    className="task-btn-primary"
                    disabled={savingConfig}
                    onClick={() => {
                      const val = newStatusInput.trim();
                      if (!val) return;
                      if (taskStatuses.some(s => s.value.toLowerCase() === val.toLowerCase())) return;
                      const next = [...taskStatuses, { value: val, label: val, color: newStatusColor, bg: `${newStatusColor}18`, icon: '📌' }];
                      setNewStatusInput('');
                      saveTaskConfig(taskCategories, next, dynamicFieldsByCategory);
                    }}
                  >
                    + Add
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {taskStatuses.map((st) => (
                    <span key={st.value} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: st.bg || '#fff', border: `1px solid ${st.color || '#cbd5e1'}`, color: st.color || '#0f172a', fontSize: '12px', fontWeight: 700 }}>
                      {st.icon} {st.label}
                      {!['Not Started', 'Completed', 'Pending'].includes(st.value) && (
                        <button
                          type="button"
                          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#ef4444', fontWeight: 800, padding: 0 }}
                          onClick={() => saveTaskConfig(taskCategories, taskStatuses.filter(s => s.value !== st.value), dynamicFieldsByCategory)}
                          title="Remove status"
                        >
                          ✕
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>

              {/* Per-Category Dynamic Fields */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: '14px' }}>🧩 Per-Category Dynamic Fields (e.g., Acknowledgment No, DOB)</h4>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <select className="task-select" style={{ maxWidth: '180px' }} value={configTargetCategory} onChange={(e) => setConfigTargetCategory(e.target.value)}>
                    {taskCategories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input
                    type="text"
                    className="task-input"
                    style={{ flex: 1, minWidth: '140px' }}
                    placeholder="Field label (e.g. Ack No)"
                    value={newDynField.label}
                    onChange={(e) => setNewDynField({ ...newDynField, label: e.target.value })}
                  />
                  <select className="task-select" style={{ maxWidth: '110px' }} value={newDynField.type} onChange={(e) => setNewDynField({ ...newDynField, type: e.target.value })}>
                    <option value="text">Text</option>
                    <option value="date">Date</option>
                    <option value="number">Number</option>
                  </select>
                  <button
                    type="button"
                    className="task-btn-primary"
                    disabled={savingConfig}
                    onClick={() => {
                      const label = newDynField.label.trim();
                      if (!label) return;
                      const key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                      const existing = Array.isArray(dynamicFieldsByCategory[configTargetCategory]) ? dynamicFieldsByCategory[configTargetCategory] : [];
                      const nextMap = {
                        ...dynamicFieldsByCategory,
                        [configTargetCategory]: [...existing, { key, label, type: newDynField.type, placeholder: '', required: false }]
                      };
                      setNewDynField({ label: '', type: 'text', placeholder: '', required: false });
                      saveTaskConfig(taskCategories, taskStatuses, nextMap);
                    }}
                  >
                    + Add Field
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {(dynamicFieldsByCategory[configTargetCategory] || []).length === 0 ? (
                    <span style={{ fontSize: '12px', color: '#64748b' }}>No custom fields for {configTargetCategory} yet.</span>
                  ) : (
                    (dynamicFieldsByCategory[configTargetCategory] || []).map((df) => (
                      <span key={df.key} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', background: '#fff', border: '1px solid #cbd5e1', fontSize: '12px' }}>
                        <strong>{df.label}</strong> ({df.type})
                        <button
                          type="button"
                          style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#ef4444', fontWeight: 800, padding: 0 }}
                          onClick={() => {
                            const nextMap = {
                              ...dynamicFieldsByCategory,
                              [configTargetCategory]: (dynamicFieldsByCategory[configTargetCategory] || []).filter(f => f.key !== df.key)
                            };
                            saveTaskConfig(taskCategories, taskStatuses, nextMap);
                          }}
                        >
                          ✕
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="task-modal-footer">
              <button type="button" className="task-btn-primary" onClick={() => setIsConfigModalOpen(false)}>
                Done
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
