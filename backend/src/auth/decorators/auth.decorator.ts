import { SetMetadata } from '@nestjs/common';
import { UserType } from '../../users/enums/user-type.enum.js';
import type { PermissionKey } from '../constants/permissions.js';

export const USER_TYPE_KEY = 'user_type';
export const PERMISSIONS_KEY = 'permissions';
export const PUBLIC_ROUTE_KEY = 'public_key';
export const ALLOW_UNVERIFIED_KEY = 'allow_unverified';

/*
INFO: This decorator can be used to mark the authorized
user types that can access an endpoint.
WARN: if used to decorate a method with zero params its
then allowing all user types in
*/
export const RequiredUserTypes = (...userTypes: UserType[]) =>
    SetMetadata(USER_TYPE_KEY, userTypes);

/*
INFO: Require all listed permissions (AND). Missing decorator
skips the permission check. Empty args require no permissions.
*/
export const RequiredPermissions = (...permissions: PermissionKey[]) =>
    SetMetadata(PERMISSIONS_KEY, permissions);

/*
INFO: This decorator can be user to expose an endpoint
to non authonticated users!
*/
export const Public = () => SetMetadata(PUBLIC_ROUTE_KEY, true);

/*
INFO: Authenticated patient/counselor routes still allowed before
email confirmation. Internal accounts skip the email-verified gate.
*/
export const AllowUnverified = () => SetMetadata(ALLOW_UNVERIFIED_KEY, true);
