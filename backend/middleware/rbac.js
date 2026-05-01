"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
function requireRole(...allowedRoles) {
    return (req, res, next) => {
        const role = req.user?.role || 'user';
        if (!allowedRoles.includes(role)) {
            return res.status(403).json({ error: 'Insufficient permissions' });
        }
        return next();
    };
}
module.exports = { requireRole };
