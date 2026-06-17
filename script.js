// ===================== AUTH GUARD =====================
const AUTH_TOKEN_KEY = 'empportal_token';
const AUTH_USER_KEY = 'empportal_user';

function getToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY);
}

function authHeaders() {
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${getToken()}`
    };
}

// Redirect to login if no token
if (!getToken()) {
    window.location.href = 'login.html';
}

// ===================== STATE =====================
let employees = [];
let editingId = null;
let currentDeleteId = null;
let currentPage = 1;
let pageSize = 10;
let previousView = 'dashboardView';

// ===================== DOM ELEMENTS =====================
const tableBody = document.getElementById('employeeTableBody');
const emptyState = document.getElementById('emptyState');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');

const totalEmployeesEl = document.getElementById('totalEmployees');
const activeEmployeesEl = document.getElementById('activeEmployees');
const totalDepartmentsEl = document.getElementById('totalDepartments');

const employeeModal = document.getElementById('employeeModal');
const deleteModal = document.getElementById('deleteModal');
const employeeForm = document.getElementById('employeeForm');
const modalTitle = document.getElementById('modalTitle');

const addEmpBtn = document.getElementById('addEmpBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelBtn = document.getElementById('cancelBtn');
const confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
const cancelDeleteBtn = document.getElementById('cancelDeleteBtn');
const emptyStateAddBtn = document.getElementById('emptyStateAddBtn');

const API_URL = '/api';

// ===================== INITIALIZATION =====================
function init() {
    setupEventListeners();
    loadDarkMode();
    loadData();
    setAdminName();
}

function setAdminName() {
    const name = localStorage.getItem(AUTH_USER_KEY);
    const el = document.getElementById('adminName');
    if (el && name) el.textContent = name;
}

// ===================== DATA LOADING =====================
async function loadData() {
    try {
        const response = await fetch(`${API_URL}/employees`, {
            headers: authHeaders()
        });
        if (response.status === 401) return handleUnauthorized();
        if (!response.ok) throw new Error('Failed to fetch data');
        employees = await response.json();
        
        const deptResponse = await fetch(`${API_URL}/departments`, {
            headers: authHeaders()
        });
        if (deptResponse.ok) {
            window.departmentStats = await deptResponse.json();
        }
        
        renderAllViews();
    } catch (error) {
        console.error('Error loading data:', error);
        showToast('Error connecting to server. Is the backend running?', 'error');
        employees = [];
        renderAllViews();
    }
}

function handleUnauthorized() {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    window.location.href = 'login.html';
}

// ===================== EVENT LISTENERS =====================
function setupEventListeners() {
    addEmpBtn.addEventListener('click', () => openAddModal());
    if (emptyStateAddBtn) {
        emptyStateAddBtn.addEventListener('click', () => openAddModal());
    }
    
    searchInput.addEventListener('input', () => {
        clearTimeout(window.searchTimeout);
        window.searchTimeout = setTimeout(() => {
            currentPage = 1;
            renderTable();
        }, 300);
    });
    
    statusFilter.addEventListener('change', () => {
        currentPage = 1;
        renderTable();
    });

    closeModalBtn.addEventListener('click', closeEmployeeModal);
    cancelBtn.addEventListener('click', closeEmployeeModal);
    employeeForm.addEventListener('submit', handleFormSubmit);

    cancelDeleteBtn.addEventListener('click', closeDeleteModal);
    confirmDeleteBtn.addEventListener('click', executeDelete);

    window.addEventListener('click', (e) => {
        if (e.target === employeeModal) closeEmployeeModal();
        if (e.target === deleteModal) closeDeleteModal();
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (!employeeModal.classList.contains('hidden')) closeEmployeeModal();
            if (!deleteModal.classList.contains('hidden')) closeDeleteModal();
        }
    });

    // Sidebar navigation
    document.querySelectorAll('.sidebar-nav .nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            
            document.querySelectorAll('.sidebar-nav .nav-item').forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            const targetViewId = item.getAttribute('data-target');
            if (targetViewId) {
                switchView(targetViewId);
                closeSidebarMobile();
            }
        });
    });

    // Pagination page size
    const pageSizeSelect = document.getElementById('pageSizeSelect');
    if (pageSizeSelect) {
        pageSizeSelect.addEventListener('change', (e) => {
            pageSize = parseInt(e.target.value);
            currentPage = 1;
            renderTable();
        });
    }

    // CSV Export
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', exportCSV);
    }

    // Dark Mode Toggle
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('change', toggleDarkMode);
    }

    // Hamburger Menu
    const hamburgerBtn = document.getElementById('hamburgerBtn');
    const sidebarOverlay = document.getElementById('sidebarOverlay');
    if (hamburgerBtn) {
        hamburgerBtn.addEventListener('click', toggleSidebar);
    }
    if (sidebarOverlay) {
        sidebarOverlay.addEventListener('click', closeSidebarMobile);
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            localStorage.removeItem(AUTH_USER_KEY);
            window.location.href = 'login.html';
        });
    }

    // Profile back button
    const profileBackBtn = document.getElementById('profileBackBtn');
    if (profileBackBtn) {
        profileBackBtn.addEventListener('click', () => {
            switchView(previousView);
            // Re-activate the right nav item
            document.querySelectorAll('.sidebar-nav .nav-item').forEach(nav => {
                nav.classList.remove('active');
                if (nav.getAttribute('data-target') === previousView) nav.classList.add('active');
            });
        });
    }

    // Attendance Controls
    const checkInBtn = document.getElementById('checkInBtn');
    const checkOutBtn = document.getElementById('checkOutBtn');
    const attendanceEmpSelect = document.getElementById('attendanceEmpSelect');
    if (checkInBtn) checkInBtn.addEventListener('click', handleCheckIn);
    if (checkOutBtn) checkOutBtn.addEventListener('click', handleCheckOut);
    if (attendanceEmpSelect) {
        attendanceEmpSelect.addEventListener('change', () => {
            loadAttendanceRecords();
            loadAttendanceSummary();
        });
    }

    // Backup & Restore
    const downloadBackupBtn = document.getElementById('downloadBackupBtn');
    const chooseRestoreBtn = document.getElementById('chooseRestoreBtn');
    const restoreBtn = document.getElementById('restoreBtn');
    const restoreFileInput = document.getElementById('restoreFileInput');

    if (downloadBackupBtn) downloadBackupBtn.addEventListener('click', downloadBackup);
    if (chooseRestoreBtn) chooseRestoreBtn.addEventListener('click', () => restoreFileInput.click());
    if (restoreFileInput) {
        restoreFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            const restoreFileName = document.getElementById('restoreFileName');
            if (file) {
                restoreFileName.textContent = `Selected: ${file.name}`;
                restoreBtn.disabled = false;
            } else {
                restoreFileName.textContent = '';
                restoreBtn.disabled = true;
            }
        });
    }
    if (restoreBtn) restoreBtn.addEventListener('click', restoreBackup);
}

// ===================== VIEW SWITCHING =====================
function switchView(viewId) {
    document.querySelectorAll('.view-section').forEach(view => {
        view.classList.add('hidden');
        view.classList.remove('active');
    });
    const targetView = document.getElementById(viewId);
    if (targetView) {
        targetView.classList.remove('hidden');
        targetView.classList.add('active');
    }
    
    if (viewId === 'dashboardView') renderDashboard();
    if (viewId === 'directoryView') renderDirectory();
    if (viewId === 'departmentsView') renderDepartments();
    if (viewId === 'attendanceView') renderAttendanceView();
}

// ===================== RENDERING =====================
function renderAllViews() {
    const activeView = document.querySelector('.view-section.active');
    if (!activeView) return;
    if (activeView.id === 'dashboardView') renderDashboard();
    if (activeView.id === 'directoryView') renderDirectory();
    if (activeView.id === 'departmentsView') renderDepartments();
    if (activeView.id === 'attendanceView') renderAttendanceView();
}

function renderDashboard() {
    renderMetrics();
    renderTable();
}

function renderMetrics() {
    animateValue(totalEmployeesEl, parseInt(totalEmployeesEl.textContent) || 0, employees.length, 500);
    
    const activeCount = employees.filter(emp => emp.status === 'Active').length;
    animateValue(activeEmployeesEl, parseInt(activeEmployeesEl.textContent) || 0, activeCount, 500);

    const departments = new Set(employees.map(emp => emp.department));
    animateValue(totalDepartmentsEl, parseInt(totalDepartmentsEl.textContent) || 0, departments.size, 500);
}

function renderTable() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const filterStatus = statusFilter.value;

    const filteredEmployees = employees.filter(emp => {
        const matchesSearch = emp.name.toLowerCase().includes(searchTerm) || 
                              emp.empId.toLowerCase().includes(searchTerm) ||
                              emp.email.toLowerCase().includes(searchTerm);
        const matchesStatus = filterStatus === 'all' || emp.status === filterStatus;
        return matchesSearch && matchesStatus;
    });

    const totalRecords = filteredEmployees.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    if (currentPage > totalPages) currentPage = totalPages;

    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = Math.min(startIndex + pageSize, totalRecords);
    const sortedEmployees = [...filteredEmployees].reverse();
    const pageEmployees = sortedEmployees.slice(startIndex, endIndex);

    tableBody.innerHTML = '';

    if (totalRecords === 0) {
        document.getElementById('employeeTable').style.display = 'none';
        emptyState.classList.remove('hidden');
        document.getElementById('paginationContainer').style.display = 'none';
    } else {
        document.getElementById('employeeTable').style.display = 'table';
        emptyState.classList.add('hidden');
        document.getElementById('paginationContainer').style.display = 'flex';

        pageEmployees.forEach(emp => {
            const tr = document.createElement('tr');
            
            let statusClass = 'status-active';
            if (emp.status === 'Inactive') statusClass = 'status-inactive';
            if (emp.status === 'On Leave') statusClass = 'status-leave';

            const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=random&color=fff&size=128&bold=true`;

            tr.innerHTML = `
                <td>
                    <div class="employee-cell">
                        <img src="${avatarUrl}" alt="${emp.name}" class="emp-avatar" loading="lazy">
                        <div class="emp-details">
                            <span class="emp-name-link" onclick="showProfile('${emp.id}')">${escapeHTML(emp.name)}</span>
                            <span class="emp-email">${escapeHTML(emp.email)}</span>
                        </div>
                    </div>
                </td>
                <td><span style="font-family: monospace; font-size: 0.85rem; background: var(--bg-main); padding: 0.2rem 0.4rem; border-radius: 4px;">${escapeHTML(emp.empId)}</span></td>
                <td>${escapeHTML(emp.role)}</td>
                <td>${escapeHTML(emp.department)}</td>
                <td><span class="status-badge ${statusClass}">${emp.status}</span></td>
                <td>
                    <div class="action-btns">
                        <button class="edit-btn" onclick="openEditModal('${emp.id}')" title="Edit">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="delete-btn" onclick="promptDelete('${emp.id}', '${escapeHTML(emp.name)}')" title="Delete">
                            <i class="fas fa-trash-alt"></i>
                        </button>
                    </div>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }

    renderPagination(totalRecords, totalPages);
}

// ===================== PAGINATION =====================
function renderPagination(totalRecords, totalPages) {
    const paginationInfo = document.getElementById('paginationInfo');
    const paginationBtns = document.getElementById('paginationBtns');

    if (totalRecords === 0) {
        paginationInfo.textContent = 'Showing 0 of 0';
        paginationBtns.innerHTML = '';
        return;
    }

    const start = (currentPage - 1) * pageSize + 1;
    const end = Math.min(currentPage * pageSize, totalRecords);
    paginationInfo.textContent = `Showing ${start}–${end} of ${totalRecords}`;

    paginationBtns.innerHTML = '';

    // Previous button
    const prevBtn = document.createElement('button');
    prevBtn.innerHTML = '<i class="fas fa-chevron-left"></i>';
    prevBtn.disabled = currentPage === 1;
    prevBtn.addEventListener('click', () => { currentPage--; renderTable(); });
    paginationBtns.appendChild(prevBtn);

    // Page number buttons (max 5 visible)
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage < maxVisible - 1) startPage = Math.max(1, endPage - maxVisible + 1);

    for (let i = startPage; i <= endPage; i++) {
        const btn = document.createElement('button');
        btn.textContent = i;
        if (i === currentPage) btn.classList.add('active');
        btn.addEventListener('click', () => { currentPage = i; renderTable(); });
        paginationBtns.appendChild(btn);
    }

    // Next button
    const nextBtn = document.createElement('button');
    nextBtn.innerHTML = '<i class="fas fa-chevron-right"></i>';
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.addEventListener('click', () => { currentPage++; renderTable(); });
    paginationBtns.appendChild(nextBtn);
}

// ===================== CSV EXPORT =====================
function exportCSV() {
    if (employees.length === 0) {
        showToast('No employees to export', 'error');
        return;
    }

    const headers = ['Name', 'Employee ID', 'Email', 'Phone', 'Role', 'Department', 'Status', 'Join Date'];
    const rows = employees.map(emp => [
        emp.name, emp.empId, emp.email, emp.phone || '', 
        emp.role, emp.department, emp.status,
        new Date(emp.joinDate).toLocaleDateString()
    ]);

    let csvContent = headers.join(',') + '\n';
    rows.forEach(row => {
        csvContent += row.map(field => `"${String(field).replace(/"/g, '""')}"`).join(',') + '\n';
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `employees_export_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);

    showToast('CSV exported successfully', 'success');
}

// ===================== DARK MODE =====================
function loadDarkMode() {
    const isDark = localStorage.getItem('empportal_darkmode') === 'true';
    if (isDark) {
        document.documentElement.setAttribute('data-theme', 'dark');
        const toggle = document.getElementById('themeToggle');
        if (toggle) toggle.checked = true;
    }
}

function toggleDarkMode() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('empportal_darkmode', 'false');
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('empportal_darkmode', 'true');
    }
}

// ===================== HAMBURGER SIDEBAR =====================
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
}

function closeSidebarMobile() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    sidebar.classList.remove('open');
    overlay.classList.remove('active');
}

// ===================== DIRECTORY VIEW =====================
function renderDirectory() {
    const directoryGrid = document.getElementById('directoryGrid');
    if (!directoryGrid) return;
    
    directoryGrid.innerHTML = '';
    
    const searchTerm = searchInput.value.toLowerCase().trim();
    const filteredEmployees = employees.filter(emp => 
        emp.name.toLowerCase().includes(searchTerm) || 
        emp.empId.toLowerCase().includes(searchTerm)
    );

    if (filteredEmployees.length === 0) {
        directoryGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1">
                <div class="icon-circle"><i class="fas fa-users"></i></div>
                <h3>No employees found</h3>
                <p>Add employees to see them in the directory.</p>
            </div>`;
        return;
    }

    filteredEmployees.forEach(emp => {
        const card = document.createElement('div');
        card.className = 'directory-card';
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=random&color=fff&size=128&bold=true`;
        
        let statusClass = 'status-active';
        if (emp.status === 'Inactive') statusClass = 'status-inactive';
        if (emp.status === 'On Leave') statusClass = 'status-leave';

        card.innerHTML = `
            <img src="${avatarUrl}" alt="${emp.name}" class="emp-avatar" loading="lazy">
            <h3 class="emp-name">${escapeHTML(emp.name)}</h3>
            <p class="emp-role">${escapeHTML(emp.role)}</p>
            <p class="emp-dept"><i class="fas fa-building" style="margin-right:4px;"></i>${escapeHTML(emp.department)}</p>
            <div style="margin-top:0.75rem; font-size:0.8rem; color:var(--text-muted); display:flex; flex-direction:column; gap:0.25rem; align-items:center;">
                <span><i class="fas fa-envelope" style="margin-right:4px;"></i>${escapeHTML(emp.email)}</span>
                <span><i class="fas fa-id-badge" style="margin-right:4px;"></i>${escapeHTML(emp.empId)}</span>
            </div>
            <span class="status-badge ${statusClass}" style="margin-top:1rem;">${emp.status}</span>
            <div style="margin-top:1rem; display:flex; gap:0.5rem;">
                <button class="btn btn-secondary" onclick="showProfile('${emp.id}')" style="font-size:0.8rem; padding:0.4rem 0.75rem;"><i class="fas fa-user"></i> Profile</button>
                <button class="btn btn-secondary" onclick="openEditModal('${emp.id}')" style="font-size:0.8rem; padding:0.4rem 0.75rem;"><i class="fas fa-edit"></i> Edit</button>
            </div>
        `;
        directoryGrid.appendChild(card);
    });
}

// ===================== DEPARTMENTS VIEW =====================
function renderDepartments() {
    const departmentsGrid = document.getElementById('departmentsGrid');
    if (!departmentsGrid) return;
    
    departmentsGrid.innerHTML = '';
    
    const tableSection = document.getElementById('departmentTableSection');
    if (tableSection) tableSection.style.display = 'none';
    
    const stats = window.departmentStats || [];
    
    if (stats.length === 0) {
        departmentsGrid.innerHTML = `
            <div class="empty-state" style="grid-column: 1 / -1">
                <div class="icon-circle"><i class="fas fa-building"></i></div>
                <h3>No departments yet</h3>
                <p>Add employees to see department statistics.</p>
            </div>`;
        return;
    }

    const colors = ['#4f46e5', '#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#06b6d4'];

    stats.forEach((dept, index) => {
        const card = document.createElement('div');
        card.className = 'dept-card';
        card.style.borderTopColor = colors[index % colors.length];
        card.style.cursor = 'pointer';
        card.onclick = () => showDeptEmployees(dept.department);
        card.innerHTML = `
            <div class="dept-info">
                <h3>${escapeHTML(dept.department)}</h3>
                <p>${dept.count} employee${dept.count > 1 ? 's' : ''} · Click to view</p>
            </div>
            <div class="dept-count" style="background-color:${colors[index % colors.length]}15; color:${colors[index % colors.length]};">
                ${dept.count}
            </div>
        `;
        departmentsGrid.appendChild(card);
    });
}

window.showDeptEmployees = function(deptName) {
    const tableSection = document.getElementById('departmentTableSection');
    const tableBody = document.getElementById('deptEmployeeTableBody');
    const label = document.getElementById('deptTableLabel');
    
    if (!tableSection || !tableBody) return;
    
    tableSection.style.display = 'flex';
    label.textContent = deptName;
    tableBody.innerHTML = '';
    
    const deptEmployees = employees.filter(emp => emp.department === deptName);
    
    deptEmployees.forEach(emp => {
        const tr = document.createElement('tr');
        let statusClass = 'status-active';
        if (emp.status === 'Inactive') statusClass = 'status-inactive';
        if (emp.status === 'On Leave') statusClass = 'status-leave';
        
        const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=random&color=fff&size=128&bold=true`;
        
        tr.innerHTML = `
            <td>
                <div class="employee-cell">
                    <img src="${avatarUrl}" alt="${emp.name}" class="emp-avatar" loading="lazy">
                    <div class="emp-details">
                        <span class="emp-name">${escapeHTML(emp.name)}</span>
                        <span class="emp-email">${escapeHTML(emp.email)}</span>
                    </div>
                </div>
            </td>
            <td><span style="font-family:monospace;font-size:0.85rem;background:var(--bg-main);padding:0.2rem 0.4rem;border-radius:4px;">${escapeHTML(emp.empId)}</span></td>
            <td>${escapeHTML(emp.role)}</td>
            <td><span class="status-badge ${statusClass}">${emp.status}</span></td>
        `;
        tableBody.appendChild(tr);
    });
    
    tableSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ===================== EMPLOYEE PROFILE =====================
window.showProfile = function(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    // Remember where we came from
    const activeView = document.querySelector('.view-section.active');
    if (activeView && activeView.id !== 'profileView') {
        previousView = activeView.id;
    }

    const profileCard = document.getElementById('profileCard');
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(emp.name)}&background=4f46e5&color=fff&size=180&bold=true`;
    
    let statusClass = 'status-active';
    if (emp.status === 'Inactive') statusClass = 'status-inactive';
    if (emp.status === 'On Leave') statusClass = 'status-leave';

    const joinDate = new Date(emp.joinDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    profileCard.innerHTML = `
        <div class="profile-banner"></div>
        <div class="profile-avatar-wrapper">
            <img src="${avatarUrl}" alt="${emp.name}">
        </div>
        <div class="profile-body">
            <h2 class="profile-name">${escapeHTML(emp.name)}</h2>
            <p class="profile-role">${escapeHTML(emp.role)} · ${escapeHTML(emp.department)}</p>
            <div class="profile-info-grid">
                <div class="profile-info-item">
                    <i class="fas fa-id-badge"></i>
                    <div>
                        <div class="info-label">Employee ID</div>
                        <div class="info-value">${escapeHTML(emp.empId)}</div>
                    </div>
                </div>
                <div class="profile-info-item">
                    <i class="fas fa-envelope"></i>
                    <div>
                        <div class="info-label">Email</div>
                        <div class="info-value">${escapeHTML(emp.email)}</div>
                    </div>
                </div>
                <div class="profile-info-item">
                    <i class="fas fa-phone"></i>
                    <div>
                        <div class="info-label">Phone</div>
                        <div class="info-value">${emp.phone ? escapeHTML(emp.phone) : 'Not provided'}</div>
                    </div>
                </div>
                <div class="profile-info-item">
                    <i class="fas fa-building"></i>
                    <div>
                        <div class="info-label">Department</div>
                        <div class="info-value">${escapeHTML(emp.department)}</div>
                    </div>
                </div>
                <div class="profile-info-item">
                    <i class="fas fa-calendar"></i>
                    <div>
                        <div class="info-label">Joined</div>
                        <div class="info-value">${joinDate}</div>
                    </div>
                </div>
                <div class="profile-info-item">
                    <i class="fas fa-circle-check"></i>
                    <div>
                        <div class="info-label">Status</div>
                        <div class="info-value"><span class="status-badge ${statusClass}">${emp.status}</span></div>
                    </div>
                </div>
            </div>
            <div class="profile-actions">
                <button class="btn btn-primary" onclick="openEditModal('${emp.id}')"><i class="fas fa-edit"></i> Edit Profile</button>
                <button class="btn btn-danger" onclick="promptDelete('${emp.id}', '${escapeHTML(emp.name)}')"><i class="fas fa-trash-alt"></i> Delete</button>
            </div>
        </div>
    `;

    switchView('profileView');
}

// ===================== ATTENDANCE =====================
function renderAttendanceView() {
    populateAttendanceEmployeeSelect();
    
    const dateInput = document.getElementById('attendanceDate');
    if (dateInput && !dateInput.value) {
        dateInput.valueAsDate = new Date();
    }
}

function populateAttendanceEmployeeSelect() {
    const select = document.getElementById('attendanceEmpSelect');
    if (!select) return;
    
    const currentValue = select.value;
    select.innerHTML = '<option value="">Select Employee</option>';
    
    employees.filter(e => e.status === 'Active').forEach(emp => {
        const option = document.createElement('option');
        option.value = emp.id;
        option.textContent = `${emp.name} (${emp.empId})`;
        select.appendChild(option);
    });
    
    if (currentValue) select.value = currentValue;
}

async function handleCheckIn() {
    const empId = document.getElementById('attendanceEmpSelect').value;
    const date = document.getElementById('attendanceDate').value;
    
    if (!empId) {
        showToast('Please select an employee', 'error');
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/attendance/checkin`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ employee_id: empId, date })
        });
        if (response.status === 401) return handleUnauthorized();
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        
        showToast(`Check-in recorded at ${data.time}`, 'success');
        loadAttendanceRecords();
        loadAttendanceSummary();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function handleCheckOut() {
    const empId = document.getElementById('attendanceEmpSelect').value;
    const date = document.getElementById('attendanceDate').value;
    
    if (!empId) {
        showToast('Please select an employee', 'error');
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/attendance/checkout`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ employee_id: empId, date })
        });
        if (response.status === 401) return handleUnauthorized();
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);
        
        showToast(`Check-out recorded at ${data.time}`, 'success');
        loadAttendanceRecords();
        loadAttendanceSummary();
    } catch (error) {
        showToast(error.message, 'error');
    }
}

async function loadAttendanceRecords() {
    const empId = document.getElementById('attendanceEmpSelect').value;
    const attTableBody = document.getElementById('attendanceTableBody');
    const attEmpty = document.getElementById('attendanceEmpty');
    const attTable = document.getElementById('attendanceTable');
    
    if (!empId) {
        attTableBody.innerHTML = '';
        attTable.style.display = 'none';
        attEmpty.classList.remove('hidden');
        attEmpty.style.display = 'flex';
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/attendance/${empId}`, {
            headers: authHeaders()
        });
        if (response.status === 401) return handleUnauthorized();
        const records = await response.json();
        
        attTableBody.innerHTML = '';
        
        if (records.length === 0) {
            attTable.style.display = 'none';
            attEmpty.classList.remove('hidden');
            attEmpty.style.display = 'flex';
            return;
        }
        
        attTable.style.display = 'table';
        attEmpty.classList.add('hidden');
        attEmpty.style.display = 'none';
        
        records.forEach(rec => {
            const tr = document.createElement('tr');
            const date = new Date(rec.date).toLocaleDateString();
            const checkIn = rec.check_in ? rec.check_in.substring(0, 5) : '—';
            const checkOut = rec.check_out ? rec.check_out.substring(0, 5) : '—';
            
            tr.innerHTML = `
                <td>${escapeHTML(rec.employeeName)}</td>
                <td>${date}</td>
                <td><span style="font-family:monospace;">${checkIn}</span></td>
                <td><span style="font-family:monospace;">${checkOut}</span></td>
                <td><span class="status-badge status-active">${rec.status}</span></td>
            `;
            attTableBody.appendChild(tr);
        });
    } catch (error) {
        console.error('Failed to load attendance:', error);
    }
}

async function loadAttendanceSummary() {
    const empId = document.getElementById('attendanceEmpSelect').value;
    const summaryDiv = document.getElementById('attendanceSummary');
    
    if (!empId) {
        summaryDiv.style.display = 'none';
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/attendance/summary/${empId}`, {
            headers: authHeaders()
        });
        if (response.status === 401) return handleUnauthorized();
        const summary = await response.json();
        
        summaryDiv.style.display = 'grid';
        document.getElementById('attPresent').textContent = summary.present || 0;
        document.getElementById('attAbsent').textContent = summary.absent || 0;
        
        const totalHours = Math.round((summary.totalMinutes || 0) / 60 * 10) / 10;
        document.getElementById('attHours').textContent = `${totalHours}h`;
    } catch (error) {
        console.error('Failed to load attendance summary:', error);
    }
}

// ===================== BACKUP & RESTORE =====================
async function downloadBackup() {
    try {
        const response = await fetch(`${API_URL}/backup`, {
            headers: authHeaders()
        });
        if (response.status === 401) return handleUnauthorized();
        
        const data = await response.json();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `empportal_backup_${new Date().toISOString().split('T')[0]}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
        
        showToast('Backup downloaded successfully', 'success');
    } catch (error) {
        showToast('Failed to download backup', 'error');
    }
}

async function restoreBackup() {
    const fileInput = document.getElementById('restoreFileInput');
    const file = fileInput.files[0];
    
    if (!file) {
        showToast('Please select a backup file first', 'error');
        return;
    }
    
    if (!confirm('⚠️ WARNING: Restoring will replace ALL current data with the backup data. This cannot be undone.\n\nAre you sure you want to proceed?')) {
        return;
    }
    
    try {
        const text = await file.text();
        const backup = JSON.parse(text);
        
        if (!backup.data || !backup.data.employees) {
            showToast('Invalid backup file format', 'error');
            return;
        }
        
        const response = await fetch(`${API_URL}/restore`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(backup)
        });
        
        if (response.status === 401) return handleUnauthorized();
        const result = await response.json();
        
        if (!response.ok) throw new Error(result.error);
        
        showToast(`Database restored: ${result.employeeCount} employees`, 'success');
        
        // Reset file input
        fileInput.value = '';
        document.getElementById('restoreFileName').textContent = '';
        document.getElementById('restoreBtn').disabled = true;
        
        // Reload data
        await loadData();
    } catch (error) {
        showToast(error.message || 'Failed to restore backup', 'error');
    }
}

// ===================== MODAL MANAGEMENT =====================
function openAddModal() {
    editingId = null;
    modalTitle.textContent = 'Add New Employee';
    employeeForm.reset();
    document.getElementById('empDbId').value = '';
    document.getElementById('empJoinDate').valueAsDate = new Date();
    employeeModal.classList.remove('hidden');
    setTimeout(() => document.getElementById('empName').focus(), 100);
}

function closeEmployeeModal() {
    employeeModal.classList.add('hidden');
    setTimeout(() => {
        employeeForm.reset();
    }, 300);
}

window.openEditModal = function(id) {
    const emp = employees.find(e => e.id === id);
    if (!emp) return;

    editingId = id;
    modalTitle.textContent = 'Edit Employee Profile';
    
    document.getElementById('empDbId').value = emp.id;
    document.getElementById('empName').value = emp.name;
    document.getElementById('empId').value = emp.empId;
    document.getElementById('empEmail').value = emp.email;
    document.getElementById('empPhone').value = emp.phone || '';
    document.getElementById('empRole').value = emp.role;
    document.getElementById('empDepartment').value = emp.department;
    document.getElementById('empStatus').value = emp.status;
    document.getElementById('empJoinDate').value = emp.joinDate;

    employeeModal.classList.remove('hidden');
}

// ===================== FORM SUBMISSION =====================
async function handleFormSubmit(e) {
    e.preventDefault();

    const submitBtn = document.getElementById('saveBtn');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    submitBtn.disabled = true;

    const empIdValue = document.getElementById('empId').value.trim();
    
    const duplicateEmp = employees.find(e => e.empId.toLowerCase() === empIdValue.toLowerCase() && e.id !== editingId);
    if (duplicateEmp) {
        showToast('Employee ID already exists.', 'error');
        document.getElementById('empId').focus();
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
        return;
    }

    const newEmp = {
        name: document.getElementById('empName').value.trim(),
        empId: empIdValue,
        email: document.getElementById('empEmail').value.trim(),
        phone: document.getElementById('empPhone').value.trim(),
        role: document.getElementById('empRole').value.trim(),
        department: document.getElementById('empDepartment').value,
        status: document.getElementById('empStatus').value,
        joinDate: document.getElementById('empJoinDate').value
    };

    try {
        if (editingId) {
            const response = await fetch(`${API_URL}/employees/${editingId}`, {
                method: 'PUT',
                headers: authHeaders(),
                body: JSON.stringify(newEmp)
            });
            if (response.status === 401) return handleUnauthorized();
            if (!response.ok) throw new Error('Failed to update employee on server');
            showToast(`Employee ${newEmp.name} updated successfully`, 'success');
        } else {
            newEmp.id = generateId();
            const response = await fetch(`${API_URL}/employees`, {
                method: 'POST',
                headers: authHeaders(),
                body: JSON.stringify(newEmp)
            });
            if (response.status === 401) return handleUnauthorized();
            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || 'Failed to add employee');
            }
            showToast('New employee added successfully', 'success');
        }

        await loadData();
        closeEmployeeModal();
    } catch (error) {
        console.error('Submission error:', error);
        showToast(error.message, 'error');
    } finally {
        submitBtn.innerHTML = originalText;
        submitBtn.disabled = false;
    }
}

// ===================== DELETE =====================
window.promptDelete = function(id, name) {
    currentDeleteId = id;
    document.getElementById('deleteEmpName').textContent = decodeURIComponent(name);
    deleteModal.classList.remove('hidden');
}

function closeDeleteModal() {
    deleteModal.classList.add('hidden');
    currentDeleteId = null;
}

async function executeDelete() {
    if (currentDeleteId) {
        const btn = document.getElementById('confirmDeleteBtn');
        const originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        btn.disabled = true;

        try {
            const response = await fetch(`${API_URL}/employees/${currentDeleteId}`, {
                method: 'DELETE',
                headers: authHeaders()
            });
            if (response.status === 401) return handleUnauthorized();
            if (!response.ok) throw new Error('Failed to delete employee');
            
            showToast('Employee record removed', 'success');
            await loadData();
            closeDeleteModal();
            
            // If in profile view, go back
            const activeView = document.querySelector('.view-section.active');
            if (activeView && activeView.id === 'profileView') {
                switchView(previousView);
            }
        } catch (error) {
            console.error('Delete error:', error);
            showToast('Connection error during deletion.', 'error');
        } finally {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
}

// ===================== UTILITIES =====================
function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}

function animateValue(obj, start, end, duration) {
    if (start === end) {
        obj.textContent = end;
        return;
    }
    
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const easeProgress = 1 - Math.pow(1 - progress, 4);
        obj.textContent = Math.floor(easeProgress * (end - start) + start);
        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            obj.textContent = end;
        }
    };
    window.requestAnimationFrame(step);
}

let toastCount = 0;

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.id = `toast-${++toastCount}`;
    
    const icon = type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle';
    
    toast.innerHTML = `
        <i class="fas ${icon}"></i>
        <span class="toast-message">${escapeHTML(message)}</span>
    `;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        const t = document.getElementById(toast.id);
        if(t) {
            t.classList.add('hiding');
            setTimeout(() => {
                if(t.parentNode === container) {
                    container.removeChild(t);
                }
            }, 300);
        }
    }, 4000);
}

// ===================== INIT =====================
document.addEventListener('DOMContentLoaded', init);
