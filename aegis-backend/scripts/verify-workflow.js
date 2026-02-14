const http = require('http');

let cookie = '';

function request(path, options = {}, body = null) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            hostname: 'localhost',
            port: 3000,
            path,
            method: options.method || 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Cookie': cookie,
                ...options.headers,
            },
        }, (res) => {
            // Capture cookies
            if (res.headers['set-cookie']) {
                cookie = res.headers['set-cookie'].map(c => c.split(';')[0]).join('; ');
            }

            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

const fs = require('fs');

function log(msg) {
    console.log(msg);
    fs.appendFileSync('verify_log.txt', msg + '\n');
}

async function verify() {
    fs.writeFileSync('verify_log.txt', ''); // Clear log
    log('--- Verifying Workflow (Opp PATCH/DELETE) ---');

    // 1. Signup Faculty
    log('1. Creating Faculty User...');
    const facultyEmail = `faculty_${Date.now()}@example.com`;
    let res = await request('/api/auth/signup', { method: 'POST' }, {
        email: facultyEmail,
        password: 'password123',
        role: 'faculty'
    });
    log(`Signup Status: ${res.statusCode}`);

    // 2. Login
    log('2. Logging in...');
    res = await request('/api/auth/login', { method: 'POST' }, {
        email: facultyEmail,
        password: 'password123'
    });
    log(`Login Status: ${res.statusCode}`);

    // 3. Create Opportunity
    log('3. Creating Opportunity...');
    res = await request('/api/opportunities', { method: 'POST' }, {
        title: 'Test Opp',
        description: 'Test Desc',
        skills: 'Node.js',
        deadline: new Date(Date.now() + 86400000).toISOString()
    });
    log(`Create Opp Status: ${res.statusCode}`);
    log(`Raw Body: ${res.body}`);
    let opp;
    try {
        opp = JSON.parse(res.body).data;
    } catch (e) {
        log(`Failed to parse JSON: ${e}`);
        return;
    }
    log(`Opp ID: ${opp.id}`);

    // 4. Update Opportunity (PATCH)
    log('4. Updating Opportunity...');
    res = await request(`/api/opportunities/${opp.id}`, { method: 'PATCH' }, {
        title: 'Updated Title'
    });
    log(`Update Status: ${res.statusCode}`);
    log(`Updated Body: ${res.body}`);

    // 5. Delete Opportunity (DELETE)
    log('5. Deleting Opportunity...');
    res = await request(`/api/opportunities/${opp.id}`, { method: 'DELETE' });
    log(`Delete Status: ${res.statusCode}`);
}

verify();
