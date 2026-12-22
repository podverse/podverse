import { config } from '@management-api/config/index.js';
import {
  handleCreateManagementAdminRole,
  handleDeleteManagementAdminRole,
  handleListManagementAdminRoles,
  handleUpdateManagementAdminRole,
  resolvePodverseManagementAdminRole,
} from '@management-api/lib/adminRoles.js';
import { endAdminSessions } from '@management-api/lib/auth/adminSessionStore.js';
import { ensureAuthenticated } from '@management-api/lib/auth/index.js';
import { clearOtherAdminSecondFactor } from '@management-api/lib/auth/secondFactorHttp.js';
import { requireCrud } from '@management-api/lib/authz/requireCrud.js';
import { requireSuperuser } from '@management-api/lib/authz/requireSuperuser.js';
import { getParamRequired, parseIdParam } from '@management-api/lib/params.js';
import { AdminAccountRoleEnum } from '@management-api/orm/entities/adminAccountRole.js';
import {
  ADMIN_ACCOUNT_DUPLICATE_CREDENTIALS_ERROR,
  ADMIN_ACCOUNT_MUST_HAVE_IDENTIFIER_ERROR,
  AdminAccountService,
} from '@management-api/orm/services/adminAccount.js';
import express from 'express';
import Joi from 'joi';

import {
  ADMIN_ACCOUNT_CREDENTIALS_USERNAME_MAX_LENGTH,
  CRUD_MASK_ALL,
  CRUD_MASK_NONE,
  crudMaskHas,
  getOwnPropertyValue,
  isPlainObject,
} from '@podverse/helpers';
import { validatePassword } from '@podverse/helpers-validation';

const router = express.Router();

const crudSchema = Joi.number().integer().min(CRUD_MASK_NONE).max(CRUD_MASK_ALL);

/** Letters, digits, period, underscore, hyphen — stored lowercased for login. */
const ADMIN_USERNAME_PATTERN = /^[a-zA-Z0-9._-]+$/;

const createAdminSchema = Joi.object({
  email: Joi.string().optional(),
  username: Joi.string().optional(),
  password: Joi.string().min(8).optional(),
  role_id: Joi.string().trim().optional().allow(''),
  permissions: Joi.object({
    feeds_crud: crudSchema,
    feed_takedown_reasons_crud: crudSchema,
    admins_crud: crudSchema,
    stats_crud: crudSchema,
    billing_prices_crud: crudSchema,
    bucket_crud: crudSchema,
    embed_demo_crud: crudSchema,
    notifications_crud: crudSchema,
    billing_channels_crud: crudSchema,
    billing_processor_products_crud: crudSchema,
    billing_account_crud: crudSchema,
    billing_webhook_events_crud: crudSchema,
  }).optional(),
}).required();

const updateAdminSchema = Joi.object({
  email: Joi.string().trim().allow('', null).optional(),
  username: Joi.string().trim().allow('', null).optional(),
  password: Joi.string().min(8),
  role_id: Joi.string().trim().optional().allow(''),
  permissions: Joi.object({
    feeds_crud: crudSchema,
    feed_takedown_reasons_crud: crudSchema,
    admins_crud: crudSchema,
    stats_crud: crudSchema,
    billing_prices_crud: crudSchema,
    bucket_crud: crudSchema,
    embed_demo_crud: crudSchema,
    notifications_crud: crudSchema,
    billing_channels_crud: crudSchema,
    billing_processor_products_crud: crudSchema,
    billing_account_crud: crudSchema,
    billing_webhook_events_crud: crudSchema,
  }),
})
  .min(1)
  .required();

function adminAccountToJson(admin: {
  id: number;
  id_text: string;
  admin_account_role_id: number;
  admin_account_role: { role: string };
  admin_account_credentials?: { email: string | null; username: string | null } | null;
  permissions?: {
    feedsCrud: number;
    feedTakedownReasonsCrud: number;
    adminsCrud: number;
    statsCrud: number;
    billingPricesCrud: number;
    bucketCrud: number;
    embedDemoCrud: number;
    notificationsCrud: number;
    billingChannelsCrud: number;
    billingProcessorProductsCrud: number;
    billingAccountCrud: number;
    billingWebhookEventsCrud: number;
  } | null;
  created_at: Date;
}) {
  return {
    id: admin.id,
    id_text: admin.id_text,
    role: admin.admin_account_role.role,
    email: admin.admin_account_credentials?.email ?? null,
    username: admin.admin_account_credentials?.username ?? null,
    permissions: admin.permissions
      ? {
          feeds_crud: admin.permissions.feedsCrud,
          feed_takedown_reasons_crud: admin.permissions.feedTakedownReasonsCrud,
          admins_crud: admin.permissions.adminsCrud,
          stats_crud: admin.permissions.statsCrud,
          billing_prices_crud: admin.permissions.billingPricesCrud,
          bucket_crud: admin.permissions.bucketCrud,
          embed_demo_crud: admin.permissions.embedDemoCrud,
          notifications_crud: admin.permissions.notificationsCrud,
          billing_channels_crud: admin.permissions.billingChannelsCrud,
          billing_processor_products_crud: admin.permissions.billingProcessorProductsCrud,
          billing_account_crud: admin.permissions.billingAccountCrud,
          billing_webhook_events_crud: admin.permissions.billingWebhookEventsCrud,
        }
      : null,
    created_at: admin.created_at,
  };
}

function adminInviteUrl(token: string): string {
  return `${config.managementWeb.protocol}://${config.managementWeb.domain}/admins/redeem-invite-link?token=${encodeURIComponent(token)}`;
}

function parseAdminIdParam(raw: string | string[] | undefined): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === undefined || value === '') {
    return null;
  }
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : n;
}

/** Non-superuser actors cannot load or mutate superuser accounts (mirror PATCH behavior). */
function assertNonSuperuserCannotTargetSuperuser(
  actorRole: string | undefined,
  targetRole: string
): boolean {
  if (actorRole === 'superuser') {
    return true;
  }
  return targetRole !== AdminAccountRoleEnum.SUPERUSER;
}

// Public: redeem invite link / set password from token
router.post('/invite-link/redeem', async (req, res, next) => {
  try {
    const body: unknown = req.body;
    const token = isPlainObject(body) ? getOwnPropertyValue(body, 'token') : undefined;
    const password = isPlainObject(body) ? getOwnPropertyValue(body, 'password') : undefined;

    if (typeof token !== 'string' || token.length === 0) {
      res.status(400).json({ message: 'Token required' });
      return;
    }
    if (typeof password !== 'string' || !validatePassword(password)) {
      res.status(400).json({ message: 'Invalid password (min 8 chars)' });
      return;
    }

    const service = new AdminAccountService();
    const result = await service.completeSetPasswordFromToken(token, password);
    await endAdminSessions({
      adminAccountId: result.adminAccountId,
      reason: 'password_changed',
      exceptSessionIdText: null,
    });
    res.json({ message: 'Password updated' });
  } catch (error) {
    if (error instanceof Error && error.message === 'Invalid or expired set-password token') {
      res.status(400).json({ message: error.message });
      return;
    }
    next(error);
  }
});

// List all admin accounts
router.get('/', ensureAuthenticated, requireCrud('admins', 'read'), async (_req, res, next) => {
  try {
    const service = new AdminAccountService();
    const admins = await service.list();
    res.json(admins.map(adminAccountToJson));
  } catch (error) {
    next(error);
  }
});

router.get('/roles', ensureAuthenticated, requireCrud('admins', 'read'), (req, res, next) => {
  void handleListManagementAdminRoles(req, res).catch(next);
});

router.post('/roles', ensureAuthenticated, requireCrud('admins', 'create'), (req, res, next) => {
  void handleCreateManagementAdminRole(req, res).catch(next);
});

router.patch(
  '/roles/:roleId',
  ensureAuthenticated,
  requireCrud('admins', 'update'),
  (req, res, next) => {
    void handleUpdateManagementAdminRole(req, res).catch(next);
  }
);

router.delete(
  '/roles/:roleId',
  ensureAuthenticated,
  requireCrud('admins', 'delete'),
  (req, res, next) => {
    void handleDeleteManagementAdminRole(req, res).catch(next);
  }
);

// Get admin account by id
router.get('/:id', ensureAuthenticated, requireCrud('admins', 'read'), async (req, res, next) => {
  try {
    const service = new AdminAccountService();
    const idParam = getParamRequired(req, 'id');
    const id = parseIdParam(idParam);

    if (id === null) {
      res.status(400).json({ message: 'Invalid id' });
      return;
    }

    const admin = await service.getWithRoleAndPermissions(id);
    if (!admin) {
      res.status(404).json({ message: 'Admin account not found' });
      return;
    }

    const actor = req.user;
    if (
      actor &&
      !assertNonSuperuserCannotTargetSuperuser(actor.role, admin.admin_account_role.role)
    ) {
      res.status(404).json({ message: 'Admin account not found' });
      return;
    }

    res.json(adminAccountToJson(admin));
  } catch (error) {
    next(error);
  }
});

// Create admin account
router.post('/', ensureAuthenticated, requireCrud('admins', 'create'), async (req, res, next) => {
  try {
    const { error, value } = createAdminSchema.validate(req.body);
    if (error) {
      res.status(400).json({ message: error.message });
      return;
    }

    const emailRaw = typeof value.email === 'string' ? value.email.trim() : '';
    const usernameRaw = typeof value.username === 'string' ? value.username.trim() : '';

    if (emailRaw === '' && usernameRaw === '') {
      res.status(400).json({ message: 'Either email or username is required' });
      return;
    }

    if (emailRaw !== '') {
      const emailValidation = Joi.string().email().validate(emailRaw);
      if (emailValidation.error) {
        res.status(400).json({ message: emailValidation.error.message });
        return;
      }
    }

    if (usernameRaw !== '') {
      if (
        usernameRaw.length < 1 ||
        usernameRaw.length > ADMIN_ACCOUNT_CREDENTIALS_USERNAME_MAX_LENGTH
      ) {
        res.status(400).json({
          message: `Username must be between 1 and ${ADMIN_ACCOUNT_CREDENTIALS_USERNAME_MAX_LENGTH} characters`,
        });
        return;
      }
      if (!ADMIN_USERNAME_PATTERN.test(usernameRaw)) {
        res.status(400).json({
          message: 'Username may only contain letters, numbers, periods, underscores, and hyphens',
        });
        return;
      }
    }

    let permissions = value.permissions;
    const roleIdRaw = typeof value.role_id === 'string' ? value.role_id.trim() : '';
    if (roleIdRaw !== '') {
      const resolved = await resolvePodverseManagementAdminRole(roleIdRaw);
      if (resolved === null) {
        res.status(404).json({ message: 'Role not found' });
        return;
      }
      permissions = resolved;
    }

    const service = new AdminAccountService();
    const dto = {
      email: emailRaw === '' ? undefined : emailRaw.toLowerCase(),
      username: usernameRaw === '' ? undefined : usernameRaw.toLowerCase(),
      password: value.password,
      permissions,
    };
    const admin = await service.create(dto);
    const json = adminAccountToJson(admin);

    if (dto.password !== undefined) {
      res.status(201).json(json);
      return;
    }

    const { token, expires_at } = await service.upsertInviteToken(admin.id);
    const url = adminInviteUrl(token);

    res.status(201).json({
      ...json,
      message: 'Admin created. Invite link generated.',
      set_password_url: url,
      invite_link: {
        url,
        expires_at: expires_at.toISOString(),
        is_expired: false,
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === ADMIN_ACCOUNT_DUPLICATE_CREDENTIALS_ERROR) {
      res.status(409).json({ message: error.message });
      return;
    }
    if (error instanceof Error && error.message === ADMIN_ACCOUNT_MUST_HAVE_IDENTIFIER_ERROR) {
      res.status(400).json({ message: error.message });
      return;
    }
    next(error);
  }
});

// Update admin account (including permissions)
router.patch(
  '/:id',
  ensureAuthenticated,
  requireCrud('admins', 'update'),
  async (req, res, next) => {
    try {
      const actor = req.user;
      if (!actor) {
        res.status(401).json({ message: 'Authentication required' });
        return;
      }

      const idParam = getParamRequired(req, 'id');
      const targetId = parseIdParam(idParam);
      if (targetId === null) {
        res.status(400).json({ message: 'Invalid id' });
        return;
      }

      const { error, value } = updateAdminSchema.validate(req.body);
      if (error) {
        res.status(400).json({ message: error.message });
        return;
      }

      const patch: {
        email?: string | null;
        username?: string | null;
        password?: string;
        permissions?: {
          feeds_crud?: number;
          feed_takedown_reasons_crud?: number;
          admins_crud?: number;
          stats_crud?: number;
          billing_prices_crud?: number;
          bucket_crud?: number;
          embed_demo_crud?: number;
          notifications_crud?: number;
          billing_channels_crud?: number;
          billing_processor_products_crud?: number;
          billing_account_crud?: number;
          billing_webhook_events_crud?: number;
        };
      } = {};

      if (value.password !== undefined) {
        patch.password = value.password;
      }

      const roleIdPatch = typeof value.role_id === 'string' ? value.role_id.trim() : '';
      if (roleIdPatch !== '') {
        const resolved = await resolvePodverseManagementAdminRole(roleIdPatch);
        if (resolved === null) {
          res.status(404).json({ message: 'Role not found' });
          return;
        }
        patch.permissions = resolved;
      } else if (value.permissions !== undefined) {
        patch.permissions = value.permissions;
      }

      if (value.email !== undefined) {
        if (value.email === null || value.email === '') {
          patch.email = null;
        } else {
          const trimmedEmail = String(value.email).trim();
          if (trimmedEmail === '') {
            patch.email = null;
          } else {
            const emailValidation = Joi.string().email().validate(trimmedEmail);
            if (emailValidation.error) {
              res.status(400).json({ message: emailValidation.error.message });
              return;
            }
            patch.email = trimmedEmail.toLowerCase();
          }
        }
      }

      if (value.username !== undefined) {
        if (value.username === null || value.username === '') {
          patch.username = null;
        } else {
          const trimmedUsername = String(value.username).trim();
          if (trimmedUsername === '') {
            patch.username = null;
          } else if (
            trimmedUsername.length < 1 ||
            trimmedUsername.length > ADMIN_ACCOUNT_CREDENTIALS_USERNAME_MAX_LENGTH
          ) {
            res.status(400).json({
              message: `Username must be between 1 and ${ADMIN_ACCOUNT_CREDENTIALS_USERNAME_MAX_LENGTH} characters`,
            });
            return;
          } else if (!ADMIN_USERNAME_PATTERN.test(trimmedUsername)) {
            res.status(400).json({
              message:
                'Username may only contain letters, numbers, periods, underscores, and hyphens',
            });
            return;
          } else {
            patch.username = trimmedUsername.toLowerCase();
          }
        }
      }

      // Self-permission guard: admin cannot change their own CRUD permissions
      const isSelfUpdate = actor.id === targetId;
      const isSuperuser = actor.role === 'superuser';

      const wantsPermissionChange =
        value.permissions !== undefined ||
        (typeof value.role_id === 'string' && value.role_id.trim() !== '');

      if (wantsPermissionChange && isSelfUpdate && !isSuperuser) {
        res.status(403).json({ message: 'Cannot change your own permissions' });
        return;
      }

      // Superuser cannot change their own permissions either
      if (wantsPermissionChange && isSelfUpdate && isSuperuser) {
        res.status(403).json({ message: 'Cannot change your own permissions' });
        return;
      }

      // Non-superuser actors need admins:create or admins:update to modify permissions
      if (wantsPermissionChange && !isSuperuser) {
        const adminsCrud = actor.permissions?.admins_crud ?? 0;
        const canChangePermissions =
          crudMaskHas(adminsCrud, 'create') || crudMaskHas(adminsCrud, 'update');
        if (!canChangePermissions) {
          res.status(403).json({
            message: 'Create or update permission on admins required to change permissions',
          });
          return;
        }
      }

      // Non-superuser cannot update superuser accounts
      const service = new AdminAccountService();
      const target = await service.getWithRoleAndPermissions(targetId);
      if (!target) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }
      if (target.admin_account_role.role === 'superuser' && !isSuperuser) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }

      const updated = await service.update(targetId, patch);
      if (patch.password !== undefined) {
        if (actor.id === targetId) {
          await endAdminSessions({
            adminAccountId: targetId,
            reason: 'password_changed',
            exceptSessionIdText: actor.session_id_text,
          });
        } else {
          await endAdminSessions({
            adminAccountId: targetId,
            reason: 'admin_password_set',
            exceptSessionIdText: null,
          });
        }
      }
      res.json(adminAccountToJson(updated));
    } catch (error) {
      if (
        error instanceof Error &&
        error.message === 'Superuser accounts cannot be modified via API'
      ) {
        res.status(403).json({ message: error.message });
        return;
      }
      if (error instanceof Error && error.message === ADMIN_ACCOUNT_DUPLICATE_CREDENTIALS_ERROR) {
        res.status(409).json({ message: error.message });
        return;
      }
      if (error instanceof Error && error.message === ADMIN_ACCOUNT_MUST_HAVE_IDENTIFIER_ERROR) {
        res.status(400).json({ message: error.message });
        return;
      }
      next(error);
    }
  }
);

// Delete admin account
router.delete(
  '/:id',
  ensureAuthenticated,
  requireCrud('admins', 'delete'),
  async (req, res, next) => {
    try {
      const actor = req.user;
      const idParam = getParamRequired(req, 'id');
      const targetId = parseIdParam(idParam);
      if (targetId === null) {
        res.status(400).json({ message: 'Invalid id' });
        return;
      }

      // Superuser cannot delete themselves
      if (actor && actor.id === targetId) {
        res.status(403).json({ message: 'Cannot delete your own account' });
        return;
      }

      const service = new AdminAccountService();
      await service.delete(targetId);
      res.json({ message: 'Admin account deleted' });
    } catch (error) {
      if (error instanceof Error && error.message === 'Admin account not found') {
        res.status(404).json({ message: error.message });
        return;
      }
      if (error instanceof Error && error.message === 'Superuser accounts cannot be deleted') {
        res.status(403).json({ message: error.message });
        return;
      }
      next(error);
    }
  }
);

router.post(
  '/:id/second-factor/clear',
  ensureAuthenticated,
  requireSuperuser,
  async (req, res, next) => {
    try {
      const actor = req.user;
      if (!actor) {
        res.status(401).json({ message: 'Authentication required' });
        return;
      }
      const targetId = parseAdminIdParam(req.params.id);
      if (targetId === null) {
        res.status(400).json({ message: 'Invalid id' });
        return;
      }
      if (actor.id === targetId) {
        res.status(400).json({ message: 'Cannot clear your own second factor' });
        return;
      }
      const target = await new AdminAccountService().getWithRoleAndPermissions(targetId);
      if (!target) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }
      await clearOtherAdminSecondFactor(targetId);
      res.json({ message: 'Second factor removed' });
    } catch (error) {
      next(error);
    }
  }
);

// Ends every session of the target admin, including another superuser.
// The caller signs out their own browser with logout.
router.post('/:id/force-logout', ensureAuthenticated, requireSuperuser, async (req, res, next) => {
  try {
    const actor = req.user;
    if (!actor) {
      res.status(401).json({ message: 'Authentication required' });
      return;
    }

    const targetId = parseAdminIdParam(req.params.id);
    if (targetId === null) {
      res.status(400).json({ message: 'Invalid id' });
      return;
    }

    if (actor.id === targetId) {
      res.status(400).json({ message: 'Cannot force logout your own account' });
      return;
    }

    const service = new AdminAccountService();
    const target = await service.getWithRoleAndPermissions(targetId);
    if (!target) {
      res.status(404).json({ message: 'Admin account not found' });
      return;
    }

    const revokedCount = await endAdminSessions({
      adminAccountId: targetId,
      reason: 'admin_force_logout',
      exceptSessionIdText: null,
    });
    res.json({ revoked_count: revokedCount });
  } catch (error) {
    next(error);
  }
});

// Get active invite link for admin
router.get(
  '/:id/invite-link',
  ensureAuthenticated,
  requireCrud('admins', 'read'),
  async (req, res, next) => {
    try {
      const actor = req.user;
      const id = parseAdminIdParam(req.params.id);
      if (id === null) {
        res.status(400).json({ message: 'Invalid id' });
        return;
      }

      const service = new AdminAccountService();
      const target = await service.getWithRoleAndPermissions(id);
      if (!target) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }
      if (
        actor &&
        !assertNonSuperuserCannotTargetSuperuser(actor.role, target.admin_account_role.role)
      ) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }

      const active = await service.getActiveInviteToken(id);
      if (!active) {
        res.json({ invite_link: null });
        return;
      }

      res.json({
        invite_link: {
          url: adminInviteUrl(active.token),
          expires_at: active.expires_at.toISOString(),
          is_expired: false,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Generate or regenerate invite link for admin
router.post(
  '/:id/invite-link',
  ensureAuthenticated,
  requireCrud('admins', 'update'),
  async (req, res, next) => {
    try {
      const actor = req.user;
      const id = parseAdminIdParam(req.params.id);
      if (id === null) {
        res.status(400).json({ message: 'Invalid id' });
        return;
      }

      const service = new AdminAccountService();
      const target = await service.getWithRoleAndPermissions(id);
      if (!target) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }
      if (
        actor &&
        !assertNonSuperuserCannotTargetSuperuser(actor.role, target.admin_account_role.role)
      ) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }

      const { token, expires_at } = await service.upsertInviteToken(id);
      const url = adminInviteUrl(token);

      res.status(201).json({
        invite_link: {
          url,
          expires_at: expires_at.toISOString(),
          is_expired: false,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Revoke invite link for admin
router.delete(
  '/:id/invite-link',
  ensureAuthenticated,
  requireCrud('admins', 'update'),
  async (req, res, next) => {
    try {
      const actor = req.user;
      const id = parseAdminIdParam(req.params.id);
      if (id === null) {
        res.status(400).json({ message: 'Invalid id' });
        return;
      }

      const service = new AdminAccountService();
      const target = await service.getWithRoleAndPermissions(id);
      if (!target) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }
      if (
        actor &&
        !assertNonSuperuserCannotTargetSuperuser(actor.role, target.admin_account_role.role)
      ) {
        res.status(404).json({ message: 'Admin account not found' });
        return;
      }

      await service.clearSetPasswordToken(id);
      res.json({ message: 'Invite link revoked' });
    } catch (error) {
      next(error);
    }
  }
);

const adminsRoot = express.Router();
adminsRoot.use(`${config.api.prefix}${config.api.version}/admins`, router);

export const adminsRouter = adminsRoot;
