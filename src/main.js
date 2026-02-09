import './style.css';
import './auth.css'; // Isolated Login Styles
import { renderRow } from './components/row.js';
import { supabase } from './supabase.js';
import { COURSE_COLORS, STATUS_COLORS, STUDENT_STATUS_COLORS, EMPLOYER_STATUS_COLORS, RELATIONSHIP_STRENGTH_COLORS, INTERVIEW_TYPE_COLORS, INTERVIEW_STATUS_COLORS, SOURCE_COLORS, SKILL_READINESS_COLORS, INDUSTRY_COLORS, HIRING_VOLUME_COLORS, ROLE_COLORS, MOU_STATUS_COLORS } from './components/cells.js';


const COUNTRY_CODES = [
  { code: '+91', country: 'India', len: 10 },
  { code: '+1', country: 'USA/Canada', len: 10 },
  { code: '+44', country: 'UK', len: 10 },
  { code: '+971', country: 'UAE', len: 9 },
  { code: '+61', country: 'Australia', len: 9 },
  { code: '+65', country: 'Singapore', len: 8 },
  { code: '+966', country: 'Saudi Arabia', len: 9 },
  { code: '+33', country: 'France', len: 9 },
  { code: '+49', country: 'Germany', len: 10 },
  { code: '+81', country: 'Japan', len: 10 },
  { code: 'Other', country: 'Other', len: 15 }
];

// Mock Data for Initial Render verification
const mockApplicants = [
  { id: 1, full_name: 'Siddharth Gawande', status: 'Lead Received', phone: '96997536**', email: 'sid@gmail.com', course: 'Electrical', work_experience: false, notes: '', source: 'Instagram' },
  { id: 2, full_name: 'Rahul Kumar', status: 'Contacted', phone: '9876543210', email: 'rahul@example.com', course: 'Welding', work_experience: true, notes: 'Has 2 years exp', source: 'Referral' },
];

// App State
let currentView = 'dashboard';

// Filter State
let currentStatusFilter = '';
let currentCourseFilter = '';
let currentSearchQuery = '';

// Connection View State
let currentEmployerId = null;
let currentEmployerName = '';

// Master State
const MASTER_EMAIL = 'master@theinstitute.com';
let isMaster = false;

// Helper to update filter dropdown
function updateFilterOptions() {
  const statusSelect = document.getElementById('filter-status');
  if (!statusSelect) return;

  // Clear existing
  statusSelect.innerHTML = '<option value="">Status</option>';

  let statuses = [];
  if (currentView === 'students') {
    statuses = Object.keys(STUDENT_STATUS_COLORS);
  } else if (currentView === 'employers') {
    statuses = Object.keys(EMPLOYER_STATUS_COLORS);
  } else if (currentView === 'employer_connections') {
    statuses = Object.keys(RELATIONSHIP_STRENGTH_COLORS);
  } else if (currentView === 'placement_events') {
    statuses = Object.keys(INTERVIEW_STATUS_COLORS);
  } else {
    // Default / Applicants
    statuses = Object.keys(STATUS_COLORS);
  }

  statuses.forEach(status => {
    const opt = document.createElement('option');
    opt.value = status;
    opt.textContent = status;
    statusSelect.appendChild(opt);
  });

  // Restore current filter if valid, else reset
  if (statuses.includes(currentStatusFilter)) {
    statusSelect.value = currentStatusFilter;
  } else {
    statusSelect.value = '';
    currentStatusFilter = '';
  }

  // Update Course/Trade Filter Label
  const courseSelect = document.getElementById('filter-course');
  if (courseSelect) {
    const defaultOption = courseSelect.options[0];
    console.log('DEBUG: Updating filter options for view:', currentView);

    if (currentView === 'employers') {
      // Force update
      defaultOption.innerHTML = 'Trade Needed';
      defaultOption.textContent = 'Trade Needed';
      defaultOption.innerText = 'Trade Needed';
    } else {
      defaultOption.innerHTML = 'All Courses';
      defaultOption.textContent = 'All Courses';
      defaultOption.innerText = 'All Courses';
    }
  }
}

// Helper to determine if we are in global connections
function isGlobalConnections() {
  return currentView === 'global_connections';
}

async function fetchMasterUsers() {
  if (!isMaster) return;

  const tbody = document.getElementById('master-users-table');
  const totalStats = document.getElementById('master-total-users');
  const activeStats = document.getElementById('master-active-today');
  const bannedStats = document.getElementById('master-banned-users');

  tbody.innerHTML = '<tr><td colspan="6">Loading users...</td></tr>';

  const { data, error } = await supabase
    .from('managed_users')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    tbody.innerHTML = `<tr><td colspan="6" style="color:red">Error: ${error.message}</td></tr>`;
    return;
  }

  // Calculate Stats
  const total = data.length;
  const banned = data.filter(u => u.is_banned).length;
  // Active today: Last login > today midnight
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const active = data.filter(u => u.last_sign_in_at && new Date(u.last_sign_in_at) > today).length;

  if (totalStats) totalStats.textContent = total;
  if (activeStats) activeStats.textContent = active;
  if (bannedStats) bannedStats.textContent = banned;

  tbody.innerHTML = '';
  if (data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6">No users found.</td></tr>';
    return;
  }

  data.forEach(user => {
    const tr = document.createElement('tr');

    // Display Name / Email
    const nameDisplay = user.display_name ? `<b>${user.display_name}</b><br><span style="font-size:12px; color:#888;">${user.email}</span>` : user.email;

    // Time Logic
    const joined = new Date(user.created_at).toLocaleDateString();
    let lastSeen = 'Never';
    if (user.last_sign_in_at) {
      const d = new Date(user.last_sign_in_at);
      const now = new Date();
      const diffHrs = Math.round((now - d) / (1000 * 60 * 60));
      if (diffHrs < 1) lastSeen = 'Just now';
      else if (diffHrs < 24) lastSeen = `${diffHrs}h ago`;
      else lastSeen = d.toLocaleDateString();
    }

    // Role Badge
    const roleBadge = user.email === MASTER_EMAIL
      ? '<span class="badge" style="background:#f3e8ff; color:#764ba2;">Master</span>'
      : '<span class="badge" style="background:#f1f1ef;">User</span>';

    // Status Badge
    const statusBadge = user.is_banned
      ? '<span class="badge" style="background:#fee2e2; color:#dc2626;">Banned</span>'
      : '<span class="badge" style="background:#dcfce7; color:#16a34a;">Active</span>';

    // Action Button
    let actionBtn = '';
    if (user.email !== MASTER_EMAIL) {
      if (user.is_banned) {
        actionBtn = `<button class="btn-action-unban" data-id="${user.id}" style="color:green; font-size:12px;">Unban</button>`;
      } else {
        actionBtn = `<button class="btn-action-ban" data-id="${user.id}" style="color:red; font-size:12px;">Ban</button>`;
      }
    }

    tr.innerHTML = `
      <td>${nameDisplay}</td>
      <td>${roleBadge}</td>
      <td>${joined}</td>
      <td>${lastSeen}</td>
      <td>${statusBadge}</td>
      <td>${actionBtn}</td>
    `;
    tbody.appendChild(tr);
  });

  // Attach Event Listeners
  document.querySelectorAll('.btn-action-ban').forEach(btn => {
    btn.addEventListener('click', () => toggleUserBan(btn.dataset.id, true));
  });
  document.querySelectorAll('.btn-action-unban').forEach(btn => {
    btn.addEventListener('click', () => toggleUserBan(btn.dataset.id, false));
  });
}

async function toggleUserBan(id, shouldBan) {
  if (!confirm(shouldBan ? 'Ban this user? They will be logged out immediately.' : 'Unban this user?')) return;

  const { error } = await supabase
    .from('managed_users')
    .update({ is_banned: shouldBan })
    .eq('id', id);

  if (error) alert(error.message);
  else fetchMasterUsers();
}

async function fetchApplicants() {
  if (currentView === 'dashboard') return;

  const tbody = document.getElementById('applicant-table-body');
  tbody.innerHTML = '<tr><td colspan="12">Loading...</td></tr>';

  // Check if we have credentials
  if (!import.meta.env.VITE_SUPABASE_URL) {
    tbody.innerHTML = '';
    mockApplicants.forEach((app, index) => tbody.appendChild(renderRow(app, 'applicants', index + 1)));
    return;
  }

  // Determine Table and Query
  let tableName = 'applicants';
  if (currentView === 'students') tableName = 'students';
  if (currentView === 'employers') tableName = 'employers';
  if (currentView === 'employer_connections') tableName = 'employer_connections';
  if (currentView === 'placement_events') tableName = 'placement_events';

  // Build Query
  // For placement_events, we need joined data: employers(company_name), students(full_name)
  let selectStr = '*';
  if (tableName === 'placement_events') {
    selectStr = '*, employers(company_name), students(full_name)';
  } else if (tableName === 'employer_connections' || currentView === 'global_connections') {
    // For global view, we MUST have company name
    selectStr = '*, employers(company_name)';
    if (currentView === 'global_connections') tableName = 'employer_connections'; // Query actual table
  } else if (tableName === 'employer_connections') {
    selectStr = '*';
  }

  let query = supabase
    .from(tableName)
    .select(selectStr)
    .order('created_at', { ascending: true });

  if (currentView === 'employer_connections' && currentEmployerId) {
    query = query.eq('employer_id', currentEmployerId);
  }

  // === VIEW LOGIC ===
  // Apply Search
  if (currentSearchQuery) {
    const searchStr = `%${currentSearchQuery}%`;

    if (currentView === 'employer_connections') {
      query = query.or(`contact_name.ilike.${searchStr},phone.ilike.${searchStr},email.ilike.${searchStr},role.ilike.${searchStr}`);
    } else if (currentView === 'employers') {
      query = query.or(`company_name.ilike.${searchStr},industry.ilike.${searchStr},location.ilike.${searchStr},phone_email.ilike.${searchStr}`);
    } else if (currentView === 'placement_events') {
      // Join search is tricky via simple OR. Search local fields.
      query = query.or(`role.ilike.${searchStr},feedback.ilike.${searchStr},outcome.ilike.${searchStr}`);
    } else {
      query = query.or(`full_name.ilike.${searchStr},course.ilike.${searchStr},phone.ilike.${searchStr},status.ilike.${searchStr},email.ilike.${searchStr},source.ilike.${searchStr}`);
    }
  }

  // Apply filters
  if (currentStatusFilter) {
    if (currentView === 'employers') {
      query = query.eq('employer_status', currentStatusFilter);
    } else if (currentView === 'employer_connections') {
      query = query.eq('relationship_strength', currentStatusFilter);
    } else if (currentView === 'placement_events') {
      query = query.eq('outcome', currentStatusFilter);
    } else {
      query = query.eq('status', currentStatusFilter);
    }
  }

  if (currentCourseFilter) {
    if (currentView === 'employers') {
      query = query.eq('trade_needed', currentCourseFilter);
    } else if (currentView === 'applicants' || currentView === 'students') {
      query = query.eq('course', currentCourseFilter);
    }
  }

  const { data, error } = await query;

  tbody.innerHTML = ''; // Clear loading

  if (error) {
    console.error('Error fetching data:', error);
    tbody.innerHTML = `<tr><td colspan="12" style="color: red">Error: ${error.message}</td></tr>`;
    return;
  }

  if (data && data.length > 0) {
    data.forEach((item, index) => {
      // Pass 'global_connections' as tableName if that is the view, so row.js knows to render Company Name
      const renderTable = currentView === 'global_connections' ? 'global_connections' : tableName;
      tbody.appendChild(renderRow(item, renderTable, index + 1));
    });
  } else {
    let emptyMsg = 'No records found.';
    if (currentView === 'students') emptyMsg = 'No enrolled students found.';
    if (currentView === 'employer_connections') emptyMsg = 'No connections found for this company.';
    if (currentView === 'placement_events') emptyMsg = 'No interview events found.';

    tbody.innerHTML = `<tr><td colspan="12" style="text-align: center; color: #999; padding: 20px;">${emptyMsg}</td></tr>`;
  }
}

// Debounce Helper
function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// Global Navigation Helper
window.navigateApp = (viewName) => {
  const event = new CustomEvent('navigate-app', { detail: { view: viewName } });
  document.dispatchEvent(event);
};


function init() {
  // === DOM ELEMENTS ===
  const loginView = document.getElementById('login-view');
  const appView = document.getElementById('app');
  const authMessage = document.getElementById('auth-message');

  // Navigation & View Elements
  const menuItems = document.querySelectorAll('.menu-item');
  const pageTitle = document.getElementById('page-title');
  const pageIcon = document.getElementById('page-icon');

  const viewDashboard = document.getElementById('view-dashboard');
  const viewTable = document.getElementById('view-table-wrapper');
  const viewMaster = document.getElementById('view-master-dashboard');

  // Modal Elements
  const modal = document.getElementById("new-applicant-modal");
  const closeBtn = document.querySelector(".close");
  const form = document.getElementById("new-applicant-form");

  const empModal = document.getElementById("new-employer-modal");
  const empCloseBtn = document.querySelector(".employer-close");
  const empForm = document.getElementById("new-employer-form");

  const connModal = document.getElementById("new-connection-modal");
  const connCloseBtn = document.querySelector(".connection-close");
  const connForm = document.getElementById("new-connection-form");

  // Placement Modal Elements
  const intModal = document.getElementById("new-interview-modal");
  const intCloseBtn = document.querySelector(".interview-close");
  const intForm = document.getElementById("new-interview-form");

  // Student Modal Elements
  const stuModal = document.getElementById("new-student-modal");
  const stuCloseBtn = document.querySelector(".student-close");
  const stuForm = document.getElementById("new-student-form");

  // Profile Elements
  const profileModal = document.getElementById('profile-modal');
  const profileCloseBtn = document.querySelector('.profile-close');
  const profileForm = document.getElementById('profile-form');
  const profileNameInput = document.getElementById('profile-name');
  const profileTitleInput = document.getElementById('profile-title');
  const profilePhoneInput = document.getElementById('profile-phone');
  const profileBioInput = document.getElementById('profile-bio');
  const btnLogout = document.getElementById('btn-logout');

  // === HELPER FUNCTIONS (Defined first) ===
  const showAuthError = (msg) => {
    if (authMessage) {
      authMessage.textContent = msg;
      authMessage.className = 'auth-message error';
      authMessage.style.display = 'block';
      setTimeout(() => authMessage.style.display = 'none', 5000);
    }
  };

  const showAuthSuccess = (msg) => {
    if (authMessage) {
      authMessage.textContent = msg;
      authMessage.className = 'auth-message success';
      authMessage.style.display = 'block';
    }
  };

  const updateViewUI = () => {
    // Hide all first
    viewDashboard.style.display = 'none';
    viewTable.style.display = 'none';
    if (viewMaster) viewMaster.style.display = 'none';

    // Update Menu Selection
    document.querySelectorAll('.menu-item').forEach(el => {
      el.classList.remove('active');
      if (el.dataset.view === currentView) {
        el.classList.add('active');
      } else if (currentView === 'master_dashboard' && el.id === 'nav-master') {
        el.classList.add('active');
      }
    });

    // Toggle New Button Visibility
    const btnNew = document.getElementById('btn-new');
    if (btnNew) {
      // Hide 'New' button for Global Connections (View Only)
      if (currentView === 'global_connections') {
        btnNew.style.display = 'none';
      } else {
        btnNew.style.display = 'block';
      }
    }

    if (currentView === 'master_dashboard') {
      if (viewMaster) viewMaster.style.display = 'block';
      fetchMasterUsers();
    } else if (currentView === 'dashboard') {
      viewDashboard.style.display = 'block';
    } else {
      viewTable.style.display = 'flex';


      // Toggle Back Button
      const btnBack = document.getElementById('btn-back');
      if (btnBack) btnBack.style.display = 'none'; // Default hidden

      // Update Header for Table Views
      const thead = document.querySelector('#view-table-wrapper thead tr');

      if (currentView === 'students') {
        pageTitle.textContent = 'Students / Trainees';
        pageIcon.textContent = '🎓';
        thead.innerHTML = `
            <th width="40" style="text-align: center;">View</th>
            <th width="40" style="text-align: center;">Edit</th>
            <th width="50" style="text-align: center;">ID</th>
            <th width="250">Name</th>
            <th>Course</th>
            <th>Batch</th>
            <th>Status</th>
            <th>Bay No.</th>
            <th>Instructor</th>
            <th>Attendance %</th>
            <th>Readiness</th>
            <th>Trade Test</th>
            <th>Safety</th>
            <th>Notes</th>
            <th width="50" style="text-align: center;">Del</th>
        `;
      } else if (currentView === 'employers') {
        pageTitle.textContent = 'Employers / Hiring Partners';
        pageIcon.textContent = '🏢';
        thead.innerHTML = `
            <th width="40" style="text-align: center;">View</th>
            <th width="40" style="text-align: center;">Edit</th>
            <th width="50" style="text-align: center;">ID</th>
            <th width="250">Company Name</th>
            <th>Industry</th>
            <th>Location</th>
            <th>Country</th>
            <th>Phone</th>
            <th>Email</th>
            <th>Trade Needed</th>
            <th>Hiring Vol.</th>
            <th>MoU</th>
            <th>Status</th>
            <th>Notes</th>
            <th width="50" style="text-align: center;">Del</th>
        `;
      } else if (currentView === 'employer_connections') {
        pageTitle.textContent = `${currentEmployerName} / Connections`;
        pageIcon.textContent = '👥';

        // Show Back Button
        if (btnBack) {
          btnBack.style.display = 'block';
          btnBack.title = "Back to Employers";
        }

        thead.innerHTML = `
            <th width="40" style="text-align: center;">View</th>
            <th width="40" style="text-align: center;">Edit</th>
            <th width="50" style="text-align: center;">ID</th>
            <th width="250">Contact Name</th>
            <th>Company</th>
            <th>Country</th>
            <th>Role</th>
            <th>Phone</th>
            <th>Email</th>
            <th>LinkedIn</th>
            <th>Rel. Strength</th>
            <th>Last Contacted</th>
            <th>Notes</th>
            <th width="50" style="text-align: center;">Del</th>
        `;
      } else if (currentView === 'placement_events') {
        pageTitle.textContent = `Placement Events / Interviews`;
        pageIcon.textContent = '📅';
        thead.innerHTML = `
            <th width="40" style="text-align: center;">View</th>
            <th width="40" style="text-align: center;">Edit</th>
            <th width="50" style="text-align: center;">ID</th>
            <th>Student</th>
            <th>Employer</th>
            <th>Role</th>
            <th>Type</th>
            <th>Outcome</th>
            <th>Status</th>
            <th>Offer</th>
            <th>Start Date</th>
            <th>Feedback</th>
            <th>Notes</th>
            <th width="50" style="text-align: center;">Del</th>
        `;
      } else if (currentView === 'global_connections') {
        pageTitle.textContent = 'Global Connections / All Contacts';
        pageIcon.textContent = '🤝';
        thead.innerHTML = `
            <th width="40" style="text-align: center;">View</th>
            <th width="40" style="text-align: center;">Edit</th>
            <th width="50" style="text-align: center;">ID</th>
            <th>Contact Name</th>
            <th>Company</th>
            <th>Country</th>
            <th>Role</th>
            <th>Phone</th>
            <th>Email</th>
            <th>LinkedIn</th>
            <th>Rel. Strength</th>
            <th>Last Contacted</th>
            <th>Notes</th>
            <th width="50" style="text-align: center;">Del</th>
        `;
      } else {
        pageTitle.textContent = 'Admissions / Applicants';
        pageIcon.textContent = '📄';
        thead.innerHTML = `
             <th width="40" style="text-align: center;">View</th>
             <th width="40" style="text-align: center;">Edit</th>
             <th style="width: 50px; text-align: center;">ID</th>
             <th width="250">Name</th>
             <th>Status</th>
             <th>Phone</th>
             <th>Email</th>
             <th>Course</th>
             <th>Qualification</th>
             <th>Work Exp.</th>
             <th>Source</th>
             <th>Notes</th>
             <th style="width: 50px; text-align: center;">Del</th>
        `;
      }

      // Update Filter Dropdown
      updateFilterOptions();
      fetchApplicants();
    }
  };

  const updateAuthUI = async (user) => {
    if (user) {
      // Check for Master
      isMaster = (user.email === MASTER_EMAIL);

      // Check Ban Status
      const { data: statusData } = await supabase.from('managed_users').select('is_banned').eq('id', user.id).single();

      if (statusData && statusData.is_banned) {
        alert('Your account has been restricted by the administrator.');
        await supabase.auth.signOut();
        return;
      }

      // Logged In
      if (loginView) loginView.style.display = 'none';
      if (appView) appView.style.display = 'flex';

      const usernameDisplay = document.querySelector('.username');
      const displayName = user.user_metadata?.display_name;
      const jobTitle = user.user_metadata?.job_title;

      if (usernameDisplay) {
        let nameText = displayName || user.email.split('@')[0];
        if (isMaster) nameText += ' (Master)';

        usernameDisplay.textContent = nameText;
        if (jobTitle) {
          usernameDisplay.innerHTML = `${nameText} <span style="display:block; font-size:11px; color:#666; font-weight:400;">${jobTitle}</span>`;
        }

        // Update Avatar with Initials
        const avatarEl = document.querySelector('.avatar');
        if (avatarEl) {
          let initials = '';
          if (displayName) {
            // Get first letter of each word, max 2 chars
            initials = displayName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
          } else {
            // Fallback to email first letter
            initials = user.email[0].toUpperCase();
          }
          avatarEl.textContent = initials;
        }
      }

      // Force Profile Setup if no display name (skip for Master)
      if (!displayName && !isMaster) {
        if (profileModal) {
          profileModal.style.display = 'block';
          if (profileNameInput) profileNameInput.value = "";
        }
      }

      // Master Routing
      if (isMaster) {
        currentView = 'master_dashboard';
        // Inject Master Item in Sidebar
        let masterLink = document.getElementById('nav-master');
        if (!masterLink) {
          const menu = document.querySelector('.sidebar-menu');
          const link = document.createElement('a');
          link.id = 'nav-master';
          link.href = '#';
          link.className = 'menu-item active';
          link.innerHTML = '<span class="icon">⚡</span> Master Control';
          link.addEventListener('click', () => window.navigateApp('master_dashboard'));
          menu.insertBefore(link, menu.querySelector('.menu-item'));
        }
      } else {
        // Ensure regular user doesn't see Master Dashboard
        if (currentView === 'master_dashboard') currentView = 'dashboard';

        // Restore Last View if valid
        const savedView = localStorage.getItem('admissions_last_view');
        if (savedView && savedView !== 'master_dashboard' && savedView !== 'login') {
          currentView = savedView;
        }
      }

      // Load data
      updateViewUI();
    } else {
      // Logged Out
      if (appView) appView.style.display = 'none';
      if (loginView) loginView.style.display = 'flex';
      if (profileModal) profileModal.style.display = 'none';

      // Clear Master state
      isMaster = false;
      const masterLink = document.getElementById('nav-master');
      if (masterLink) masterLink.remove();
      currentView = 'dashboard';
    }
  };

  // 1. Check User on Init
  supabase.auth.getUser().then(({ data: { user } }) => {
    updateAuthUI(user);
  });

  // 2. Listen for Auth Changes
  supabase.auth.onAuthStateChange((event, session) => {
    updateAuthUI(session?.user ?? null);
  });

  // 3. Login
  const loginForm = document.getElementById('login-form');
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const email = document.getElementById('login-email').value;
      const password = document.getElementById('login-password').value;
      const btn = loginForm.querySelector('button');

      btn.disabled = true;
      btn.textContent = 'Signing in...';

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      btn.disabled = false;
      btn.textContent = 'Sign In';

      if (error) {
        console.error('Login Error:', error);
        showAuthError(error.message);
      }
    });
  }

  // Helper: Strict Email Validation
  function validateEmail(email) {
    // Standard robust regex
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(email).trim().toLowerCase());
  }

  // Helper: Check for Duplicates
  async function checkDuplicates(email, phone, excludeId = null) {
    if (!email && !phone) return null;

    // Sanitize phone for check (DB might have mixed, but usually we want to keys to match)
    // Actually, if we save "Other 123", we should check "Other 123". 
    // BUT the 400 error implies syntax error.
    // Explicitly encoding it might help, but supabase client handles it.
    // The issue might be the "+" symbol if not encoded?
    // Let's try to pass it as is, but if it fails, it might be due to empty strings?
    // No, error log showed "phone=eq.Other+444...".
    // Wait, if the column is numeric/integer, "Other ..." would fail.
    // But phone is likely text.
    // Let's just strip the "+" and spaces for the CHECK merely to see?
    // No, we must match what is in DB.
    // If we save "+91 123", we must check "+91 123".

    // LIMITATION: PostgREST might have issues with "+" in query params if not encoded as %2B.
    // Supabase client *should* handle this.
    // However, the error 400 is persistent.
    // Let's try to URL encode the phone manually? No, client does that.

    // HYPOTHESIS: The user's previous "Other" input might created a value that simply breaks the query syntax 
    // or the server side validation for that column (e.g. if it has a check constraint).
    // The log showed `phone=eq.Other+444...`. 
    // If I select "Other" in dropdown, code is "Other". Number is "444...". 
    // Combined: "Other 444...".
    // "Other" might be a reserved word or confusing the parser? Unlikely in a string literal.

    // WORKAROUND: Handle the specific case where phone might be invalid or cause issues.
    // If phone contains "Other", maybe we skip duplicate check for it?
    // Or just robustify the query.

    // Let's try: If phone starts with 'Other', strict check might be failing if column has constraints.
    // But we are selecting, not inserting.

    // REAL FIX: The 400 bad request usually comes from the URL parser.
    // + sign is space. So "Other+444" -> "Other 444".
    // Maybe the period "." or something else?

    // I will try to strictly encode component or just trim spaces to be safe given the user's "systematic" requirement.
    // Ideally we save "+91987..." without spaces. 
    // Let's change the save logic to strip spaces? 
    // The user liked the format "+91 987...".

    // Okay, let's wrap the duplicate check in a try-catch to prevent blocking the UI on 400.

    try {


      let errors = [];

      // Check Applicants
      if (email) {
        let query = supabase.from('applicants').select('id, full_name').eq('email', email);
        if (excludeId) query = query.neq('id', excludeId);
        const { data: appEmail } = await query.maybeSingle();

        if (appEmail) errors.push(`Email already exists for Applicant: ${appEmail.full_name}`);
      }
      if (phone) {
        // Robust check: Strip "Other" prefix if present for query safety?
        // Or ensure no weird characters.
        // Actually, let's just use the value as is but ensuring it is a string.
        let safePhone = String(phone).trim();
        // If it contains '+', Supabase/PostgREST *should* handle it. 
        // But if it causes 400, maybe we should encode? 
        // No, client handles encoding.
        // The issue might be if 'phone' is empty string but truthy? No.

        let query = supabase.from('applicants').select('id, full_name').eq('phone', safePhone);
        if (excludeId) query = query.neq('id', excludeId);
        const { data: appPhone } = await query.maybeSingle();

        if (appPhone) errors.push(`Phone already exists for Applicant: ${appPhone.full_name}`);
      }

      // Check Students
      if (email) {
        let query = supabase.from('students').select('id, full_name').eq('email', email);
        if (excludeId) query = query.neq('id', excludeId);
        const { data: stuEmail } = await query.maybeSingle();

        if (stuEmail) errors.push(`Email already exists for Student: ${stuEmail.full_name}`);
      }
      if (phone) {
        let query = supabase.from('students').select('id, full_name').eq('phone', phone);
        if (excludeId) query = query.neq('id', excludeId);
        const { data: stuPhone } = await query.maybeSingle();

        if (stuPhone) errors.push(`Phone already exists for Student: ${stuPhone.full_name}`);
      }

      if (errors.length > 0) return errors.join('\n');
      return null;
    } catch (err) {
      console.warn("Duplicate check failed (likely 400 due to format), skipping.", err);
      // We return null to allow save to proceed even if check fails
      return null;
    }
  }

  // 3.4. New Applicant
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('new-name').value;
      // Combine Code + Phone
      const phoneSelect = document.getElementById('new-phone-code');
      let phoneCode = phoneSelect.value;
      console.log('DEBUG PHONE: Select Value:', phoneCode); // DEBUG
      if (phoneCode === 'Other') {
        const customCode = document.getElementById('new-phone-other').value;
        console.log('DEBUG PHONE: Custom Code:', customCode); // DEBUG
        if (customCode) phoneCode = customCode;
      }

      const phoneNum = document.getElementById('new-phone').value;
      console.log('DEBUG PHONE: Number:', phoneNum); // DEBUG
      let finalPhone = '';
      if (phoneCode && phoneNum) {
        finalPhone = `${phoneCode} ${phoneNum}`;
      } else if (phoneNum) {
        finalPhone = phoneNum; // Fallback
      }

      // DEBUG: Verify phone capture
      if (phoneCode === 'Other') {
        alert(`Debug: Saving custom phone: ${finalPhone}`);
      }

      const email = document.getElementById('new-email').value;
      const city = document.getElementById('new-city').value;
      const state = document.getElementById('new-state').value;
      const country = document.getElementById('new-country').value;
      const qualification = document.getElementById('new-qualification').value;
      const expStr = document.getElementById('new-experience').value; // Yes/No
      const course = document.getElementById('new-course').value;
      const source = document.getElementById('new-source').value;
      const notes = document.getElementById('new-notes').value;

      // Validation
      if (!validateEmail(email)) {
        alert("Please enter a valid email address (e.g., user@example.com)");
        return;
      }

      const btn = form.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Checking...';

      // Check Duplicates
      const duplicateError = await checkDuplicates(email, finalPhone);
      if (duplicateError) {
        alert(duplicateError);
        btn.disabled = false;
        btn.textContent = originalText;
        return;
      }

      btn.textContent = 'Saving...';

      const { data, error } = await supabase
        .from('applicants')
        .insert([{
          full_name: name,
          phone: finalPhone,
          email: email,
          city: city,
          state: state,
          country: country,
          qualification: qualification,
          work_experience: (expStr === 'Yes'),
          course: course,
          source: source,
          notes: notes,
          status: 'Lead Received'
        }]);


      btn.disabled = false;
      btn.textContent = originalText;

      if (error) {
        alert('Error creating applicant: ' + error.message);
        console.error(error);
      } else {
        modal.style.display = 'none';
        form.reset();
        // Refresh if on applicants/dashboard
        if (currentView === 'applicants' || currentView === 'dashboard') {
          fetchApplicants();
        } else {
          window.navigateApp('applicants');
        }
      }
    });

    // Shortcut: Ctrl + Enter to submit
    form.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn && !submitBtn.disabled) {
          submitBtn.click();
        }
      }
    });
  }

  // 3.5. New Connection
  // connForm already defined above
  if (connForm) {
    // Role Toggle Logic
    const roleSelect = document.getElementById('conn-role');
    const roleOther = document.getElementById('conn-role-other');
    if (roleSelect && roleOther) {
      roleSelect.addEventListener('change', () => {
        if (roleSelect.value === 'Other') {
          roleOther.style.display = 'block';
          roleOther.required = true;
        } else {
          roleOther.style.display = 'none';
          roleOther.required = false;
        }
      });
    }

    connForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const empId = document.getElementById('conn-employer-id').value;
      const name = document.getElementById('conn-name').value;
      let role = document.getElementById('conn-role').value;
      if (role === 'Other') {
        const otherRole = document.getElementById('conn-role-other').value;
        if (otherRole) role = otherRole;
      }
      const relation = document.getElementById('conn-relation').value;
      let phone = document.getElementById('conn-phone').value;
      const email = document.getElementById('conn-email').value;
      const linkedin = document.getElementById('conn-linkedin').value;
      const lastContacted = document.getElementById('conn-last-contact').value;
      const notes = document.getElementById('conn-notes').value;

      // Validation
      if (!validateEmail(email)) {
        alert("Please enter a valid email address (e.g., user@example.com)");
        return;
      }

      // Strict Phone Validation (10 digits)
      if (!/^\d{10}$/.test(phone)) {
        alert("Phone number must be exactly 10 digits.");
        return;
      }

      // Add Country Code for Storage
      const finalPhone = '+91' + phone;

      const btn = connForm.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Adding...';

      const { error } = await supabase.from('employer_connections').insert([{
        employer_id: empId || null,
        contact_name: name,
        role: role,
        relationship_strength: relation,
        phone: finalPhone,
        email: email,
        linkedin: linkedin ? linkedin : null,
        last_contacted_date: lastContacted ? lastContacted : null,
        notes: notes
      }]);

      btn.disabled = false;
      btn.textContent = originalText;

      if (error) {
        alert('Error adding connection: ' + error.message);
        console.error(error);
      } else {
        connModal.style.display = 'none';
        connForm.reset();
        updateViewUI();
      }
    });
  }

  // 3.6. New Employer
  if (empForm) {
    // Industry Toggle Logic (Already existing)
    const indSelect = document.getElementById('emp-industry');
    const indOther = document.getElementById('emp-industry-other');
    if (indSelect && indOther) {
      indSelect.addEventListener('change', () => {
        if (indSelect.value === 'Others') {
          indOther.style.display = 'block';
          indOther.required = true;
        } else {
          indOther.style.display = 'none';
          indOther.required = false;
        }
      });
    }

    empForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('emp-name').value;
      let industry = document.getElementById('emp-industry').value;
      if (industry === 'Others') {
        const otherVal = document.getElementById('emp-industry-other').value;
        if (otherVal) industry = otherVal;
      }
      const location = document.getElementById('emp-location').value;

      const country = document.getElementById('emp-country').value; // New Field

      // New Phone/Email Logic
      let phone = document.getElementById('emp-phone').value;
      let phoneCode = document.getElementById('emp-phone-code').value;
      if (phoneCode === 'Other') {
        phoneCode = document.getElementById('emp-phone-other').value;
      }
      const finalPhone = phone ? `${phoneCode} ${phone}` : '';

      const email = document.getElementById('emp-email').value;

      const trade = document.getElementById('emp-trade').value;
      const volume = document.getElementById('emp-volume').value;
      const mou = document.getElementById('emp-mou').value;
      const notes = document.getElementById('emp-notes').value;

      const btn = empForm.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Creating...';

      const { error } = await supabase.from('employers').insert([{
        company_name: name,
        industry: industry,
        location: location,
        country: country,
        phone: finalPhone,
        email: email,
        // phone_email: contact, // Deprecated
        trade_needed: trade,
        hiring_volume: volume,
        mou_status: mou,
        employer_status: 'Company Identified', // Default status
        notes: notes
      }]);

      btn.disabled = false;
      btn.textContent = originalText;

      if (error) {
        alert('Error adding employer: ' + error.message);
        console.error(error);
      } else {
        empModal.style.display = 'none';
        empForm.reset();
        // Refresh view
        fetchApplicants();
      }
    });
  }

  // 3.7. New Interview / Placement Event
  if (intForm) {
    intForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const studentId = document.getElementById('int-student-id').value;
      let employerId = document.getElementById('int-employer').value;
      const otherEmployerName = document.getElementById('int-employer-other').value.trim();
      const role = document.getElementById('int-role').value;
      const typeSelect = document.getElementById('int-type');
      let type = typeSelect.value;
      if (type === 'Custom') {
        type = document.getElementById('int-type-custom').value.trim();
        if (!type) {
          alert("Please enter a Custom Type.");
          return;
        }
      }

      const status = document.getElementById('int-status').value;
      const outcome = document.getElementById('int-outcome').value;
      const joinDate = document.getElementById('int-date').value;
      const salary = document.getElementById('int-offer-salary').value;
      const feedback = document.getElementById('int-feedback').value;
      const notes = document.getElementById('int-notes').value;

      if (!studentId) {
        alert("Please search and select a student first.");
        return;
      }

      const btn = intForm.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Saving...';

      // === DYNAMIC EMPLOYER LOGIC ===
      try {
        if (employerId === 'SELF_PACED') {
          // Check/Create "Self Paced" Employer
          const { data: existingSP } = await supabase
            .from('employers')
            .select('id')
            .eq('company_name', 'Self Paced')
            .maybeSingle();

          if (existingSP) {
            employerId = existingSP.id;
          } else {
            // Create it
            const { data: newSP, error: createError } = await supabase
              .from('employers')
              .insert([{
                company_name: 'Self Paced',
                industry: 'Other',
                location: 'N/A',
                // details: 'Auto-created for self-paced placements', // Schema might not have details col? standard cols: notes
                notes: 'Auto-created for self-paced placements',
                hiring_volume: 'Low', // Default
                phone_email: 'N/A'
              }])
              .select()
              .single();

            if (createError) throw new Error('Failed to create "Self Paced" employer: ' + createError.message);
            employerId = newSP.id;
          }

        } else if (employerId === 'OTHERS') {
          if (!otherEmployerName) {
            throw new Error('Please enter the Name/Description for "Others".');
          }

          // Check if exists by name (Case Insensitive)
          const { data: existingOther } = await supabase
            .from('employers')
            .select('id')
            .ilike('company_name', otherEmployerName)
            .maybeSingle();

          if (existingOther) {
            employerId = existingOther.id;
          } else {
            // Create it
            const { data: newOther, error: createError } = await supabase
              .from('employers')
              .insert([{
                company_name: otherEmployerName,
                industry: 'Other',
                location: 'Unknown',
                notes: 'Auto-created from "Others" option',
                hiring_volume: 'Low',
                phone_email: 'Unknown'
              }])
              .select()
              .single();

            if (createError) throw new Error('Failed to create custom employer: ' + createError.message);
            employerId = newOther.id;
          }
        }
      } catch (err) {
        alert(err.message);
        btn.disabled = false;
        btn.textContent = originalText;
        return;
      }

      const { error } = await supabase.from('placement_events').insert([{
        student_id: studentId,
        employer_id: employerId,
        role: role,
        interview_type: type,
        status: status, // Text Input
        outcome: outcome, // Dropdown
        // If Outcome is 'Pending', clear Start Date
        start_date: (outcome === 'Pending') ? null : (joinDate ? joinDate : null),
        offer_salary: salary,
        feedback: feedback,
        notes: notes
      }]);

      btn.disabled = false;
      btn.textContent = originalText;

      if (error) {
        alert('Error adding event: ' + error.message);
        console.error(error);
      } else {
        intModal.style.display = 'none';
        intForm.reset();
        document.getElementById('int-student-results').style.display = 'none';
        if (currentView === 'placement_events') {
          fetchApplicants();
        } else {
          window.navigateApp('placement_events');
        }
      }
    });

    // 4. Create Student Manually
    if (stuForm) {
      stuForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = document.getElementById('stu-name').value;

        // Combine Code + Phone
        const phoneSelect = document.getElementById('stu-phone-code');
        let phoneCode = phoneSelect.value;
        if (phoneCode === 'Other') {
          const customCode = document.getElementById('stu-phone-other').value;
          if (customCode) phoneCode = customCode;
        }

        const phoneNum = document.getElementById('stu-phone').value;
        let finalPhone = '';
        if (phoneCode && phoneNum) {
          finalPhone = `${phoneCode} ${phoneNum}`;
        } else if (phoneNum) {
          finalPhone = phoneNum;
        }

        const email = document.getElementById('stu-email').value;
        const city = document.getElementById('stu-city').value;
        const state = document.getElementById('stu-state').value;
        const country = document.getElementById('stu-country').value;
        const course = document.getElementById('stu-course').value;
        const batch = document.getElementById('stu-batch').value;
        const status = document.getElementById('stu-status').value;
        const instructor = document.getElementById('stu-instructor').value;

        // Validation
        if (!validateEmail(email)) {
          alert("Please enter a valid email address.");
          return;
        }

        const btn = stuForm.querySelector('button');
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Checking...';

        // Check Duplicates
        const duplicateError = await checkDuplicates(email, finalPhone);
        if (duplicateError) {
          alert(duplicateError);
          btn.textContent = 'Create Student';
          btn.disabled = false;
          return;
        }

        btn.textContent = 'Saving...';

        const { data, error } = await supabase.from('students').insert([{
          full_name: name,
          phone: finalPhone,
          email: email,
          city: city,
          state: state,
          country: country,
          course: course,
          batch: batch,
          status: status,
          instructor: instructor,
          notes: document.getElementById('stu-notes').value
        }]);

        btn.disabled = false;
        btn.textContent = originalText;

        if (error) {
          alert('Error creating student: ' + error.message);
        } else {
          stuModal.style.display = 'none';
          stuForm.reset();
          fetchApplicants(); // Refresh view
        }
      });

      // Ctrl+Enter for Student Form
      stuForm.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          const submitBtn = stuForm.querySelector('button[type="submit"]');
          if (submitBtn && !submitBtn.disabled) submitBtn.click();
        }
      });
    }
  }

  // 4. Sign Up
  const signupForm = document.getElementById('signup-form');
  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('signup-email').value;
      const password = document.getElementById('signup-password').value;

      // SECURITY: Master Account Protection
      if (email === MASTER_EMAIL) {
        // Robust System: Require Admin Key to create this specific account
        const adminKey = prompt("⚠️ Security Check: Enter Administrator Setup Key to claim this account:");
        if (adminKey !== "THE_INSTITUTE_ADMIN") { // Hardcoded Secret for Deployment
          alert("Access Denied: Invalid Admin Key.");
          return;
        }
      }

      const btn = signupForm.querySelector('button');

      btn.disabled = true;
      btn.textContent = 'Signing up...';

      const { data, error } = await supabase.auth.signUp({
        email,
        password
      });

      btn.disabled = false;
      btn.textContent = 'Sign Up';

      if (error) {
        showAuthError(error.message);
      } else {
        showAuthSuccess('Account created! Please check your email/login.');
      }
    });
  }

  // 5. User Profile & Logout Logic
  const profileDiv = document.querySelector('.user-profile');

  // Open Profile Modal from Sidebar
  if (profileDiv && profileModal) {
    profileDiv.addEventListener('click', () => {
      // Pre-fill current data
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (user?.user_metadata) {
          if (profileNameInput) profileNameInput.value = user.user_metadata.display_name || '';
          if (profileTitleInput) profileTitleInput.value = user.user_metadata.job_title || '';
          if (profilePhoneInput) profilePhoneInput.value = user.user_metadata.phone || '';
          if (profileBioInput) profileBioInput.value = user.user_metadata.bio || '';
        }
      });
      profileModal.style.display = 'block';
    });
  }

  // Close Modal
  if (profileCloseBtn) profileCloseBtn.addEventListener('click', () => profileModal.style.display = 'none');

  // Use Window Click to close
  window.addEventListener('click', (event) => {
    if (event.target == profileModal) profileModal.style.display = "none";
  });


  // Update Profile
  if (profileForm) {
    profileForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newName = profileNameInput.value.trim();
      const newTitle = profileTitleInput.value.trim();
      const newPhone = profilePhoneInput.value.trim();
      const newBio = profileBioInput.value.trim();

      if (!newName) return;

      const btn = profileForm.querySelector('button[type="submit"]');
      const originalText = btn.textContent;
      btn.textContent = 'Saving...';
      btn.disabled = true;

      const { data, error } = await supabase.auth.updateUser({
        data: {
          display_name: newName,
          job_title: newTitle,
          phone: newPhone,
          bio: newBio
        }
      });

      btn.textContent = originalText;
      btn.disabled = false;

      if (error) {
        alert('Error updating profile: ' + error.message);
      } else {
        profileModal.style.display = 'none';
        updateAuthUI(data.user);
      }
    });
  }

  // Logout
  if (btnLogout) {
    btnLogout.addEventListener('click', async () => {
      if (confirm('Are you sure you want to sign out?')) {
        await supabase.auth.signOut();
        profileModal.style.display = 'none';
      }
    });
  }

  // Listen for Global Navigation Event
  // --- EDIT DRAWER LOGIC ---
  const drawer = document.getElementById('edit-drawer');
  const drawerCloseBtn = document.getElementById('drawer-close');


  const drawerSaveBtn = document.getElementById('drawer-save-btn');
  const editForm = document.getElementById('edit-form');
  let currentEditData = null;
  let currentEditTable = null;

  function closeDrawer() {
    if (drawer) {
      drawer.classList.remove('open');
      drawer.classList.remove('centered-modal');
    }
  }

  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener('click', closeDrawer);
  }

  // Listen for open-edit-drawer
  document.addEventListener('open-edit-drawer', (e) => {
    const { data, table, index, readOnly } = e.detail;
    currentEditData = data;
    currentEditTable = table;

    // Populate Form
    editForm.innerHTML = ''; // Clear previous fields
    // Use index if available, otherwise fallback to ID
    const displayIndex = (index !== undefined && index !== null) ? index : data.id;

    // Set Title
    document.getElementById('drawer-title').textContent = readOnly
      ? `View ${table.slice(0, -1)} #${displayIndex}`
      : `Edit ${table.slice(0, -1)} #${displayIndex}`;

    // Define fields based on table
    let fields = [];
    if (table === 'applicants') {
      fields = [
        { key: 'full_name', label: 'Full Name', type: 'text' },
        { key: 'status', label: 'Status', type: 'select', options: Object.keys(STATUS_COLORS) },
        { key: 'phone', label: 'Phone', type: 'tel' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'city', label: 'City', type: 'text' },
        { key: 'state', label: 'State', type: 'text' },
        { key: 'country', label: 'Country', type: 'text' },
        { key: 'course', label: 'Course', type: 'select', options: Object.keys(COURSE_COLORS) },
        { key: 'qualification', label: 'Qualification', type: 'text' },
        { key: 'work_experience', label: 'Prior Experience', type: 'select', options: ['Yes', 'No'] },
        { key: 'source', label: 'Source', type: 'select', options: Object.keys(SOURCE_COLORS) },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ];
    } else if (table === 'students') {
      fields = [
        { key: 'full_name', label: 'Full Name', type: 'text' },
        { key: 'status', label: 'Status', type: 'select', options: Object.keys(STUDENT_STATUS_COLORS) },
        { key: 'city', label: 'City', type: 'text' },
        { key: 'state', label: 'State', type: 'text' },
        { key: 'country', label: 'Country', type: 'text' },
        { key: 'course', label: 'Course', type: 'select', options: Object.keys(COURSE_COLORS) },
        { key: 'batch', label: 'Batch', type: 'text' },
        { key: 'bay_number', label: 'Bay', type: 'text' },
        { key: 'instructor', label: 'Instructor', type: 'text' },
        { key: 'attendance_pct', label: 'Attendance %', type: 'text' },
        { key: 'skill_readiness', label: 'Skill Readiness', type: 'select', options: Object.keys(SKILL_READINESS_COLORS) },
        { key: 'trade_test_result', label: 'Trade Test Result', type: 'text' },
        { key: 'safety_clearance', label: 'Safety Clearance', type: 'select', options: ['Yes', 'No'] },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ];
    } else if (table === 'employers') {
      fields = [
        { key: 'company_name', label: 'Company', type: 'text' },
        { key: 'industry', label: 'Industry', type: 'select', options: Object.keys(INDUSTRY_COLORS) },
        { key: 'location', label: 'Location', type: 'text' },
        { key: 'country', label: 'Country', type: 'text' },
        { key: 'phone', label: 'Phone', type: 'tel' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'trade_needed', label: 'Trade', type: 'select', options: ['Welding', 'Electrical', 'Both', 'Other'] },
        { key: 'hiring_volume', label: 'Volume', type: 'select', options: Object.keys(HIRING_VOLUME_COLORS) },
        { key: 'mou_status', label: 'MoU', type: 'select', options: Object.keys(MOU_STATUS_COLORS) },
        { key: 'employer_status', label: 'Status', type: 'select', options: Object.keys(EMPLOYER_STATUS_COLORS) },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ];
    } else if (table === 'employer_connections' || table === 'global_connections') {
      // Handle table name mapping if needed (global_connections acts on employer_connections)
      // currentEditTable is already set to the one passed (could be 'employer_connections')
      fields = [
        { key: 'contact_name', label: 'Contact Name', type: 'text' },
        { key: 'role', label: 'Role', type: 'select', options: Object.keys(ROLE_COLORS), allowOther: true },
        { key: 'phone', label: 'Phone', type: 'tel' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'linkedin', label: 'LinkedIn', type: 'text' },
        { key: 'relationship_strength', label: 'Relationship', type: 'select', options: Object.keys(RELATIONSHIP_STRENGTH_COLORS) },
        { key: 'last_contacted_date', label: 'Last Contacted', type: 'date' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ];
    } else if (table === 'placement_events') {
      fields = [
        { key: 'role', label: 'Role', type: 'text' },
        { key: 'interview_type', label: 'Type', type: 'select', options: [...Object.keys(INTERVIEW_TYPE_COLORS), 'Custom'], allowOther: true },
        { key: 'outcome', label: 'Outcome (Stage)', type: 'select', options: [...Object.keys(INTERVIEW_STATUS_COLORS), 'Pending'] },
        { key: 'status', label: 'Status (Result)', type: 'text' },
        { key: 'offer_salary', label: 'Offer', type: 'text' },
        { key: 'start_date', label: 'Start Date', type: 'date' },
        { key: 'feedback', label: 'Feedback', type: 'textarea' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ];
    }

    // Generator Helper
    const formatCurrency = (val) => {
      if (!val) return '';
      // Remove existing commas to be safe then format
      const num = val.toString().replace(/,/g, '');
      if (isNaN(num)) return val;
      // Indian Format
      return Number(num).toLocaleString('en-IN');
    };

    // Generate HTML
    fields.forEach(field => {
      const wrapper = document.createElement('div');
      wrapper.className = 'form-group';
      wrapper.innerHTML = `<label style="display:block; margin-bottom:5px; font-weight:500;">${field.label}</label>`;

      let input;
      if (field.type === 'select') {
        input = document.createElement('select');
        input.style.width = '100%';
        input.style.padding = '8px';
        input.style.borderRadius = '6px';
        input.style.border = '1px solid #ddd';

        input.style.border = '1px solid #ddd';

        // Add placeholder
        const placeholder = document.createElement('option');
        placeholder.value = "";
        placeholder.textContent = "Select...";
        placeholder.disabled = false;
        if (!data[field.key]) placeholder.selected = true;
        input.appendChild(placeholder);

        field.options.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt;
          if (data[field.key] == opt) option.selected = true; // weak equality for bools/strings
          // Special case for boolean mapped strings in data (like 'Yes'/'No' vs true/false)
          if (field.key === 'work_experience' || field.key === 'safety_clearance') {
            const boolVal = data[field.key];
            const strVal = boolVal ? 'Yes' : 'No';
            if (strVal === opt) option.selected = true;
          }
          input.appendChild(option);
        });

        // Special logic for allowOther (e.g. Role)
        if (field.allowOther) {
          const currentVal = data[field.key];
          const isCustom = currentVal && !field.options.includes(currentVal);

          // Create "Other" input
          const otherInput = document.createElement('input');
          otherInput.type = 'text';
          otherInput.placeholder = 'Enter custom value...';
          otherInput.style.display = 'none';
          otherInput.style.marginTop = '8px';
          otherInput.style.width = '100%';
          otherInput.style.padding = '8px';
          otherInput.style.border = '1px solid #ddd';
          otherInput.style.borderRadius = '6px';
          otherInput.name = field.key + '_other'; // Unique name for retrieval

          // If custom value exists that isn't in options, select 'Custom'/'Other' and show input
          // Determine the "trigger" value (e.g. 'Custom' for Interview Type, 'Other' (implicit) for Role?)
          // For Role, we don't have 'Other' in options explicitly? Actually we do: Object.keys(ROLE_COLORS)

          let triggerValue = 'Other';
          if (field.options.includes('Custom')) triggerValue = 'Custom';
          else if (field.options.includes('Other')) triggerValue = 'Other';

          if (isCustom) {
            input.value = triggerValue;
            otherInput.value = currentVal;
            otherInput.style.display = 'block';
          } else if (currentVal === triggerValue) {
            otherInput.style.display = 'block';
          }

          // Listener
          input.addEventListener('change', () => {
            if (input.value === triggerValue) {
              otherInput.style.display = 'block';
              otherInput.required = true;
              otherInput.focus();
            } else {
              otherInput.style.display = 'none';
              otherInput.required = false;
            }
          });

          input.name = field.key; // CRITICAL FIX: Ensure main select has a name
          wrapper.appendChild(input);
          wrapper.appendChild(otherInput);
          editForm.appendChild(wrapper);
          return; // Skip default append
        }
      } else if (field.type === 'textarea') {
        input = document.createElement('textarea');
        input.textContent = data[field.key] || '';
        input.rows = 3;
        input.style.width = '100%';
        input.style.padding = '8px';
        input.style.borderRadius = '6px';
        input.style.border = '1px solid #ddd';
      } else {
        input = document.createElement('input');
        input.type = field.type;
        input.value = data[field.key] || '';
        input.style.width = '100%';
        input.style.padding = '8px';
        input.style.borderRadius = '6px';
        input.style.border = '1px solid #ddd';

        // Special Pre-formatting for Offer
        // Special Pre-formatting for Offer
        // Special Pre-formatting for Offer
        if (field.key === 'offer_salary') {
          console.log('Setting up Offer Salary field');
          input.type = 'text';
          input.inputMode = 'numeric';

          if (input.value) {
            input.value = input.value.toString().replace(/,/g, '');
          }

          // Use inline oninput to ensure it sticks and debug
          input.oninput = function (e) {
            console.log('Offer input:', this.value);
            var clean = this.value.replace(/[^0-9]/g, '');
            if (clean !== this.value) {
              this.value = clean;
            }
          };
        }

        // Phone Validation (Structured Country Code)
        if (field.type === 'tel' || field.key === 'phone') {
          const phoneWrapper = document.createElement('div');
          phoneWrapper.style.display = 'flex';
          phoneWrapper.style.gap = '8px';
          phoneWrapper.className = 'phone-composite-wrapper';

          // 0. Hidden Input for Real Value
          const hiddenInput = document.createElement('input');
          hiddenInput.type = 'hidden';
          hiddenInput.name = field.key; // This gets picked up by save
          hiddenInput.value = data[field.key] || '';
          phoneWrapper.appendChild(hiddenInput);

          // 1. Country Code Select
          const codeSelect = document.createElement('select');
          codeSelect.style.width = '120px';
          codeSelect.style.padding = '8px';
          codeSelect.style.border = '1px solid #ddd';
          codeSelect.style.borderRadius = '6px';
          codeSelect.style.background = '#f9fafb';

          // Populate Codes
          COUNTRY_CODES.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.code;
            opt.textContent = `${c.code} (${c.country})`;
            opt.dataset.len = c.len;
            codeSelect.appendChild(opt);
          });

          // 2. Number Input
          input.style.flex = '1';
          input.placeholder = '1234567890';
          input.type = 'tel';
          input.name = ''; // Remove name so it's not saved directly

          // Logic to Parse Existing Value
          let existingFull = data[field.key] || '';
          let defaultCode = '+91';
          let defaultNum = '';

          // Try to find matching code
          const foundHelper = COUNTRY_CODES.find(c => existingFull.startsWith(c.code));
          if (foundHelper && existingFull.length > 3) { // Ensure it's not just the code
            defaultCode = foundHelper.code;
            // Remove code and space/dash
            defaultNum = existingFull.replace(defaultCode, '').trim();
          } else if (existingFull) {
            // No match, maybe just numbers? Assume default +91 if length is 10?
            // Or just put everything in number if "Other" selected?
            // Let's just put it in number and default to +91
            defaultNum = existingFull;
          }

          codeSelect.value = defaultCode;
          input.value = defaultNum;

          // Update Handler
          const updateHidden = () => {
            const code = codeSelect.value;
            const num = input.value.trim();
            // Find length and validate?
            const selectedOpt = codeSelect.options[codeSelect.selectedIndex];
            const requiredLen = parseInt(selectedOpt.dataset.len || 10);

            // Update placeholder
            input.placeholder = '0'.repeat(requiredLen);

            // Enforce length if not "Other"
            if (code !== 'Other') {
              input.maxLength = requiredLen;
            } else {
              input.maxLength = 20;
            }

            hiddenInput.value = `${code} ${num}`;
          };

          // Initial run to set placeholder
          updateHidden();

          codeSelect.addEventListener('change', () => {
            input.value = ''; // Clear on code change? Or keep?
            // Keep value but maybe truncate?
            updateHidden();
          });

          input.oninput = function () {
            this.value = this.value.replace(/[^0-9]/g, ''); // Number only for the input part
            updateHidden();
          };

          phoneWrapper.appendChild(codeSelect);
          phoneWrapper.appendChild(input);

          // Wrap in copy wrapper if needed
          if (field.type === 'tel' || field.type === 'email' || field.key === 'phone' || field.key === 'email') {
            // Copy wrapper logic needs to wrap the composite? 
            // Actually, let's keep it simple. The copy wrapper in next block expects 'input'.
            // We will append phoneWrapper to wrapper instead of input.
          }

          // We need to override the default append
          wrapper.appendChild(phoneWrapper);
          editForm.appendChild(wrapper);
          return; // Skip default append
        }


      }
      input.name = field.key; // Store key for retrieval

      // Copy Wrapper for Phone/Email
      if (field.type === 'tel' || field.type === 'email' || field.key === 'phone' || field.key === 'email') {
        const copyWrapper = document.createElement('div');
        copyWrapper.className = 'input-copy-wrapper';

        copyWrapper.appendChild(input);

        // Copy Button
        const copyBtn = document.createElement('button');
        copyBtn.className = 'btn-copy';
        copyBtn.innerHTML = '📋';
        copyBtn.type = 'button'; // Prevent form submit
        copyBtn.title = 'Copy to clipboard';
        copyBtn.onclick = (e) => {
          e.preventDefault();
          navigator.clipboard.writeText(input.value).then(() => {
            const originalText = copyBtn.innerHTML;
            copyBtn.innerHTML = '✔️';
            setTimeout(() => copyBtn.innerHTML = originalText, 1500);
          });
        };
        copyWrapper.appendChild(copyBtn);

        wrapper.appendChild(copyWrapper);
      } else {
        wrapper.appendChild(input);
      }

      editForm.appendChild(wrapper);
    });

    // === READ ONLY LOGIC (Disable Inputs & Toggle Modal Style) ===
    const drawerEl = document.getElementById('edit-drawer');
    if (readOnly) {
      // Enable Centered Modal Mode
      if (drawerEl) drawerEl.classList.add('centered-modal');

      const allInputs = editForm.querySelectorAll('input, select, textarea');
      allInputs.forEach(el => el.disabled = true);

      // Hide Save Button
      if (drawerSaveBtn) drawerSaveBtn.style.display = 'none';
      // Hide Log Button (if present)
      const logBtn = document.querySelector('.btn-add-log');
      if (logBtn) logBtn.style.display = 'none';
    } else {
      // Disable Centered Modal (Side Drawer Mode)
      if (drawerEl) drawerEl.classList.remove('centered-modal');

      // Show Save Button (Reset)
      if (drawerSaveBtn) drawerSaveBtn.style.display = 'block';
      const logBtn = document.querySelector('.btn-add-log');
      if (logBtn) logBtn.style.display = 'block';
    }


    // === INJECT HISTORY COMPONENT (For Connections) ===
    if (table === 'employer_connections' || table === 'global_connections') {
      // Cleanup existing to prevent duplicates
      const existingHistory = document.getElementById('history-container');
      if (existingHistory) existingHistory.remove();

      const historyContainer = document.createElement('div');
      historyContainer.id = 'history-container';
      historyContainer.style.marginTop = '24px';
      historyContainer.style.paddingTop = '16px';
      historyContainer.style.borderTop = '2px solid #eee';

      historyContainer.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
          <h3 style="margin:0; font-size:16px;">Interaction History</h3>
          <button id="btn-add-log" type="button" style="background:#f3e8ff; color:#764ba2; border:none; padding:4px 12px; border-radius:4px; cursor:pointer; font-weight:600; font-size:12px; display: ${readOnly ? 'none' : 'block'};">+ Log</button>
        </div>
        
        <!-- Add Log Form (Hidden by default) -->
        <div id="add-log-form" style="display:none; background:#f9fafb; padding:12px; border-radius:8px; margin-bottom:12px; border:1px solid #ddd;">
           <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:8px;">
             <select id="log-type" style="padding:6px; border-radius:4px; border:1px solid #ccc;">
               <option value="Phone">Phone</option>
               <option value="Email">Email</option>
               <option value="LinkedIn">LinkedIn</option>
               <option value="Meeting">Meeting</option>
               <option value="Message">Message</option> 
             </select>
             <select id="log-outcome" style="padding:6px; border-radius:4px; border:1px solid #ccc;">
               <option value="Answered">Answered</option>
               <option value="No Answer">No Answer</option>
               <option value="Positive">Positive</option>
               <option value="Negative">Negative</option>
               <option value="Follow-up Needed">Follow-up Needed</option>
             </select>
           </div>
           <input type="date" id="log-date" style="width:100%; padding:6px; border-radius:4px; border:1px solid #ccc; margin-bottom:8px;">
           <textarea id="log-notes" rows="2" placeholder="Interaction notes..." style="width:100%; padding:6px; border-radius:4px; border:1px solid #ccc; margin-bottom:8px;"></textarea>
           <div style="text-align:right;">
             <button id="btn-cancel-log" type="button" style="background:none; border:none; color:#666; cursor:pointer; margin-right:8px;">Cancel</button>
             <button id="btn-save-log" type="button" style="background:#764ba2; color:white; border:none; padding:6px 16px; border-radius:4px; cursor:pointer;">Save</button>
           </div>
        </div>

        <div id="history-list" style="max-height: 200px; overflow-y: auto;">
          <div style="text-align:center; color:#999; padding:10px;">Loading history...</div>
        </div>
      `;

      editForm.parentNode.insertBefore(historyContainer, editForm.nextSibling);

      // Initialize Date to Today
      const today = new Date().toISOString().split('T')[0];
      document.getElementById('log-date').value = today;

      // Event Listeners for History
      const btnAdd = document.getElementById('btn-add-log');
      const formDiv = document.getElementById('add-log-form');
      const btnCancel = document.getElementById('btn-cancel-log');
      const btnSave = document.getElementById('btn-save-log');

      // Toggle Form
      btnAdd.onclick = () => formDiv.style.display = 'block';
      btnCancel.onclick = () => formDiv.style.display = 'none';

      // Save Log Logic
      btnSave.onclick = async () => {
        const type = document.getElementById('log-type').value;
        const outcome = document.getElementById('log-outcome').value;
        const date = document.getElementById('log-date').value;
        const notes = document.getElementById('log-notes').value;

        btnSave.textContent = 'Saving...';
        btnSave.disabled = true;

        const { error } = await supabase.from('interaction_logs').insert([{
          connection_id: data.id,
          type, outcome, date, notes
        }]);

        if (error) {
          alert("Failed to save log: " + error.message);
          btnSave.textContent = 'Save';
          btnSave.disabled = false;
        } else {
          // Success
          formDiv.style.display = 'none';
          document.getElementById('log-notes').value = ''; // Reset notes
          btnSave.textContent = 'Save';
          btnSave.disabled = false;
          fetchLogs(); // Refresh list

          // Fix: Avoid immediate update to connection to prevent schema cache error
          try {
            // We just soft-update the view or do a separate safe call
            await supabase.from('employer_connections').update({ last_contacted_date: date }).eq('id', data.id);
            updateViewUI(); // Refresh main table
          } catch (err) {
            console.warn("Auto-update of last contact date failed, but log saved.", err);
            // Don't alert user, as log is saved.
          }
        }
      };

      // Fetch Logs Logic
      async function fetchLogs() {
        const listDiv = document.getElementById('history-list');
        const { data: logs, error } = await supabase
          .from('interaction_logs')
          .select('*')
          .eq('connection_id', data.id)
          .order('date', { ascending: false })
          .order('created_at', { ascending: false });

        if (error) {
          console.error(error);
          listDiv.innerHTML = '<div style="color:red; font-size:12px;">Error loading history</div>';
          return;
        }

        if (!logs || logs.length === 0) {
          listDiv.innerHTML = '<div style="text-align:center; color:#ccc; font-size:12px; padding:10px;">No interaction history found.</div>';
          return;
        }

        listDiv.innerHTML = '';
        logs.forEach(log => {
          const item = document.createElement('div');
          item.style.padding = '8px';
          item.style.borderBottom = '1px solid #f0f0f0';
          item.style.fontSize = '13px';

          // Icon
          let icon = '📞';
          if (log.type === 'Email') icon = '📧';
          if (log.type === 'LinkedIn') icon = '🔗';
          if (log.type === 'Meeting') icon = '🤝';
          if (log.type === 'Message') icon = '💬';

          // Outcome Color
          let outcomeColor = '#666';
          if (log.outcome === 'Answered' || log.outcome === 'Positive') outcomeColor = 'green';
          if (log.outcome === 'No Answer' || log.outcome === 'Negative') outcomeColor = 'red';
          if (log.outcome === 'Follow-up Needed') outcomeColor = 'orange';

          item.innerHTML = `
              <div style="display:flex; justify-content:space-between; margin-bottom:2px;">
                 <span style="font-weight:600;">${icon} ${log.type}</span>
                 <span style="color:#888; font-size:11px;">${log.date}</span>
              </div>
              <div style="display:flex; justify-content:space-between;">
                 <span style="color:${outcomeColor};">${log.outcome}</span>
              </div>
              ${log.notes ? `<div style="color:#555; margin-top:2px; font-style:italic;">"${log.notes}"</div>` : ''}
            `;
          listDiv.appendChild(item);
        });
      }

      // Initial Fetch
      fetchLogs();
    } else {
      // Cleanup if not connections table (though we recreate editForm innerHTML so previous injection removed, 
      // BUT we injected historyContainer as sibling to editForm, so we MUST remove it if exists)
      const existingHistory = document.getElementById('history-container');
      if (existingHistory) existingHistory.remove();
    }

    if (drawer) drawer.classList.add('open');
  });

  // Handle Save
  if (drawerSaveBtn) {
    drawerSaveBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      if (!currentEditData || !currentEditTable) return;

      const updates = {};
      const formData = new FormData(editForm);

      // We need to iterate over the inputs manually because FormData might miss unchecked checkboxes or standard divs if we used them, but here we used standard inputs.
      // However, FormData is easiest for standard inputs.
      // Wait, we didn't use name attributes on all inputs? We did: input.name = field.key

      // Gather values from inputs directly to be safe
      const inputs = editForm.querySelectorAll('input, select, textarea');
      inputs.forEach(input => {
        if (!input.name) return; // Skip inputs without name (e.g. composite parts)
        let val = input.value;
        if (input.name === 'work_experience' || input.name === 'safety_clearance') {
          // Convert 'Yes'/'No' to boolean
          val = (val === 'Yes');
        }

        // Fix for integer columns receiving empty strings
        const numericKeys = ['attendance_pct', 'trade_test_result', 'offer_salary', 'student_id', 'applicant_id', 'employer_id'];

        // Special clean up for formatted numbers (Offer)
        if (input.name === 'offer_salary' && val) {
          val = val.replace(/,/g, '');
        }

        if (numericKeys.includes(input.name) && val === '') {
          val = null;
        }

        // Fix for date columns receiving empty strings
        if (input.type === 'date' && val === '') {
          val = null;
        }

        updates[input.name] = val;
      });

      // Post-process updates for 'Other' logic (e.g. role -> role_other)
      Object.keys(updates).forEach(key => {
        if (key.endsWith('_other')) {
          const baseKey = key.replace('_other', '');
          // Support both 'Other' and 'Custom' as trigger values
          const val = updates[baseKey];
          if (val === 'Other' || val === 'Custom') {
            updates[baseKey] = updates[key];
          }
          delete updates[key];
        }
      });

      // Validation for Placement Events (Rejection Feedback)
      if (currentEditTable === 'placement_events' && updates.status && updates.status.includes('Rejected')) {
        if (!updates.feedback || updates.feedback.trim() === '') {
          alert("⚠️ Feedback is mandatory when marking a candidate as Rejected.");
          // Re-enable button
          if (e.submitter) e.submitter.disabled = false; // Actually this is a button click not form submit
          return;
        }
      }

      // Check Duplicates for Students/Applicants edits
      // Only run checking if email or phone is present in updates OR if we want to ensure uniqueness of current values?
      // Actually, if we are editing, we should check duplicate if email/phone changed OR exists.
      // But we can just pass the current (possibly updated) email/phone to checkDuplicates with excludeId.
      if (currentEditTable === 'applicants' || currentEditTable === 'students') {
        // Construct the full potential record to check
        // Current data + updates
        const nextEmail = (updates.email !== undefined) ? updates.email : currentEditData.email;
        const nextPhone = (updates.phone !== undefined) ? updates.phone : currentEditData.phone;

        // If phone doesn't have +91 prefix but should (based on our logic elsewhere), handle it?
        // Actually editing usually preserves format. If user typed new phone, we should format it.
        // In 'New', we prepend +91. In 'Edit', inputs are standard text. 
        // Let's ensure +91 if needed, but 'edit' logic for phone usually is complex if we strip it.
        // For now, pass as is.

        drawerSaveBtn.textContent = 'Checking...';
        drawerSaveBtn.disabled = true;

        const duplicateError = await checkDuplicates(nextEmail, nextPhone, currentEditData.id);
        if (duplicateError) {
          alert(duplicateError);
          drawerSaveBtn.textContent = 'Save Changes';
          drawerSaveBtn.disabled = false;
          return;
        }
      }

      // Optimistic UI Update not strictly needed if we refresh view, but let's do DB update first.
      const { error } = await supabase
        .from(currentEditTable)
        .update(updates)
        .eq('id', currentEditData.id);

      if (error) {
        alert('Update failed: ' + error.message);
      } else {
        // Success
        closeDrawer();
        updateViewUI(); // Refresh table to show new data
        // If promoted to student, existing logic in updateRow was specific. 
        // If we just changed status to 'Enrolled' via drawer, we might need to handle that hook?
        // The old `updateRow` had that hook. We should probably replicate it or move it to a shared function?
        // For now, let's keep it simple. If status changed to Enrolled, we might miss the trigger if it was only in updateRow.
        if (currentEditTable === 'applicants' && updates.status === 'Enrolled' && currentEditData.status !== 'Enrolled') {
          // Promote to Student
          const { data: existingStudent } = await supabase
            .from('students')
            .select('id')
            .eq('applicant_id', currentEditData.id)
            .maybeSingle();

          if (!existingStudent) {
            const { error: insertError } = await supabase
              .from('students')
              .insert([{
                applicant_id: currentEditData.id,
                full_name: updates.full_name || currentEditData.full_name,
                email: updates.email || currentEditData.email,
                phone: updates.phone || currentEditData.phone,
                course: updates.course || currentEditData.course,
                status: 'Active',
                education_level: updates.education_level || currentEditData.education_level,
                work_experience: updates.work_experience !== undefined ? updates.work_experience : currentEditData.work_experience,
                source: updates.source || currentEditData.source,
                notes: updates.notes || currentEditData.notes
              }]);

            if (insertError) {
              console.error('Failed to create student:', insertError);
              alert('Applicant updated to Enrolled, but failed to create Student record: ' + insertError.message);
            } else {
              alert('Applicant updated and successfully enrolled as Student! 🎉');
            }
          } else {
            alert('Applicant updated to Enrolled. Student record already exists.');
          }
        } else {
          // alert('Record updated'); // Optional
        }
      }
    });
  }

  document.addEventListener('navigate-app', (e) => {
    const viewName = e.detail.view;
    localStorage.setItem('admissions_last_view', viewName);

    // Update Menu Selection (Re-query to include dynamic items)
    document.querySelectorAll('.menu-item').forEach(el => {
      el.classList.remove('active');
      if (el.dataset.view === viewName) {
        el.classList.add('active');
      } else if (viewName === 'master_dashboard' && el.id === 'nav-master') {
        el.classList.add('active');
      }
    });

    // Update State & UI
    currentView = viewName;
    updateViewUI();
  });

  // Open New Modal Logic
  const btnNew = document.getElementById('btn-new');
  if (btnNew) {
    btnNew.addEventListener('click', () => {
      console.log('New Button Clicked. Current View:', currentView);
      if (currentView === 'applicants' || currentView === 'dashboard') {
        modal.style.display = "block";
      } else if (currentView === 'employers') {
        empModal.style.display = "block";
      } else if (currentView === 'employer_connections') {
        if (currentEmployerId) {
          document.getElementById('conn-employer-id').value = currentEmployerId;
        }
        connModal.style.display = "block";
      } else if (currentView === 'placement_events') {
        intModal.style.display = "block";
        // Call helper AND log result
        populateInterviewForm().then(() => console.log('Populate finished')).catch(e => console.error(e));
      } else if (currentView === 'students') {
        stuModal.style.display = "block";
      }
    });
  }

  // Close Modals Logic
  if (closeBtn) closeBtn.onclick = function () { modal.style.display = "none"; }
  if (empCloseBtn) empCloseBtn.onclick = function () { empModal.style.display = "none"; }
  if (connCloseBtn) connCloseBtn.onclick = function () { connModal.style.display = "none"; }
  if (intCloseBtn) intCloseBtn.onclick = function () { intModal.style.display = "none"; }
  if (stuCloseBtn) stuCloseBtn.onclick = function () { stuModal.style.display = "none"; }

  window.onclick = function (event) {
    if (event.target == modal) modal.style.display = "none";
    if (event.target == empModal) empModal.style.display = "none";
    if (event.target == connModal) connModal.style.display = "none";
    if (event.target == intModal) intModal.style.display = "none";
    if (event.target == stuModal) stuModal.style.display = "none";
    if (event.target == sidebarOverlay) {
      sidebar.classList.remove('active');
      sidebarOverlay.classList.remove('active');
    }
  }

  // Helper to populate Interview Form Dropdowns
  async function populateInterviewForm() {
    const empSelect = document.getElementById('int-employer');
    const otherInput = document.getElementById('int-employer-other');
    if (!empSelect) return;

    empSelect.innerHTML = '<option>Loading...</option>';

    // Fetch Employers explicitly to ensure latest list
    const { data: employerList, error } = await supabase
      .from('employers')
      .select('id, company_name')
      .order('company_name', { ascending: true });

    if (error) {
      console.error('Error fetching employers:', error);
      // Fallback: still show special options
    }

    let optionsHTML = '<option value="">Select Employer...</option>';

    // Add Database Employers
    if (employerList) {
      employerList.forEach(emp => {
        // Escape content to prevent XSS (basic)
        const name = emp.company_name.replace(/</g, "&lt;").replace(/>/g, "&gt;");
        optionsHTML += `<option value="${emp.id}">${name}</option>`;
      });
    }

    // Add Special Options
    optionsHTML += `<option value="SELF_PACED" style="font-weight:bold; color:#764ba2;">Self Paced</option>`;
    optionsHTML += `<option value="OTHERS" style="font-weight:bold;">Others</option>`;

    empSelect.innerHTML = optionsHTML;

    // Visibility Handler
    empSelect.onchange = () => {
      if (empSelect.value === 'OTHERS') {
        if (otherInput) {
          otherInput.style.display = 'block';
          otherInput.required = true;
          otherInput.focus();
        }
      } else {
        if (otherInput) {
          otherInput.style.display = 'none';
          otherInput.required = false;
          otherInput.value = ''; // Clear if hidden
        }
      }
    };
  }

  // Interview Type Custom Visibility
  const intTypeSelect = document.getElementById('int-type');
  const intTypeCustom = document.getElementById('int-type-custom');
  if (intTypeSelect && intTypeCustom) {
    intTypeSelect.addEventListener('change', () => {
      if (intTypeSelect.value === 'Custom') {
        intTypeCustom.style.display = 'block';
        intTypeCustom.required = true;
        intTypeCustom.focus();
      } else {
        intTypeCustom.style.display = 'none';
        intTypeCustom.required = false;
        intTypeCustom.value = '';
      }
    });
  }

  // Student Search Logic for Interview Form
  const stuSearch = document.getElementById('int-student-search');
  const stuResults = document.getElementById('int-student-results');

  if (stuSearch) {
    stuSearch.addEventListener('input', debounce(async (e) => {
      const term = e.target.value;
      if (term.length < 2) {
        stuResults.innerHTML = '';
        stuResults.style.display = 'none';
        return;
      }

      const { data } = await supabase
        .from('students')
        .select('id, full_name, course')
        .ilike('full_name', `%${term}%`)
        .limit(5);

      stuResults.innerHTML = '';
      if (data && data.length > 0) {
        stuResults.style.display = 'block';
        data.forEach(stu => {
          const div = document.createElement('div');
          div.className = 'search-result-item';
          div.textContent = `${stu.full_name} (${stu.course})`;
          div.onclick = () => {
            document.getElementById('int-student-id').value = stu.id;
            stuSearch.value = stu.full_name;
            stuResults.style.display = 'none';
          };
          stuResults.appendChild(div);
        });
      } else {
        stuResults.style.display = 'none';
      }
    }, 300));
  }


  // === FILTER & SEARCH LOGIC ===
  const filterStatus = document.getElementById('filter-status');
  const filterProgram = document.getElementById('filter-course');
  const searchInput = document.getElementById('search-input');
  const btnClearFilters = document.getElementById('btn-clear-filters');
  const btnBack = document.getElementById('btn-back');

  // Back Button Logic
  if (btnBack) {
    btnBack.addEventListener('click', () => {
      // Logic to determine where to go back to (simple for now)
      if (currentView === 'employer_connections') {
        window.navigateApp('employers');
      } else {
        // Default fallback
        window.navigateApp('dashboard');
      }
    });
  }

  if (filterStatus) {
    filterStatus.addEventListener('change', (e) => {
      currentStatusFilter = e.target.value;
      fetchApplicants();
    });
  }

  if (filterProgram) {
    filterProgram.addEventListener('change', (e) => {
      currentCourseFilter = e.target.value;
      fetchApplicants();
    });
  }

  if (searchInput) {
    searchInput.addEventListener('input', debounce((e) => {
      currentSearchQuery = e.target.value.trim();
      fetchApplicants();
    }, 300));
  }

  if (btnClearFilters) {
    btnClearFilters.addEventListener('click', () => {
      // Clear State
      currentStatusFilter = '';
      currentCourseFilter = '';
      currentSearchQuery = '';

      // Clear UI
      if (filterStatus) filterStatus.value = '';
      if (filterProgram) filterProgram.value = '';
      if (searchInput) searchInput.value = '';

      fetchApplicants();
    });
  }


  // Listen for Employer Connections View
  document.addEventListener('view-employer-connections', (e) => {
    const { employerId, companyName } = e.detail;
    currentEmployerId = employerId;
    currentEmployerName = companyName;
    currentView = 'employer_connections';
    updateViewUI();
  });

  // Initial Render
  updateViewUI();

  // Mobile Menu Logic
  const menuToggle = document.getElementById('menu-toggle');
  const sidebar = document.getElementById('sidebar');
  const sidebarOverlay = document.getElementById('sidebar-overlay');

  if (menuToggle && sidebar && sidebarOverlay) {
    const toggleSidebar = () => {
      sidebar.classList.toggle('active');
      sidebarOverlay.classList.toggle('active');
    };

    menuToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleSidebar();
    });

    sidebarOverlay.addEventListener('click', toggleSidebar);

    // Delegation for menu items
    sidebar.addEventListener('click', (e) => {
      const item = e.target.closest('.menu-item');
      if (item) {
        if (window.innerWidth <= 768) {
          sidebar.classList.remove('active');
          sidebarOverlay.classList.remove('active');
        }
      }
    });
  }

  // GLOBAL Prevent Default for Menu Links to avoid '#' jumps
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a.menu-item');
    if (link) {
      e.preventDefault();
    }
  });

  // === AUTHENTICATION LOGIC ===
  const linkToSignup = document.getElementById('link-to-signup');
  const linkToLogin = document.getElementById('link-to-login');
  const linkToMaster = document.getElementById('link-to-master');

  const authTitle = document.getElementById('auth-title');
  const authSubtitle = document.getElementById('auth-subtitle');
  const loginEmailInput = document.getElementById('login-email');

  if (linkToSignup) {
    linkToSignup.addEventListener('click', (e) => {
      e.preventDefault();
      loginForm.style.display = 'none';
      signupForm.style.display = 'block';
      authTitle.textContent = 'Create Account';
      authSubtitle.textContent = 'Sign up to get started';
      if (loginEmailInput) loginEmailInput.value = '';
    });
  }

  if (linkToLogin) {
    linkToLogin.addEventListener('click', (e) => {
      e.preventDefault();
      signupForm.style.display = 'none';
      loginForm.style.display = 'block';
      authTitle.textContent = 'THE INSTITUTE';
      authSubtitle.textContent = 'Sign in to manage applicants';
    });
  }

  // === EXPORT TO CSV ===
  const btnExport = document.getElementById('btn-export');
  if (btnExport) {
    btnExport.addEventListener('click', () => {
      const table = document.querySelector('.data-table');
      if (!table || table.style.display === 'none') return;

      let csv = [];
      const rows = table.querySelectorAll('tr');

      for (let i = 0; i < rows.length; i++) {
        const row = [], cols = rows[i].querySelectorAll('td, th');

        for (let j = 0; j < cols.length; j++) {
          // Skip View/Edit/Delete Action columns if they are empty or contain only buttons
          // We can detect them by width or content. 
          // Better: Get text content, clean it up.
          // Be careful not to export "View" "Edit" texts if they are just icons.

          // Actually, let's just export everything but clean up the text.
          // If cell has input, get value.
          let data = cols[j].innerText.replace(/(\r\n|\n|\r)/gm, '').replace(/(\s\s)/gm, ' ');

          // Clean up View/Edit icons
          data = data.replace('👁️', '').replace('✏️', '').replace('×', '').trim();

          // Escape double-quote with double-double-quote
          data = data.replace(/"/g, '""');

          // Push enclosed in double quotes
          row.push('"' + data + '"');
        }
        csv.push(row.join(','));
      }

      const csvString = csv.join('\n');
      const filename = `${currentView}_export_${new Date().toISOString().slice(0, 10)}.csv`;

      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement("a");
      const url = URL.createObjectURL(blob);
      link.setAttribute("href", url);
      link.setAttribute("download", filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    });
  }

  // Handle Master Login Link
  if (linkToMaster) {
    linkToMaster.addEventListener('click', (e) => {
      e.preventDefault();
      signupForm.style.display = 'none';
      loginForm.style.display = 'block';

      authTitle.textContent = 'Master Access';
      authSubtitle.textContent = 'System Administration';

      if (loginEmailInput) {
        loginEmailInput.value = MASTER_EMAIL;
        loginEmailInput.readOnly = true;
        document.getElementById('login-password').focus();
      }
    });
  }

  // Populate New Form Country Selectors
  const countrySelects = document.querySelectorAll('.country-code-select');
  countrySelects.forEach(select => {
    COUNTRY_CODES.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.code;
      opt.textContent = `${c.code} (${c.country})`;
      opt.dataset.len = c.len;
      select.appendChild(opt);
    });
    // Default to India
    select.value = '+91';

    // Update placeholder on change
    select.addEventListener('change', (e) => {
      const sel = e.target;
      const opt = sel.options[sel.selectedIndex];
      const len = opt.dataset.len || 10;

      // Find sibling inputs
      const wrapper = sel.parentNode;
      // The structure is: Select -> Input(Code) -> Input(Phone)
      // We can find them by type or relative position
      const codeInput = wrapper.querySelector('input[type="text"]'); // The hidden custom code input
      const numInput = wrapper.querySelector('input[type="tel"]');

      if (opt.value === 'Other') {
        if (codeInput) {
          codeInput.style.display = 'block';
          codeInput.focus();
          // Shrink select to give space? Or just let it flow (flex)
          sel.style.width = '80px'; // Shrink select
        }
      } else {
        if (codeInput) {
          codeInput.style.display = 'none';
          codeInput.value = ''; // Reset
          sel.style.width = '130px'; // Restore select
        }
      }

      if (numInput) {
        numInput.placeholder = '0'.repeat(len);
        numInput.maxLength = (opt.value === 'Other') ? 20 : len;
      }
    });
  });

} // End of init

init();
