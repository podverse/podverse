import type { NextFunction } from 'express';

import type { AuthzRequest, AuthzResponse } from './requireCrud.js';

export function requireSuperuser(req: AuthzRequest, res: AuthzResponse, next: NextFunction): void {
  const user = req.user;
  if (!user) {
    res.status(401).json({ message: 'Authentication required' });
    return;
  }
  if (user.role !== 'superuser') {
    res.status(403).json({ message: 'Superuser only' });
    return;
  }
  next();
}
