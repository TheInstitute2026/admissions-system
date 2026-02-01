import './style.css';
import './auth.css'; // Isolated Login Styles
import { renderRow } from './components/row.js';
import { supabase } from './supabase.js';
import { COURSE_COLORS, STATUS_COLORS, STUDENT_STATUS_COLORS, EMPLOYER_STATUS_COLORS, RELATIONSHIP_STRENGTH_COLORS, INTERVIEW_TYPE_COLORS, INTERVIEW_STATUS_COLORS, SOURCE_COLORS, SKILL_READINESS_COLORS, INDUSTRY_COLORS, HIRING_VOLUME_COLORS, ROLE_COLORS, MOU_STATUS_COLORS } from './components/cells.js';

// Mock Data for Initial Render verification
const mockApplicants = [
  { id: 1, full_name: 'Siddharth Gawande', status: 'Lead Received', phone: '96997536**', email: 'sid@gmail.com', course: 'Electrical', prior_experience: false, notes: '', source: 'Instagram' },
  { id: 2, full_name: 'Rahul Kumar', status: 'Contacted', phone: '9876543210', email: 'rahul@example.com', course: 'Welding', prior_experience: true, notes: 'Has 2 years exp', source: 'Referral' },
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
    if (currentView === 'applicants' || currentView === 'students') {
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
            <th width="40"></th>
            <th width="50">ID</th>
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
            <th width="50"></th>
        `;
      } else if (currentView === 'employers') {
        pageTitle.textContent = 'Employers / Hiring Partners';
        pageIcon.textContent = '🏢';
        thead.innerHTML = `
            <th width="40"></th>
            <th width="50">ID</th>
            <th width="250">Company Name</th>
            <th>Industry</th>
            <th>Location</th>
            <th>Contact</th>
            <th>Trade Needed</th>
            <th>Hiring Vol.</th>
            <th>MoU</th>
            <th>Status</th>
            <th>Notes</th>
            <th width="50"></th>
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
            <th width="40"></th>
            <th width="50">ID</th>
            <th width="250">Contact Name</th>
            <th>Company</th>
            <th>Role</th>
            <th>Phone</th>
            <th>Email</th>
            <th>LinkedIn</th>
            <th>Rel. Strength</th>
            <th>Last Contacted</th>
            <th>Notes</th>
            <th width="50"></th>
          `;
      } else if (currentView === 'placement_events') {
        pageTitle.textContent = `Placement Events / Interviews`;
        pageIcon.textContent = '📅';
        thead.innerHTML = `
            <th width="40"></th>
            <th width="50">ID</th>
            <th>Student</th>
            <th>Employer</th>
            <th>Role</th>
            <th>Type</th>
            <th>Status</th>
            <th>Offer</th>
            <th>Joining</th>
            <th>Feedback</th>
            <th width="50"></th>
          `;
      } else if (currentView === 'global_connections') {
        pageTitle.textContent = 'Global Connections / All Contacts';
        pageIcon.textContent = '🤝';
        thead.innerHTML = `
            <th width="40"></th>
            <th width="50">ID</th>
            <th>Contact Name</th>
            <th>Company</th>
            <th>Role</th>
            <th>Phone</th>
            <th>Email</th>
            <th>LinkedIn</th>
            <th>Rel. Strength</th>
            <th>Last Contacted</th>
            <th>Notes</th>
            <th width="50"></th>
        `;
      } else {
        pageTitle.textContent = 'Admissions / Applicants';
        pageIcon.textContent = '📄';
        thead.innerHTML = `
             <th width="40"></th>
             <th style="width: 50px; text-align: center;">ID</th>
             <th width="250">Name</th>
             <th>Status</th>
             <th>Phone</th>
             <th>Email</th>
             <th>Course</th>
             <th>Education</th>
             <th>Exp.</th>
             <th>Source</th>
             <th>Notes</th>
             <th style="width: 50px;"></th>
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

  // 3.4. New Applicant
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('new-name').value;
      let phone = document.getElementById('new-phone').value;
      const email = document.getElementById('new-email').value;
      const education = document.getElementById('new-education').value;
      const expStr = document.getElementById('new-experience').value; // Yes/No
      const course = document.getElementById('new-course').value;
      const source = document.getElementById('new-source').value;
      const notes = document.getElementById('new-notes').value;

      // Validation
      if (!validateEmail(email)) {
        alert("Please enter a valid email address (e.g., user@example.com)");
        return;
      }

      // Add Country Code
      if (phone && !phone.startsWith('+')) {
        phone = '+91' + phone;
      }

      const btn = form.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Creating...';

      const { error } = await supabase.from('applicants').insert([{
        full_name: name,
        phone: phone,
        email: email,
        education_level: education,
        prior_experience: (expStr === 'Yes'),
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
        if (indSelect.value === 'Other') {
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
      if (industry === 'Other') {
        const otherVal = document.getElementById('emp-industry-other').value;
        if (otherVal) industry = otherVal;
      }
      const location = document.getElementById('emp-location').value;
      const contact = document.getElementById('emp-contact').value;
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
        phone_email: contact,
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
      const employerId = document.getElementById('int-employer').value;
      const role = document.getElementById('int-role').value;
      const type = document.getElementById('int-type').value;
      const status = document.getElementById('int-status').value;
      const joinDate = document.getElementById('int-date').value;
      const salary = document.getElementById('int-salary').value;
      const feedback = document.getElementById('int-feedback').value;

      if (!studentId) {
        alert("Please search and select a student first.");
        return;
      }

      const btn = intForm.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Saving...';

      const { error } = await supabase.from('placement_events').insert([{
        student_id: studentId,
        employer_id: employerId,
        role: role,
        interview_type: type,
        status: status,
        joining_date: joinDate ? joinDate : null,
        offer_salary: salary,
        feedback: feedback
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
        const phone = document.getElementById('stu-phone').value;
        const email = document.getElementById('stu-email').value;
        const course = document.getElementById('stu-course').value;
        const batch = document.getElementById('stu-batch').value;
        const status = document.getElementById('stu-status').value;
        const instructor = document.getElementById('stu-instructor').value;

        // Phone Validation
        if (phone && !phone.startsWith('+')) {
          // Assume +91 if not present, though UI has fixed +91 block, the value might just get appended
          // Actually, UI input is separate. We need to concat if we were using that UI logic strictly,
          // but our getElementById('stu-phone') grabs the input with just the number. 
          // Let's prepend +91 for consistency with other forms if it's missing
        }
        let finalPhone = phone.startsWith('+') ? phone : '+91' + phone;

        const btn = stuForm.querySelector('button');
        const originalText = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Creating...';

        const { error } = await supabase.from('students').insert([{
          full_name: name,
          phone: finalPhone,
          email: email,
          course: course,
          batch: batch,
          status: status,
          instructor: instructor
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
    if (drawer) drawer.classList.remove('open');
  }

  if (drawerCloseBtn) {
    drawerCloseBtn.addEventListener('click', closeDrawer);
  }

  // Listen for open-edit-drawer
  document.addEventListener('open-edit-drawer', (e) => {
    const { data, table, index } = e.detail;
    currentEditData = data;
    currentEditTable = table;

    // Populate Form
    editForm.innerHTML = ''; // Clear previous fields
    // Use index if available, otherwise fallback to ID
    const displayIndex = (index !== undefined && index !== null) ? index : data.id;
    document.getElementById('drawer-title').textContent = `Edit ${table.slice(0, -1)} #${displayIndex}`;

    // Define fields based on table
    let fields = [];
    if (table === 'applicants') {
      fields = [
        { key: 'full_name', label: 'Full Name', type: 'text' },
        { key: 'status', label: 'Status', type: 'select', options: Object.keys(STATUS_COLORS) },
        { key: 'phone', label: 'Phone', type: 'tel' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'course', label: 'Course', type: 'select', options: Object.keys(COURSE_COLORS) },
        { key: 'education_level', label: 'Education', type: 'text' },
        { key: 'prior_experience', label: 'Experience', type: 'select', options: ['Yes', 'No'] },
        { key: 'source', label: 'Source', type: 'select', options: Object.keys(SOURCE_COLORS) },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ];
    } else if (table === 'students') {
      fields = [
        { key: 'full_name', label: 'Full Name', type: 'text' },
        { key: 'status', label: 'Status', type: 'select', options: Object.keys(STUDENT_STATUS_COLORS) },
        { key: 'course', label: 'Course', type: 'select', options: Object.keys(COURSE_COLORS) },
        { key: 'batch', label: 'Batch', type: 'text' },
        { key: 'bay_number', label: 'Bay', type: 'text' },
        { key: 'instructor', label: 'Instructor', type: 'text' },
        { key: 'attendance_pct', label: 'Attendance %', type: 'text' },
        { key: 'skill_readiness', label: 'Skill Readiness', type: 'select', options: Object.keys(SKILL_READINESS_COLORS) },
        { key: 'trade_test_result', label: 'Trade Test Result', type: 'text' },
        { key: 'safety_clearance', label: 'Safety Clearance', type: 'select', options: ['Yes', 'No'] }
      ];
    } else if (table === 'employers') {
      fields = [
        { key: 'company_name', label: 'Company Name', type: 'text' },
        { key: 'industry', label: 'Industry', type: 'select', options: Object.keys(INDUSTRY_COLORS) },
        { key: 'location', label: 'Location', type: 'text' },
        { key: 'phone_email', label: 'Contact Info', type: 'text' },
        { key: 'trade_needed', label: 'Trade Needed', type: 'select', options: ['Welding', 'Electrical', 'Both', 'Other'] },
        { key: 'hiring_volume', label: 'Hiring Volume', type: 'select', options: Object.keys(HIRING_VOLUME_COLORS) },
        { key: 'mou_status', label: 'MoU Status', type: 'select', options: Object.keys(MOU_STATUS_COLORS) },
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
        { key: 'interview_type', label: 'Type', type: 'select', options: Object.keys(INTERVIEW_TYPE_COLORS) },
        { key: 'status', label: 'Status', type: 'select', options: Object.keys(INTERVIEW_STATUS_COLORS) },
        { key: 'offer_salary', label: 'Offer', type: 'text' },
        { key: 'joining_date', label: 'Joining Date', type: 'date' },
        { key: 'feedback', label: 'Feedback', type: 'textarea' }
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
        placeholder.disabled = true;
        if (!data[field.key]) placeholder.selected = true;
        input.appendChild(placeholder);

        field.options.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt;
          if (data[field.key] == opt) option.selected = true; // weak equality for bools/strings
          // Special case for boolean mapped strings in data (like 'Yes'/'No' vs true/false)
          if (field.key === 'prior_experience' || field.key === 'safety_clearance') {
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

          // If custom value exists that isn't in options, select 'Other' and show input
          if (isCustom) {
            // We need to ensure 'Other' is selected. 
            // Since 'Other' is IN options (from ROLE_COLORS keys), loop above added it.
            // But loop logic: if (data[field.key] == opt) matched nothing.
            // So we manually select 'Other'
            input.value = 'Other';
            otherInput.value = currentVal;
            otherInput.style.display = 'block';
          } else if (currentVal === 'Other') {
            // If literally 'Other' is saved, show empty input? Or just leave it.
            otherInput.style.display = 'block';
          }

          // Listener
          input.addEventListener('change', () => {
            if (input.value === 'Other') {
              otherInput.style.display = 'block';
              otherInput.required = true;
              otherInput.focus();
            } else {
              otherInput.style.display = 'none';
              otherInput.required = false;
            }
          });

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
        if (field.key === 'offer_salary' && input.value) {
          input.value = formatCurrency(input.value);
        }

        // Phone Validation (Lock to 10 digits)
        if (field.type === 'tel' || field.key === 'phone') {
          input.maxLength = 10;
          input.pattern = "[0-9]{10}";
          input.oninput = function () {
            this.value = this.value.replace(/[^0-9]/g, '').slice(0, 10);
          };
        }

        // Offer Integer Enforcement & Formatting
        if (field.key === 'offer_salary') {
          input.oninput = function () {
            // Remove non-digits (allow commas for manual typing)
            this.value = this.value.replace(/[^0-9,]/g, '');
          };
          input.onblur = function () {
            // Format on blur
            if (this.value) {
              this.value = formatCurrency(this.value);
            }
          };
          input.onfocus = function () {
            // Optional: Reduce to raw numbers on focus for easier editing
            if (this.value) {
              this.value = this.value.replace(/,/g, '');
            }
          };
        }
      }
      input.name = field.key; // Store key for retrieval

      wrapper.appendChild(input);
      editForm.appendChild(wrapper);
    });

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
          <button id="btn-add-log" type="button" style="background:#f3e8ff; color:#764ba2; border:none; padding:4px 12px; border-radius:4px; cursor:pointer; font-weight:600; font-size:12px;">+ Log</button>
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
        let val = input.value;
        if (input.name === 'prior_experience' || input.name === 'safety_clearance') {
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
          if (updates[baseKey] === 'Other') {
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
                prior_experience: updates.prior_experience !== undefined ? updates.prior_experience : currentEditData.prior_experience,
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
      if (currentView === 'applicants' || currentView === 'dashboard') {
        modal.style.display = "block";
      } else if (currentView === 'employers') {
        empModal.style.display = "block";
      } else if (currentView === 'employer_connections') {
        // Pre-fill employer if known
        if (currentEmployerId) {
          document.getElementById('conn-employer-id').value = currentEmployerId;
        }
        connModal.style.display = "block";
      } else if (currentView === 'placement_events') {
        intModal.style.display = "block";
        populateInterviewForm(); // Helper to load students/employers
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
    const studentSelect = document.getElementById('int-student-results'); // This is a div not select, need to fix or handle logic
    // Actually the UI has a search input `int-student-search` and results div.
    // For now, let's just ensure Employers dropdown is populated.
    const empSelect = document.getElementById('int-employer');

    // Clear and Loading
    empSelect.innerHTML = '<option>Loading...</option>';

    const { data: employers } = await supabase.from('employers').select('id, company_name').order('company_name');

    empSelect.innerHTML = '<option value="">Select Employer...</option>';
    if (employers) {
      employers.forEach(emp => {
        const opt = document.createElement('option');
        opt.value = emp.id;
        opt.textContent = emp.company_name;
        empSelect.appendChild(opt);
      });
    }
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
} // End of init

init();
