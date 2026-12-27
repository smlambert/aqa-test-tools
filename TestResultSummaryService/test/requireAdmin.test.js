const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('fs');
const os = require('os');
const path = require('path');

// stub the database module so that loading the routes does not connect to MongoDB
const databasePath = require.resolve('../Database');
class StubDB {}
require.cache[databasePath] = {
    id: databasePath,
    filename: databasePath,
    loaded: true,
    exports: {
        TestResultsDB: StubDB,
        OutputDB: StubDB,
        BuildListDB: StubDB,
        ApplicationTestsDB: StubDB,
        AuditLogsDB: StubDB,
        UserDB: StubDB,
        FeedbackDB: StubDB,
        ObjectID: StubDB,
    },
};

const ArgParser = require('../ArgParser');
const requireAdmin = require('../routes/requireAdmin');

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

const run = (headers) => {
    const result = { nextCalled: false };
    const res = {
        status(code) {
            result.status = code;
            return this;
        },
        send(body) {
            result.body = body;
        },
    };
    requireAdmin({ headers }, res, () => (result.nextCalled = true));
    return result;
};

test('rejects when adminToken is not configured', () => {
    useConfig({});
    const result = run({ authorization: 'Bearer anything' });
    assert.equal(result.status, 403);
    assert.equal(result.nextCalled, false);
});

test('rejects a missing or wrong token', () => {
    useConfig({ adminToken: 's3cret' });
    assert.equal(run({}).status, 401);
    assert.equal(run({ authorization: 'Bearer wrong' }).status, 401);
    assert.equal(run({ 'x-access-token': 'wrong' }).status, 401);
    assert.equal(run({}).nextCalled, false);
});

test('accepts the configured token', () => {
    useConfig({ adminToken: 's3cret' });
    assert.equal(run({ authorization: 'Bearer s3cret' }).nextCalled, true);
    assert.equal(run({ 'x-access-token': 's3cret' }).nextCalled, true);
});

test('all data-modifying routes are protected by requireAdmin', () => {
    const router = require('../routes');
    const protectedPaths = [
        '/deleteBuildData',
        '/deleteBuildListById',
        '/deleteBuildsAndChildrenByFields',
        '/deleteCollection',
        '/deleteUnusedOutput',
        '/populateDB',
        '/postTapFiles',
        '/auth/register',
        '/rescanBuild',
        '/updateComments',
        '/updateKeepForever',
        '/updateStats',
        '/upsertBuildList',
    ];
    for (const p of protectedPaths) {
        const layer = router.stack.find((l) => l.route && l.route.path === p);
        assert.ok(layer, `${p} is registered`);
        assert.ok(
            layer.route.stack.some((s) => s.handle === requireAdmin),
            `${p} uses requireAdmin`
        );
    }
});
