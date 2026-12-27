const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('fs');
const os = require('os');
const path = require('path');

const databasePath = require.resolve('../Database');
class StubDB {}
require.cache[databasePath] = {
    id: databasePath,
    filename: databasePath,
    loaded: true,
    exports: { UserDB: StubDB, ObjectID: String },
};

const ArgParser = require('../ArgParser');
const verify = require('../routes/jwt/verify');
const register = require('../routes/jwt/register');

const useConfig = (config) => {
    const file = path.join(
        fs.mkdtempSync(path.join(os.tmpdir(), 'trss-')),
        'trssConf.json'
    );
    fs.writeFileSync(file, JSON.stringify(config));
    process.argv.push(`--configFile=${file}`);
    ArgParser.parse();
    process.argv.pop();
};

const run = async (handler, headers = {}) => {
    const result = { sends: 0 };
    const res = {
        status(code) {
            result.status = code;
            return this;
        },
        send() {
            result.sends++;
        },
    };
    await handler({ headers, body: {} }, res);
    return result;
};

test('jwt routes are unavailable without a jwtSecret', async () => {
    useConfig({});
    assert.equal((await run(verify, { 'x-access-token': 'x' })).status, 503);
    assert.equal((await run(register)).status, 503);
});

test('verify answers once with 401 when no token is provided', async () => {
    useConfig({ jwtSecret: 'secret' });
    const result = await run(verify);
    assert.equal(result.status, 401);
    assert.equal(result.sends, 1);
});

test('verify does not accept a token signed with another secret', async () => {
    useConfig({ jwtSecret: 'secret' });
    const token = require('jsonwebtoken').sign({ id: 'a' }, 'supersecret');
    const origError = console.error;
    console.error = () => {};
    const result = await run(verify, { 'x-access-token': token });
    console.error = origError;
    assert.equal(result.status, 500);
    assert.equal(result.sends, 1);
});
