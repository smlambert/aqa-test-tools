const { UserDB, ObjectID } = require('../../Database');
const ArgParser = require('../../ArgParser');
const jwt = require('jsonwebtoken');

module.exports = async (req, res) => {
    const secretCode = (ArgParser.getConfig() || {}).jwtSecret;
    if (!secretCode) {
        return res
            .status(503)
            .send({ message: 'jwtSecret is not configured on the server' });
    }
    const token = req.headers['x-access-token'];
    if (!token) {
        return res
            .status(401)
            .send({ auth: false, message: 'No token provided.' });
    }
    let decoded = null;
    try {
        decoded = await jwt.verify(token, secretCode);
    } catch (err) {
        console.error(err);
        res.status(500).send({
            auth: false,
            message: 'Failed to authenticate token.',
        });
        return;
    }

    if (decoded && decoded.id) {
        console.log('decoded.id', decoded.id);
        const userDB = new UserDB();
        const response = await userDB.findOne({
            _id: new ObjectID(decoded.id),
        });
        if (response) {
            // TODO: update DB with test info
            console.log('req.body', req.body);
            // TODO: send user meaningful response
            const { hashedPassword, ...user } = response;
            res.status(200).send(user);
        } else {
            res.status(500).send('There was a problem finding the user.');
        }
    }
};
