const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('fs');
const path = require('path');

// stub the database module so that no MongoDB connection is needed
const databasePath = require.resolve('../Database');
const cursor = (rows) => ({ toArray: async () => rows });
const inserted = [];
class FeedbackDB {
    getData() {
        return cursor([]);
    }
    async populateDB(data) {
        inserted.push(data);
    }
}
class TestResultsDB {
    async getTestById() {
        return [
            {
                tests: { testOutputId: 1 },
                buildUrl: 'https://ci.example.org/job/x',
                buildNum: 1,
            },
        ];
    }
}
class OutputDB {
    getData() {
        return cursor([{ output: 'output' }]);
    }
}
require.cache[databasePath] = {
    id: databasePath,
    filename: databasePath,
    loaded: true,
    exports: { FeedbackDB, TestResultsDB, OutputDB, ObjectID: String },
};

// do not write real files
const written = [];
fs.promises.writeFile = async (file) => written.push(file);

const postIssueFeedback = require('../routes/postIssueFeedback');

const run = async (body) => {
    const result = {};
    const res = {
        status(code) {
            result.status = code;
            return this;
        },
        send(response) {
            result.body = response;
        },
    };
    await postIssueFeedback({ body }, res);
    return result;
};

const body = (testName) => ({
    repoName: 'repo',
    issueName: 'issue',
    issueCreator: 'creator',
    testId: 'id',
    testName,
    buildName: 'build',
    issueNumber: 1,
    accuracy: 1,
});

test('rejects a testName that escapes the output directory', async () => {
    const result = await run(body('../../../evil'));
    assert.equal(result.status, 500);
    assert.equal(written.length, 0);
    assert.equal(inserted.length, 0);
});

test('writes the output file inside the output directory', async () => {
    const result = await run(body('test_name'));
    assert.equal(result.status, undefined);
    assert.equal(written.length, 1);
    assert.equal(
        path.basename(written[0]),
        'test_name_build_1_ci.example.org.txt'
    );
});
