import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { UserRole } from '@app/core/models';

const ROLE_LOGIN: Record<UserRole, string> = {
  JobSeeker: '/auth/login/seeker',
  Recruiter: '/auth/login/recruiter',
  Admin: '/auth/login/admin',
};

export function roleGuard(requiredRole: UserRole): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const user = auth.currentUser();

    // Not logged in → go to the specific role's login page
    if (!user) {
      return router.createUrlTree([ROLE_LOGIN[requiredRole]]);
    }

    // Already the right role → allow
    if (user.role === requiredRole) {
      return true;
    }

    // Wrong role → clear session and redirect to the target role's login page
    auth.clearSession();
    return router.createUrlTree([ROLE_LOGIN[requiredRole]]);
  };
}
