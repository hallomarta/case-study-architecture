// Auto-detect API URL: works on localhost and GitHub Codespaces
const API_BASE = window.location.hostname === 'localhost'
    ? 'http://localhost:9002/api'
    : `${window.location.origin}/api`;
let jwtToken = null;

document.getElementById('apiUrl').textContent = API_BASE;

// Health check on load
async function checkHealth() {
    try {
        const res = await fetch(`${API_BASE}/health-check`);
        if (res.ok) {
            document.getElementById('statusDot').classList.add('connected');
            document.getElementById('statusText').textContent = 'Connected to API';
        } else {
            throw new Error('Not OK');
        }
    } catch {
        document.getElementById('statusDot').classList.remove('connected');
        document.getElementById('statusText').textContent = 'API not reachable';
    }
}
checkHealth();

function showResponse(elementId, data, isError = false) {
    const el = document.getElementById(elementId);
    el.textContent = JSON.stringify(data, null, 2);
    el.classList.add('visible');
    el.classList.toggle('error', isError);
}

function updateTokenDisplay() {
    const card = document.getElementById('tokenCard');
    if (jwtToken) {
        card.style.display = 'block';
        document.getElementById('tokenDisplay').textContent = jwtToken;
    } else {
        card.style.display = 'none';
    }
}

function clearToken() {
    jwtToken = null;
    updateTokenDisplay();
}

async function register() {
    try {
        const res = await fetch(`${API_BASE}/users/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: document.getElementById('regEmail').value,
                password: document.getElementById('regPassword').value,
                firstName: document.getElementById('regFirstName').value,
                lastName: document.getElementById('regLastName').value,
            }),
        });
        const data = await res.json();
        showResponse('registerResponse', data, !res.ok);
    } catch (err) {
        showResponse('registerResponse', { error: err.message }, true);
    }
}

async function login() {
    try {
        const res = await fetch(`${API_BASE}/users/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: document.getElementById('loginEmail').value,
                password: document.getElementById('loginPassword').value,
            }),
        });
        const data = await res.json();
        showResponse('loginResponse', data, !res.ok);
        if (res.ok && data.token) {
            jwtToken = data.token;
            updateTokenDisplay();
        }
    } catch (err) {
        showResponse('loginResponse', { error: err.message }, true);
    }
}

async function getProfile() {
    if (!jwtToken) {
        showResponse('profileResponse', { error: 'No token – please login first' }, true);
        return;
    }
    try {
        const res = await fetch(`${API_BASE}/users/profile`, {
            headers: { Authorization: `Bearer ${jwtToken}` },
        });
        const data = await res.json();
        showResponse('profileResponse', data, !res.ok);
    } catch (err) {
        showResponse('profileResponse', { error: err.message }, true);
    }
}

async function updateProfile() {
    if (!jwtToken) {
        showResponse('updateResponse', { error: 'No token – please login first' }, true);
        return;
    }
    try {
        const body = {};
        const fn = document.getElementById('updateFirstName').value;
        const ln = document.getElementById('updateLastName').value;
        if (fn) body.firstName = fn;
        if (ln) body.lastName = ln;

        const res = await fetch(`${API_BASE}/users/profile`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${jwtToken}`,
            },
            body: JSON.stringify(body),
        });
        const data = await res.json();
        showResponse('updateResponse', data, !res.ok);
    } catch (err) {
        showResponse('updateResponse', { error: err.message }, true);
    }
}
