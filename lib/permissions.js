// Central place for role-based permission checks. Both API routes and page
// components import from here so the rules can never drift apart.

export function isAdmin(user) { return user?.role === 'Admin'; }
export function isAccounts(user) { return user?.role === 'Accounts'; }
export function isManagement(user) { return user?.role === 'Management'; }
export function isSiteManager(user) { return user?.role === 'Site Manager'; }

export function canEditInventory(user) { return isAdmin(user); }
export function canRecordPayment(user) { return isAdmin(user) || isAccounts(user); }
export function canRaiseExpense(user) { return isAdmin(user) || isSiteManager(user); }
export function canApproveStage1(user) { return isAdmin(user) || isAccounts(user); }
export function canApproveStage2(user) { return isAdmin(user) || isManagement(user); }
export function canEditStock(user) { return isAdmin(user) || isSiteManager(user); }
export function canManageUsers(user) { return isAdmin(user); }
export function canImportData(user) { return isAdmin(user) || isAccounts(user); }
export function canManageSettings(user) { return isAdmin(user); }

// Sentinel used when a Site Manager has no assigned project (e.g. their
// project was deleted). Must never be treated as falsy-means-"all" by the
// query layer - see lib/data.js projectClause().
export const NO_PROJECT = '__none__';

// Site Managers are scoped to their own project; everyone else can see all
// projects (optionally narrowed by a UI filter). A Site Manager with no
// assigned project must see nothing, not silently fall through to "all".
export function effectiveProjectFilter(user, requestedFilter) {
  if (isSiteManager(user)) return user.projectId || NO_PROJECT;
  return requestedFilter || 'all';
}

export function canSeeProject(user, projectId) {
  if (isSiteManager(user)) return !!user.projectId && user.projectId === projectId;
  return true;
}
