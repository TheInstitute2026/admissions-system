import './style.css';
import './auth.css'; // Isolated Login Styles
import { renderRow } from './components/row.js';
import { supabase } from './supabase.js';
import { STATUS_COLORS, STUDENT_STATUS_COLORS, EMPLOYER_STATUS_COLORS, RELATIONSHIP_STRENGTH_COLORS, INTERVIEW_TYPE_COLORS, INTERVIEW_OUTCOME_COLORS } from './components/cells.js';

// Mock Data for Initial Render verification
const mockApplicants = [
  { id: 1, full_name: 'Siddharth Gawande', status: 'Lead Received', phone: '96997536**', email: 'sid@gmail.com', program: 'Electrical', prior_experience: false, notes: '', source: 'Instagram' },
  { id: 2, full_name: 'Rahul Kumar', status: 'Contacted', phone: '9876543210', email: 'rahul@example.com', program: 'Welding', prior_experience: true, notes: 'Has 2 years exp', source: 'Referral' },
];

// App State
let currentView = 'dashboard';

// Filter State
let currentStatusFilter = '';
let currentProgramFilter = '';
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
  statusSelect.innerHTML = '<option value="">All Statuses</option>';

  let statuses = [];
  if (currentView === 'students') {
    statuses = Object.keys(STUDENT_STATUS_COLORS);
  } else if (currentView === 'employers') {
    statuses = Object.keys(EMPLOYER_STATUS_COLORS);
  } else if (currentView === 'employer_connections') {
    statuses = Object.keys(RELATIONSHIP_STRENGTH_COLORS);
  } else if (currentView === 'placement_events') {
    statuses = Object.keys(INTERVIEW_OUTCOME_COLORS);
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
      query = query.or(`full_name.ilike.${searchStr},program.ilike.${searchStr},phone.ilike.${searchStr},status.ilike.${searchStr},email.ilike.${searchStr},source.ilike.${searchStr}`);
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

  if (currentProgramFilter) {
    if (currentView === 'applicants' || currentView === 'students') {
      query = query.eq('program', currentProgramFilter);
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

      // Update Header for Table Views
      const thead = document.querySelector('#view-table-wrapper thead tr');

      if (currentView === 'students') {
        pageTitle.textContent = 'Students / Trainees';
        pageIcon.textContent = '🎓';
        thead.innerHTML = `
            <th width="50">#</th>
            <th>Name</th>
            <th>Program</th>
            <th>Batch</th>
            <th>Status</th>
            <th>Bay No.</th>
            <th>Instructor</th>
            <th>Att. %</th>
            <th>Readiness</th>
            <th>Trade Test</th>
            <th>Safety</th>
            <th width="50"></th>
        `;
      } else if (currentView === 'employers') {
        pageTitle.textContent = 'Employers / Hiring Partners';
        pageIcon.textContent = '🏢';
        thead.innerHTML = `
            <th width="50">#</th>
            <th>Company Name</th>
            <th>Industry</th>
            <th>Location</th>
            <th>Contact</th>
            <th>Trade Needed</th>
            <th>Hiring Vol.</th>
            <th>MoU</th>
            <th>Status</th>
            <th width="50"></th>
        `;
      } else if (currentView === 'employer_connections') {
        pageTitle.textContent = `${currentEmployerName} / Connections`;
        pageIcon.textContent = '👥';
        thead.innerHTML = `
            <th width="50">#</th>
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
      } else if (currentView === 'placement_events') {
        pageTitle.textContent = `Placement Events / Interviews`;
        pageIcon.textContent = '📅';
        thead.innerHTML = `
            <th width="50">#</th>
            <th>Student</th>
            <th>Employer</th>
            <th>Role</th>
            <th>Type</th>
            <th>Outcome</th>
            <th>Offer</th>
            <th>Joining</th>
            <th>Feedback</th>
            <th width="50"></th>
          `;
      } else if (currentView === 'global_connections') {
        pageTitle.textContent = 'Global Connections / All Contacts';
        pageIcon.textContent = '🤝';
        thead.innerHTML = `
            <th width="50">#</th>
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
             <th style="width: 50px;">#</th>
             <th>Name</th>
             <th>Status</th>
             <th>Phone</th>
             <th>Email</th>
             <th>Program</th>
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

  // 3.4. New Applicant
  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('new-name').value;
      const phone = document.getElementById('new-phone').value;
      const email = document.getElementById('new-email').value;
      const education = document.getElementById('new-education').value;
      const expStr = document.getElementById('new-experience').value; // Yes/No
      const program = document.getElementById('new-program').value;
      const source = document.getElementById('new-source').value;
      const notes = document.getElementById('new-notes').value;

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
        program: program,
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
  }

  // 3.5. New Connection
  // connForm already defined above
  if (connForm) {
    connForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const empId = document.getElementById('conn-employer-id').value;
      const name = document.getElementById('conn-name').value;
      const role = document.getElementById('conn-role').value;
      const relation = document.getElementById('conn-relation').value;
      const phone = document.getElementById('conn-phone').value;
      const email = document.getElementById('conn-email').value;
      const linkedin = document.getElementById('conn-linkedin').value;
      const lastContacted = document.getElementById('conn-last-contact').value;
      const notes = document.getElementById('conn-notes').value;

      const btn = connForm.querySelector('button');
      const originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Adding...';

      const { error } = await supabase.from('employer_connections').insert([{
        employer_id: empId || null,
        contact_name: name,
        role: role,
        relationship_strength: relation,
        phone: phone,
        email: email,
        linkedin: linkedin,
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
    empForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('emp-name').value;
      const industry = document.getElementById('emp-industry').value;
      const location = document.getElementById('emp-location').value;
      const contact = document.getElementById('emp-contact').value;
      const trade = document.getElementById('emp-trade').value;
      const volume = document.getElementById('emp-volume').value;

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
        employer_status: 'Company Identified' // Default status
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
      const outcome = document.getElementById('int-outcome').value;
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
        outcome: outcome,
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
  document.addEventListener('navigate-app', (e) => {
    const viewName = e.detail.view;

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
        alert("Students are created by 'Enrolling' an applicant from the Applicants view.");
      }
    });
  }

  // Close Modals Logic
  if (closeBtn) closeBtn.onclick = function () { modal.style.display = "none"; }
  if (empCloseBtn) empCloseBtn.onclick = function () { empModal.style.display = "none"; }
  if (connCloseBtn) connCloseBtn.onclick = function () { connModal.style.display = "none"; }
  if (intCloseBtn) intCloseBtn.onclick = function () { intModal.style.display = "none"; }

  window.onclick = function (event) {
    if (event.target == modal) modal.style.display = "none";
    if (event.target == empModal) empModal.style.display = "none";
    if (event.target == connModal) connModal.style.display = "none";
    if (event.target == intModal) intModal.style.display = "none";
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
        .select('id, full_name, program')
        .ilike('full_name', `%${term}%`)
        .limit(5);

      stuResults.innerHTML = '';
      if (data && data.length > 0) {
        stuResults.style.display = 'block';
        data.forEach(stu => {
          const div = document.createElement('div');
          div.className = 'search-result-item';
          div.textContent = `${stu.full_name} (${stu.program})`;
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
  const filterProgram = document.getElementById('filter-program');
  const searchInput = document.getElementById('search-input');
  const btnClearFilters = document.getElementById('btn-clear-filters');

  if (filterStatus) {
    filterStatus.addEventListener('change', (e) => {
      currentStatusFilter = e.target.value;
      fetchApplicants();
    });
  }

  if (filterProgram) {
    filterProgram.addEventListener('change', (e) => {
      currentProgramFilter = e.target.value;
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
      currentProgramFilter = '';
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
