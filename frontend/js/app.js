/**
 * A helper function to prevent XSS attacks by escaping HTML characters.
 * @param {string} unsafe - The string to escape.
 * @returns {string} - The escaped string.
 */
function escapeHtml(unsafe) {
    if (typeof unsafe !== 'string') return '';
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

const API_URL = 'http://localhost:3001/api';
let currentUserRole = 'employee'; // Default role
let allTasks = []; // Store fetched tasks
let currentPage = 1;
const itemsPerPage = 6;

/**
 * Helper to add Authorization header
 */
function getAuthHeaders() {
    const token = localStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = token;
    return headers;
}

/**
 * Handles the login form submission.
 */
function setupLoginForm() {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) return;

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value; // This is the user's email
        const password = document.getElementById('password').value;
        const errorMsg = document.getElementById('errorMessage');
        errorMsg.style.display = 'none';

        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (response.ok && data.success) {
                // Store token and role for future requests
                if (data.token) localStorage.setItem('token', data.token);
                if (data.role) localStorage.setItem('user_role', data.role);

                // The backend returns the role, which can be used for role-based redirects.
                // This project structure implies a single dashboard, but could be extended.
                if (data.role === 'admin') {
                    window.location.href = 'dashboard.html'; // Or admin/dashboard.html
                } else {
                    window.location.href = 'dashboard.html'; // Or employee/dashboard.html
                }
            } else {
                errorMsg.textContent = data.message || 'Login failed. Please check your credentials.';
                errorMsg.style.display = 'block';
            }
        } catch (error) {
            console.error('Login error:', error);
            errorMsg.textContent = 'Server error. Is the backend running?';
            errorMsg.style.display = 'block';
        }
    });
}

/**
 * Handles the registration form submission.
 */
function setupRegisterForm() {
    const registerForm = document.getElementById('registerForm');
    if (!registerForm) return;

    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const msgDiv = document.getElementById('message');

        // Payload matches the `backend/register.php` script expectations.
        const payload = {
            first_name: document.getElementById('first_name').value,
            last_name: document.getElementById('last_name').value,
            email: document.getElementById('email').value,
            password: document.getElementById('password').value,
            website: document.getElementById('website').value, // Honeypot field
        };

        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const result = await response.json();

            if (response.ok && result.success) {
                msgDiv.textContent = "Account created successfully! Redirecting to login...";
                msgDiv.className = "message success";
                setTimeout(() => { window.location.href = 'login.html'; }, 2000);
            } else {
                msgDiv.textContent = result.message || "Failed to create account.";
                msgDiv.className = "message error";
            }
        } catch (err) {
            console.error('Registration error:', err);
            msgDiv.textContent = "An error occurred. Is the backend running?";
            msgDiv.className = "message error";
        }
    });
}

/**
 * Fetches tasks from the backend with optional filters.
 * @param {object} filters - The filters to apply (search, status, page, etc.).
 */
async function fetchTasks(filters = {}) {
    const taskList = document.getElementById('taskList');
    if (!taskList) return;

    // Merge defaults with incoming filters
    const queryParams = {
        page: filters.page || currentPage,
        limit: itemsPerPage,
        ...filters
    };
    const params = new URLSearchParams(queryParams);
    const url = `${API_URL}/tasks?${params.toString()}`;

    try {
        const response = await fetch(url, { headers: getAuthHeaders() });

        if (response.status === 401) {
            logout(); // Unauthorized, session likely expired.
            return;
        }

        if (!response.ok) {
            throw new Error(`Failed to fetch tasks. Status: ${response.status}`);
        }

        const data = await response.json();
        const { tasks, total, page, totalPages } = data;
        allTasks = tasks; // Save for editing
        currentPage = page; // Update global state

        taskList.innerHTML = ''; // Clear previous list
        if (tasks.length === 0) {
            taskList.innerHTML = '<p>No tasks found.</p>';
            return;
        }

        tasks.forEach(task => {
            const adminControls = currentUserRole === 'admin' 
                ? `
                    <button onclick="openEditModal(${task.id})" class="edit-btn">Edit</button>
                    <button onclick="deleteTask(${task.id})" class="delete-btn">Delete</button>
                  ` 
                : '';

            const div = document.createElement('div');
            div.className = 'task-card';
            div.setAttribute('data-status', task.status); // For CSS styling
            // Using escapeHtml to prevent XSS on user-generated content
            div.innerHTML = `
                <div class="task-header">
                    <strong>${escapeHtml(task.title)}</strong>
                    <select class="status-select" data-task-id="${task.id}" onchange="updateTaskStatus(this)">
                        <option value="Pending" ${task.status === 'Pending' ? 'selected' : ''}>Pending</option>
                        <option value="In Progress" ${task.status === 'In Progress' ? 'selected' : ''}>In Progress</option>
                        <option value="Completed" ${task.status === 'Completed' ? 'selected' : ''}>Completed</option>
                    </select>
                </div>
                <p>${escapeHtml(task.description) || 'No description'}</p>
                <div class="task-meta">
                    <div>
                        <small>👤 ${escapeHtml(task.first_name || '')} ${escapeHtml(task.last_name || '')}</small>
                        <small>📅 ${task.due_date ? new Date(task.due_date).toLocaleDateString() : 'N/A'}</small>
                    </div>
                    <div>${adminControls}</div>
                </div>
            `;
            taskList.appendChild(div);
        });

        renderPagination(totalPages, page);

    } catch (error) {
        console.error('Error loading tasks:', error);
        taskList.innerHTML = '<p style="color:red">Error loading tasks. Is the backend endpoint correct?</p>';
    }
}

function renderPagination(totalPages, currentPage) {
    const container = document.getElementById('pagination');
    if (!container) return;
    container.innerHTML = '';

    if (totalPages <= 1) return;

    const createButton = (text, page, disabled) => {
        const btn = document.createElement('button');
        btn.innerText = text;
        btn.disabled = disabled;
        btn.onclick = () => fetchTasks({ page });
        return btn;
    };

    container.appendChild(createButton('Previous', currentPage - 1, currentPage === 1));
    const info = document.createElement('span');
    info.innerText = `Page ${currentPage} of ${totalPages}`;
    container.appendChild(info);
    container.appendChild(createButton('Next', currentPage + 1, currentPage === totalPages));
}

/**
 * Updates the status of a task.
 * @param {HTMLSelectElement} selectElement - The dropdown element that triggered the change.
 */
async function updateTaskStatus(selectElement) {
    const taskId = selectElement.dataset.taskId;
    const newStatus = selectElement.value;

    try {
        // Point to Node.js route: PUT /api/tasks/:id/status
        const response = await fetch(`${API_URL}/tasks/${taskId}/status`, {
            method: 'PUT', // Using PUT for updates is RESTful.
            headers: getAuthHeaders(),
            // The PHP script expects task_id and status in the body
            body: JSON.stringify({ status: newStatus })
        });

        if (!response.ok) {
            const result = await response.json();
            alert(`Failed to update status: ${result.message || 'Server error'}`);
            fetchTasks(); // Refresh list to revert optimistic UI change.
        }
        
        // Update the data-status attribute for immediate visual feedback
        const card = selectElement.closest('.task-card');
        if (card) {
            card.setAttribute('data-status', newStatus);
        }
        // On success, no action is needed as the UI is already updated.
    } catch (error) {
        console.error('Update task error:', error);
        alert('An error occurred. Could not update status.');
        fetchTasks(); // Refresh list to revert.
    }
}

/**
 * Logs the user out by destroying the server-side session.
 */
function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user_role');
    window.location.href = 'login.html';
}

/**
 * Deletes a task (Admin only).
 * @param {number} taskId 
 */
window.deleteTask = async function(taskId) {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
        const response = await fetch(`${API_URL}/tasks/${taskId}`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        const data = await response.json();
        if (data.success) {
            fetchTasks(); // Refresh list
        } else {
            alert(data.message || 'Failed to delete task');
        }
    } catch (error) {
        console.error('Error deleting task:', error);
    }
};

/**
 * Opens the Edit Task Modal and populates it with task data.
 * @param {number} taskId 
 */
window.openEditModal = async function(taskId) {
    const task = allTasks.find(t => t.id == taskId);
    if (!task) return;

    const modal = document.getElementById('editTaskModal');
    document.getElementById('editTaskId').value = task.id;
    document.getElementById('editTaskTitle').value = task.title;
    document.getElementById('editTaskDesc').value = task.description;
    document.getElementById('editTaskDueDate').value = task.due_date ? task.due_date.split(' ')[0] : '';

    await loadEmployees('editTaskAssignee');
    document.getElementById('editTaskAssignee').value = task.assigned_to;

    modal.style.display = 'block';
};

/**
 * Checks the current user's role and enables admin features if applicable.
 */
async function checkUserRole() {
    try {
        const response = await fetch(`${API_URL}/auth/me`, { headers: getAuthHeaders() });
        if (response.ok) {
            const data = await response.json();
            if (data.success) currentUserRole = data.role; // Update global role
            if (data.success && data.role === 'admin') {
                setupAdminFeatures();
            }
        }
    } catch (error) {
        console.error('Failed to check user role:', error);
    }
}

function setupAdminFeatures() {
    const createBtn = document.getElementById('createTaskBtn');
    const modal = document.getElementById('createTaskModal');
    const closeBtn = document.querySelector('.close');
    const form = document.getElementById('createTaskForm');
    
    const editModal = document.getElementById('editTaskModal');
    const editClose = document.querySelector('.edit-close');
    const editForm = document.getElementById('editTaskForm');
    
    const logsBtn = document.getElementById('viewLogsBtn');
    const logsModal = document.getElementById('logsModal');
    const logsClose = document.querySelector('.logs-close');

    if (createBtn) {
        createBtn.style.display = 'block';
        createBtn.addEventListener('click', async () => {
            modal.style.display = 'block';
            await loadEmployees();
        });
    }
    
    if (logsBtn) {
        logsBtn.style.display = 'block';
        logsBtn.addEventListener('click', async () => {
            logsModal.style.display = 'block';
            await fetchLogs();
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => modal.style.display = 'none');
    }
    
    if (editClose) {
        editClose.addEventListener('click', () => editModal.style.display = 'none');
    }
    
    if (logsClose) {
        logsClose.addEventListener('click', () => logsModal.style.display = 'none');
    }

    window.addEventListener('click', (e) => {
        if (e.target === modal) modal.style.display = 'none';
        if (e.target === editModal) editModal.style.display = 'none';
        if (e.target === logsModal) logsModal.style.display = 'none';
    });

    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                title: document.getElementById('taskTitle').value,
                description: document.getElementById('taskDesc').value,
                assigned_to: document.getElementById('taskAssignee').value,
                due_date: document.getElementById('taskDueDate').value
            };

            try {
                const res = await fetch(`${API_URL}/tasks`, {
                    method: 'POST',
                    headers: getAuthHeaders(),
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (data.success) {
                    alert('Task created successfully!');
                    modal.style.display = 'none';
                    form.reset();
                    fetchTasks(); // Refresh list
                } else {
                    alert('Error: ' + data.message);
                }
            } catch (err) {
                console.error(err);
                alert('Failed to create task.');
            }
        });
    }

    if (editForm) {
        editForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = {
                id: document.getElementById('editTaskId').value,
                title: document.getElementById('editTaskTitle').value,
                description: document.getElementById('editTaskDesc').value,
                assigned_to: document.getElementById('editTaskAssignee').value,
                due_date: document.getElementById('editTaskDueDate').value
            };

            try {
                const res = await fetch(`${API_URL}/tasks/${payload.id}`, {
                    method: 'PUT',
                    headers: getAuthHeaders(),
                    body: JSON.stringify(payload)
                });
                const data = await res.json();
                if (data.success) {
                    alert('Task updated successfully!');
                    editModal.style.display = 'none';
                    fetchTasks(); // Refresh list
                } else {
                    alert('Error: ' + data.message);
                }
            } catch (err) {
                console.error(err);
                alert('Failed to update task.');
            }
        });
    }
}

async function fetchLogs() {
    const tbody = document.querySelector('#logsTable tbody');
    tbody.innerHTML = '<tr><td colspan="3">Loading...</td></tr>';
    
    try {
        const res = await fetch(`${API_URL}/auth/logs`, { headers: getAuthHeaders() });
        const data = await res.json();
        
        if (data.success) {
            tbody.innerHTML = data.logs.map(log => `
                <tr>
                    <td>${new Date(log.created_at).toLocaleString()}</td>
                    <td>${escapeHtml(log.username || 'Unknown')}</td>
                    <td>${escapeHtml(log.action)}</td>
                </tr>
            `).join('');
        }
    } catch (err) {
        tbody.innerHTML = '<tr><td colspan="3" style="color:red">Failed to load logs</td></tr>';
    }
}

async function loadEmployees(selectId = 'taskAssignee') {
    const select = document.getElementById(selectId);
    if (!select || select.options.length > 1) return; // Already loaded

    try {
        const res = await fetch(`${API_URL}/auth/employees`, { headers: getAuthHeaders() });
        const data = await res.json();
        if (data.success) {
            data.employees.forEach(emp => {
                const option = document.createElement('option');
                option.value = emp.id;
                option.textContent = `${emp.first_name} ${emp.last_name}`;
                select.appendChild(option);
            });
        }
    } catch (err) {
        console.error('Failed to load employees', err);
    }
}

function setupProfilePage() {
    const form = document.getElementById('profileForm');
    if (!form) return;

    // Fetch current data
    fetch(`${API_URL}/auth/profile`, { headers: getAuthHeaders() })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                document.getElementById('first_name').value = data.user.first_name;
                document.getElementById('last_name').value = data.user.last_name;
                document.getElementById('email').value = data.user.email;
            } else {
                alert('Failed to load profile data.');
            }
        })
        .catch(err => console.error(err));

    // Handle update
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            first_name: document.getElementById('first_name').value,
            last_name: document.getElementById('last_name').value,
            email: document.getElementById('email').value,
            password: document.getElementById('password').value
        };

        try {
            const res = await fetch(`${API_URL}/auth/profile`, {
                method: 'POST',
                headers: getAuthHeaders(),
                body: JSON.stringify(payload)
            });
            const result = await res.json();
            if (result.success) {
                alert('Profile updated successfully!');
                document.getElementById('password').value = ''; // Clear password field
            } else {
                alert('Error: ' + result.message);
            }
        } catch (err) {
            console.error(err);
            alert('An error occurred.');
        }
    });
}

/**
 * Initializes event listeners and fetches data based on the current page.
 */
async function initializePage() {
    const path = window.location.pathname;

    // Setup forms on login/register pages
    if (path.includes('login.html')) {
        setupLoginForm();
    } else if (path.includes('register.html')) {
        setupRegisterForm();
    } else if (path.includes('profile.html')) {
        setupProfilePage();
    }

    // On dashboard, fetch tasks and set up interactive elements
    if (path.includes('dashboard.html')) {
        await checkUserRole(); // Check role first to determine if Delete buttons should show
        fetchTasks(); 

        // Example of setting up a logout button listener
        const logoutButton = document.getElementById('logoutButton');
        if (logoutButton) {
            logoutButton.addEventListener('click', logout);
        }

        // Example of setting up search/filter listeners
        // Assumes your HTML has elements with these IDs.
        const searchInput = document.getElementById('searchInput');
        const statusFilter = document.getElementById('statusFilter');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                fetchTasks({ search: e.target.value, page: 1 }); // Reset to page 1 on search
            });
        }
        if (statusFilter) {
            statusFilter.addEventListener('change', (e) => {
                fetchTasks({ status: e.target.value, page: 1 }); // Reset to page 1 on filter
            });
        }
    }
}

// Run initialization logic when the DOM is fully loaded.
document.addEventListener('DOMContentLoaded', initializePage);