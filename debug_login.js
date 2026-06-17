const http = require('http');

async function testLogin(username, password) {
    const data = JSON.stringify({ username, password });
    const options = {
        hostname: 'localhost',
        port: 3000,
        path: '/api/auth/login',
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(data)
        }
    };

    return new Promise((resolve) => {
        const req = http.request(options, (res) => {
            let responseData = '';
            res.on('data', (chunk) => responseData += chunk);
            res.on('end', () => {
                console.log(`Status: ${res.statusCode}`);
                console.log(`Headers:`, res.headers['content-type']);
                console.log(`Body: "${responseData}"`);
                try {
                    const parsed = responseData ? JSON.parse(responseData) : null;
                    console.log(`JSON valid: YES`);
                } catch (e) {
                    console.log(`JSON valid: NO (${e.message})`);
                }
                resolve();
            });
        });
        req.on('error', (e) => {
            console.log(`Request Error: ${e.message}`);
            resolve();
        });
        req.write(data);
        req.end();
    });
}

async function run() {
    console.log('--- Test VALID Login ---');
    await testLogin('admin', 'admin123');
    
    console.log('\n--- Test INVALID Login ---');
    await testLogin('admin', 'wrongpass');
    
    console.log('\n--- Test NON-EXISTENT User ---');
    await testLogin('nobody', 'pass');
}

run();
