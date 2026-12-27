const crypto = require('crypto');
const ArgParser = require('../ArgParser');

const digest = (value) => crypto.createHash('sha256').update(value).digest();

/**
 * Express middleware that protects routes which modify or delete data.
 * The caller must send the `adminToken` configured in the TRSS config file
 * (see README "Configure File") as `Authorization: Bearer <token>`
 * or `x-access-token: <token>`. If no adminToken is configured, the
 * protected routes are disabled.
 */
module.exports = (req, res, next) => {
    const config = ArgParser.getConfig();
    const adminToken = config && config.adminToken;
    if (typeof adminToken !== 'string' || !adminToken) {
        return res
            .status(403)
            .send({ message: 'adminToken is not configured on the server' });
    }

    const authorization = req.headers['authorization'] || '';
    const provided = authorization.startsWith('Bearer ')
        ? authorization.substring('Bearer '.length)
        : req.headers['x-access-token'];

    if (
        typeof provided === 'string' &&
        crypto.timingSafeEqual(digest(provided), digest(adminToken))
    ) {
        return next();
    }
    res.status(401).send({ message: 'Unauthorized' });
};
