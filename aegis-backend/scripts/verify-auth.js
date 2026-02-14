const http = require('http');

function request(path, options = {}, body = null) {
    return new Promise((resolve, reject) => {
        const req = http.request({
            hostname: 'localhost',
            port: 3000,
            path,
            method: options.method || 'GET',
            headers: {
                'Content-Type': 'application/json',
                ...options.headers,
            },
        }, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body: data }));
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function verify() {
    console.log('--- Verifying /api/grievances ---');
    try {
        const res = await request('/api/grievances');
        console.log(`Status: ${res.statusCode}`);
        console.log(`Body: ${res.body}`);
    } catch (e) {
        console.error('Error:', e.message);
    }
}

verify();
