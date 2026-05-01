"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasRole = hasRole;
function hasRole(userRole, allowedRoles) {
    if (!userRole)
        return false;
    return allowedRoles.includes(userRole);
}
