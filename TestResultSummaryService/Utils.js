const winston = require('winston');
const logLevel = process.env.LOG_LEVEL || 'verbose';

const tsFormat = () => new Date().toLocaleTimeString();
const logger = new winston.Logger({
    transports: [
        new winston.transports.Console({
            timestamp: tsFormat,
            colorize: true, // colorize the output to the console
            level: logLevel, // error|warn|info|verbose|debug|silly
        }),
    ],
});

// Parse a url; return null if it is not a valid url
const parseUrl = (url) => {
    try {
        return new URL(url);
    } catch (e) {
        return null;
    }
};

const addCredential = (credentails, url) => {
    if (credentails) {
        const parsedUrl = parseUrl(url);
        // Only inject credentials when the origin (scheme + host + port) exactly
        // matches a configured server and the url carries no userinfo of its own.
        if (parsedUrl && !parsedUrl.username && !parsedUrl.password) {
            for (const k in credentails) {
                const parsedKey = parseUrl(k);
                if (parsedKey && parsedUrl.origin === parsedKey.origin) {
                    const { user, password } = credentails[k];
                    const tokens = url.split('://');
                    if (tokens.length == 2 && user && password) {
                        return `${tokens[0]}://${encodeURIComponent(
                            user
                        )}:${encodeURIComponent(password)}@${tokens[1]}`;
                    }
                }
            }
        }
    }
    return url;
};

// remove ANSI escape code in Jenkins raw output
// remove everything between \x1B[8m and \x1B[0m
const removeAnsiCode = (output) => {
    return output.replace(/\x1B\[8m[\s\S]*?\x1B\[0m/g, '');
};

module.exports = { logger, addCredential, removeAnsiCode };
